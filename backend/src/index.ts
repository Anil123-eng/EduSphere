import express from "express";
import cors from "cors";
import helmet from "helmet";
import dotenv from "dotenv";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { pool, q } from "./db";
import { newId } from "./utils/id";
import { signAccess, signRefresh, verifyRefresh } from "./utils/jwt";
import { auth, requireRole, AuthReq } from "./middleware/auth";
import { canStartAttempt, isValidScore, arePrerequisitesComplete, isCertificateEligible, normalizeIdempotencyKey } from "./utils/learningPolicy";

dotenv.config();
const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:4173", credentials: true }));
app.use(express.json({ limit: "1mb" }));
const requestMetrics = { requests: 0, status2xx: 0, status4xx: 0, status5xx: 0, inFlight: 0 };
app.use((req, res, next) => {
  const rid = req.headers["x-request-id"];
  const requestId = typeof rid === "string" && rid.length > 0 ? rid.slice(0, 128) : newId();
  (req as any).rid = requestId;
  res.setHeader("X-Request-Id", requestId);
  const started = process.hrtime.bigint();
  requestMetrics.requests++;
  requestMetrics.inFlight++;
  res.on("finish", () => {
    const durationMs = Number(process.hrtime.bigint() - started) / 1e6;
    requestMetrics.inFlight--;
    if (res.statusCode < 400) requestMetrics.status2xx++;
    else if (res.statusCode < 500) requestMetrics.status4xx++;
    else requestMetrics.status5xx++;
    console.log(JSON.stringify({
      event: "http_request",
      requestId,
      method: req.method,
      path: req.path,
      status: res.statusCode,
      durationMs: Math.round(durationMs * 100) / 100,
    }));
  });
  next();
});

function parsePagination(req: express.Request) {
  const pageSchema = z.coerce.number().int().min(1).max(10000);
  const limitSchema = z.coerce.number().int().min(1).max(100);
  const page = pageSchema.safeParse(req.query.page ?? 1);
  const limit = limitSchema.safeParse(req.query.limit ?? 20);
  if (!page.success || !limit.success) return null;
  return { page: page.data, limit: limit.data, offset: (page.data - 1) * limit.data };
}

function optionalAuth(req: AuthReq, res: express.Response, next: express.NextFunction) {
  if (!req.headers.authorization) return next();
  return auth(req, res, next);
}

async function assertCourseOwner(courseId: string | string[], user: NonNullable<AuthReq["user"]>, res: express.Response) {
  const id = Array.isArray(courseId) ? courseId[0] : courseId;
  const result = await q("SELECT owner_id FROM courses WHERE id=$1", [id]);
  if (!result.rows[0]) {
    res.status(404).json({ error: "course not found" });
    return false;
  }
  if (user.role !== "ADMIN" && result.rows[0].owner_id !== user.id) {
    res.status(403).json({ error: "not course owner" });
    return false;
  }
  return true;
}

async function assertCourseVisible(courseId: string | string[], user: AuthReq["user"], res: express.Response) {
  const id = Array.isArray(courseId) ? courseId[0] : courseId;
  const result = await q("SELECT owner_id,status FROM courses WHERE id=$1", [id]);
  if (!result.rows[0]) {
    res.status(404).json({ error: "course not found" });
    return false;
  }
  const canViewDraft = user?.role === "ADMIN" || result.rows[0].owner_id === user?.id;
  if (result.rows[0].status !== "PUBLISHED" && !canViewDraft) {
    res.status(404).json({ error: "course not found" });
    return false;
  }
  return true;
}

app.get("/metrics", (_req, res) => res.json(requestMetrics));

app.get("/", (_req, res) => res.redirect(process.env.FRONTEND_URL || process.env.CORS_ORIGIN || "http://localhost:4173"));

// health
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/ready", async (_req, res) => { try { await q("SELECT 1"); res.json({ ready: true }); } catch { res.status(503).json({ ready: false }); } });

// AUTH
app.post("/api/auth/register", async (req, res) => {
  const registration = z.object({
    email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
    password: z.string().min(8, "Password must contain at least 8 characters.").max(128),
    confirmPassword: z.string().min(1, "Confirm Password is required.").max(128),
    name: z.string().trim().min(1).max(100),
    role: z.string().optional(),
  }).superRefine((data, context) => {
    if (data.password !== data.confirmPassword) {
      context.addIssue({ code: "custom", path: ["confirmPassword"], message: "Passwords do not match." });
    }
  }).safeParse(req.body);
  if (!registration.success) {
    const firstIssue = registration.error.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || "invalid registration",
      fieldErrors: registration.error.flatten().fieldErrors,
      requestId: (req as any).rid,
    });
  }
  const { email, password, name, role } = registration.data;
  if (role && role !== "LEARNER") return res.status(400).json({ error: "only learner registration is public" });
  const exists = await q("SELECT id FROM users WHERE email=$1", [email]);
  if (exists.rows[0]) return res.status(409).json({ error: "email exists" });
  const hash = await bcrypt.hash(password, 10);
  const id = newId();
  const r = await q("INSERT INTO users (id,email,password_hash,name,role) VALUES ($1,$2,$3,$4,$5) RETURNING id,email,name,role", [id, email, hash, name, "LEARNER"]);
  const u = r.rows[0];
  const access = signAccess(u); const refresh = signRefresh(u);
  await q("INSERT INTO refresh_tokens (id,token,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '7 days')", [newId(), refresh, u.id]);
  res.status(201).json({ user: u, accessToken: access, refreshToken: refresh });
});
app.post("/api/auth/login", async (req, res) => {
  const parsed = z.object({
    email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
    password: z.string().min(1).max(128),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid login", requestId: (req as any).rid });
  const { email, password } = parsed.data;
  const r = await q("SELECT * FROM users WHERE email=$1", [email]);
  const u = r.rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return res.status(401).json({ error: "invalid credentials" });
  const user = { id: u.id, email: u.email, name: u.name, role: u.role };
  const access = signAccess(user); const refresh = signRefresh(user);
  await q("INSERT INTO refresh_tokens (id,token,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '7 days')", [newId(), refresh, u.id]);
  res.json({ user, accessToken: access, refreshToken: refresh });
});
app.post("/api/auth/refresh", async (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "refresh token required" });
  const { refreshToken } = parsed.data;
  let payload: ReturnType<typeof verifyRefresh>;
  try {
    payload = verifyRefresh(refreshToken);
  } catch {
    return res.status(401).json({ error: "invalid refresh token" });
  }
  if (payload.type !== "refresh" || typeof payload.id !== "string") return res.status(401).json({ error: "invalid refresh token" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const revoked = await client.query(`UPDATE refresh_tokens SET revoked=true
      WHERE token=$1 AND user_id=$2 AND revoked=false AND expires_at>now()
      RETURNING user_id`, [refreshToken, payload.id]);
    if (!revoked.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(401).json({ error: "revoked or expired" });
    }
    const result = await client.query("SELECT id,email,name,role FROM users WHERE id=$1", [payload.id]);
    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(401).json({ error: "invalid refresh token" });
    }
    const user = result.rows[0];
    const access = signAccess(user); const refresh = signRefresh(user);
    await client.query("INSERT INTO refresh_tokens (id,token,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '7 days')", [newId(), refresh, user.id]);
    await client.query("COMMIT");
    res.json({ accessToken: access, refreshToken: refresh });
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});
app.post("/api/auth/logout", async (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "refresh token required" });
  let payload: ReturnType<typeof verifyRefresh>;
  try {
    payload = verifyRefresh(parsed.data.refreshToken);
  } catch {
    return res.json({ ok: true });
  }
  if (payload.type === "refresh" && typeof payload.id === "string") {
    await q("UPDATE refresh_tokens SET revoked=true WHERE token=$1 AND user_id=$2", [parsed.data.refreshToken, payload.id]);
  }
  res.json({ ok: true });
});
app.get("/api/users/me", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT id,email,name,role FROM users WHERE id=$1", [req.user.id]);
  res.json(r.rows[0]);
});
app.patch("/api/users/me", auth, async (req: AuthReq, res) => {
  const parsed = z.object({ name: z.string().trim().min(1).max(100) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid profile name" });
  const { name } = parsed.data;
  const r = await q("UPDATE users SET name=COALESCE($1,name), updated_at=now() WHERE id=$2 RETURNING id,email,name,role", [name, req.user.id]);
  res.json(r.rows[0]);
});

// ADMIN user management
app.get("/api/admin/users", auth, requireRole("ADMIN"), async (req, res) => {
  const pagination = parsePagination(req);
  if (!pagination) return res.status(400).json({ error: "invalid pagination", requestId: (req as any).rid });
  const r = await q("SELECT id,email,name,role,created_at FROM users ORDER BY created_at DESC LIMIT $1 OFFSET $2", [pagination.limit, pagination.offset]);
  res.json({ data: r.rows, page: pagination.page, limit: pagination.limit });
});
app.patch("/api/admin/users/:id", auth, requireRole("ADMIN"), async (req, res) => {
  const parsed = z.object({
    name: z.string().trim().min(1).max(100).optional(),
    role: z.enum(["LEARNER", "INSTRUCTOR", "COURSE_AUTHOR", "ASSESSOR", "ADMIN"]).optional(),
  }).safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data || {}).length === 0) return res.status(400).json({ error: "invalid user update" });
  const { name, role } = parsed.data;
  const result = await q(
    "UPDATE users SET name=COALESCE($1,name), role=COALESCE($2,role), updated_at=now() WHERE id=$3 RETURNING id,email,name,role,created_at",
    [name, role, req.params.id],
  );
  if (!result.rows[0]) return res.status(404).json({ error: "user not found" });
  res.json(result.rows[0]);
});
app.delete("/api/admin/users/:id", auth, requireRole("ADMIN"), async (req: AuthReq, res) => {
  if (req.params.id === req.user.id) return res.status(400).json({ error: "cannot delete current admin" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE courses SET owner_id=$1 WHERE owner_id=$2", [req.user.id, req.params.id]);
    const result = await client.query("DELETE FROM users WHERE id=$1 RETURNING id", [req.params.id]);
    if (!result.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "user not found" });
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  res.json({ ok: true });
});
app.get("/api/admin/stats", auth, requireRole("ADMIN"), async (_req, res) => {
  const result = await q(`SELECT
    (SELECT COUNT(*) FROM users) AS users,
    (SELECT COUNT(*) FROM courses) AS courses,
    (SELECT COUNT(*) FROM enrollments) AS enrollments,
    (SELECT COUNT(*) FROM assessment_attempts) AS attempts`);
  res.json(result.rows[0]);
});

// COURSES
app.get("/api/courses", async (req, res) => {
  const pagination = parsePagination(req);
  if (!pagination) return res.status(400).json({ error: "invalid pagination", requestId: (req as any).rid });
  const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
  const r = await q(`SELECT * FROM courses
    WHERE status='PUBLISHED'
      AND ($1::text = '' OR title ILIKE '%' || $1 || '%' OR COALESCE(description,'') ILIKE '%' || $1 || '%')
    ORDER BY created_at DESC LIMIT $2 OFFSET $3`,
  [search, pagination.limit, pagination.offset]);
  res.json({ data: r.rows, page: pagination.page, limit: pagination.limit });
});
app.get("/api/instructor/courses", auth, requireRole("INSTRUCTOR", "COURSE_AUTHOR", "ADMIN"), async (req: AuthReq, res) => {
  const pagination = parsePagination(req);
  if (!pagination) return res.status(400).json({ error: "invalid pagination", requestId: (req as any).rid });
  const result = req.user.role === "ADMIN"
    ? await q("SELECT * FROM courses ORDER BY created_at DESC LIMIT $1 OFFSET $2", [pagination.limit, pagination.offset])
    : await q("SELECT * FROM courses WHERE owner_id=$1 ORDER BY created_at DESC LIMIT $2 OFFSET $3", [req.user.id, pagination.limit, pagination.offset]);
  res.json({ data: result.rows, page: pagination.page, limit: pagination.limit });
});
app.get("/api/courses/:id/enrollments", auth, requireRole("INSTRUCTOR", "COURSE_AUTHOR", "ADMIN"), async (req: AuthReq, res) => {
  const course = await q("SELECT owner_id FROM courses WHERE id=$1", [req.params.id]);
  if (!course.rows[0]) return res.status(404).json({ error: "course not found" });
  if (req.user.role !== "ADMIN" && course.rows[0].owner_id !== req.user.id) return res.status(403).json({ error: "forbidden" });
  const result = await q(`SELECT u.id,u.name,u.email,e.status,e.created_at
    FROM enrollments e JOIN users u ON u.id=e.user_id
    WHERE e.course_id=$1 ORDER BY e.created_at DESC`, [req.params.id]);
  res.json({ data: result.rows });
});
app.get("/api/courses/:id", optionalAuth, async (req: AuthReq, res) => {
  if (!await assertCourseVisible(req.params.id, req.user, res)) return;
  const r = await q("SELECT * FROM courses WHERE id=$1", [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: "not found" });
  res.json(r.rows[0]);
});
app.post("/api/courses", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid course", requestId: (req as any).rid });
  const { title, description } = parsed.data;
  const id = newId();
  const r = await q("INSERT INTO courses (id,title,description,owner_id) VALUES ($1,$2,$3,$4) RETURNING *", [id, title, description, req.user.id]);
  res.status(201).json(r.rows[0]);
});
app.patch("/api/courses/:id", auth, requireRole("INSTRUCTOR", "COURSE_AUTHOR", "ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(200).optional(),
    description: z.string().trim().max(5000).nullable().optional(),
    status: z.enum(["DRAFT", "PUBLISHED"]).optional(),
  }).safeParse(req.body);
  if (!parsed.success || Object.keys(parsed.data || {}).length === 0) return res.status(400).json({ error: "invalid course update" });
  if (!await assertCourseOwner(req.params.id, req.user, res)) return;
  const { title, description, status } = parsed.data;
  const r = await q("UPDATE courses SET title=COALESCE($1,title), description=COALESCE($2,description), status=COALESCE($3,status), updated_at=now() WHERE id=$4 RETURNING *", [title, description, status, req.params.id]);
  res.json(r.rows[0]);
});
app.delete("/api/courses/:id", auth, requireRole("INSTRUCTOR", "COURSE_AUTHOR", "ADMIN"), async (req: AuthReq, res) => {
  if (!await assertCourseOwner(req.params.id, req.user, res)) return;
  await q("DELETE FROM courses WHERE id=$1", [req.params.id]);
  res.json({ ok: true });
});

// TOPICS
app.get("/api/courses/:courseId/topics", optionalAuth, async (req: AuthReq, res) => {
  if (!await assertCourseVisible(req.params.courseId, req.user, res)) return;
  const r = await q("SELECT * FROM topics WHERE course_id=$1 ORDER BY \"order\"", [req.params.courseId]);
  res.json({ data: r.rows });
});
app.post("/api/courses/:courseId/topics", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    order: z.number().int().min(0).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid topic" });
  if (!await assertCourseOwner(req.params.courseId, req.user, res)) return;
  const { title, order } = parsed.data;
  const id = newId();
  const r = await q("INSERT INTO topics (id,course_id,title,\"order\") VALUES ($1,$2,$3,$4) RETURNING *", [id, req.params.courseId, title, order ?? 0]);
  res.status(201).json(r.rows[0]);
});

// LESSONS
app.get("/api/topics/:topicId/lessons", optionalAuth, async (req: AuthReq, res) => {
  const topic = await q("SELECT course_id FROM topics WHERE id=$1", [req.params.topicId]);
  if (!topic.rows[0]) return res.status(404).json({ error: "topic not found" });
  if (!await assertCourseVisible(topic.rows[0].course_id, req.user, res)) return;
  const r = await q("SELECT id,title,\"order\" FROM lessons WHERE topic_id=$1 ORDER BY \"order\"", [req.params.topicId]);
  res.json({ data: r.rows });
});
app.post("/api/topics/:topicId/lessons", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    content: z.string().max(20000).optional(),
    videoUrl: z.string().url().max(2000).optional(),
    order: z.number().int().min(0).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid lesson" });
  const topic = await q("SELECT course_id FROM topics WHERE id=$1", [req.params.topicId]);
  if (!topic.rows[0]) return res.status(404).json({ error: "topic not found" });
  if (!await assertCourseOwner(topic.rows[0].course_id, req.user, res)) return;
  const { title, content, videoUrl, order } = parsed.data;
  const id = newId();
  const r = await q("INSERT INTO lessons (id,topic_id,title,content,video_url,\"order\") VALUES ($1,$2,$3,$4,$5,$6) RETURNING *", [id, req.params.topicId, title, content, videoUrl, order ?? 0]);
  res.status(201).json(r.rows[0]);
});
app.get("/api/lessons/:lessonId", auth, async (req: AuthReq, res) => {
  const lesson = await q(`SELECT l.*,t.course_id,c.owner_id FROM lessons l
    JOIN topics t ON t.id=l.topic_id JOIN courses c ON c.id=t.course_id
    WHERE l.id=$1`, [req.params.lessonId]);
  if (!lesson.rows[0]) return res.status(404).json({ error: "lesson not found" });
  const isOwner = req.user.role === "ADMIN" || lesson.rows[0].owner_id === req.user.id;
  if (!isOwner) {
    const enrolled = await q("SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='ACTIVE'", [req.user.id, lesson.rows[0].course_id]);
    if (!enrolled.rows[0]) return res.status(403).json({ error: "lesson requires active enrollment" });
    const missing = await q(`SELECT 1 FROM lesson_prerequisites p
      WHERE p.lesson_id=$1 AND NOT EXISTS (
        SELECT 1 FROM lesson_progress lp
        WHERE lp.user_id=$2 AND lp.lesson_id=p.prerequisite_id AND lp.completed=true
      ) LIMIT 1`, [req.params.lessonId, req.user.id]);
    if (missing.rows[0]) return res.status(403).json({ error: "prerequisites incomplete" });
  } else if (!await assertCourseVisible(lesson.rows[0].course_id, req.user, res)) return;
  res.json({ id: lesson.rows[0].id, title: lesson.rows[0].title, content: lesson.rows[0].content, video_url: lesson.rows[0].video_url });
});

// ENROLLMENTS
app.post("/api/courses/:courseId/enroll", auth, async (req: AuthReq, res) => {
  const course = await q("SELECT id FROM courses WHERE id=$1 AND status='PUBLISHED'", [req.params.courseId]);
  if (!course.rows[0]) return res.status(404).json({ error: "published course not found" });
  const id = newId();
  const result = await q(`INSERT INTO enrollments (id,user_id,course_id) VALUES ($1,$2,$3)
    ON CONFLICT (user_id,course_id) DO NOTHING RETURNING *`, [id, req.user.id, req.params.courseId]);
  if (result.rows[0]) return res.status(201).json(result.rows[0]);
  const existing = await q("SELECT * FROM enrollments WHERE user_id=$1 AND course_id=$2", [req.user.id, req.params.courseId]);
  res.status(200).json(existing.rows[0]);
});
app.get("/api/enrollments/me", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT e.*, c.title FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=$1", [req.user.id]);
  res.json({ data: r.rows });
});
app.get("/api/attempts/me", auth, async (req: AuthReq, res) => {
  const result = await q(`SELECT aa.id,aa.assessment_id,aa.status,aa.score,aa.max_score,aa.percentage,aa.started_at,aa.submitted_at,a.title AS assessment_title,c.id AS course_id,c.title AS course_title
    FROM assessment_attempts aa JOIN assessments a ON a.id=aa.assessment_id
    JOIN courses c ON c.id=a.course_id
    WHERE aa.user_id=$1 ORDER BY aa.started_at DESC LIMIT 100`, [req.user.id]);
  res.json({ data: result.rows });
});

// PROGRESS
app.post("/api/lessons/:lessonId/progress", auth, async (req: AuthReq, res) => {
  const parsed = z.object({ completed: z.boolean() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "completed must be a boolean" });
  const { completed } = parsed.data;
  const access = await q(`SELECT 1 FROM enrollments e JOIN topics t ON t.course_id=e.course_id JOIN lessons l ON l.topic_id=t.id
    WHERE e.user_id=$1 AND l.id=$2 AND e.status='ACTIVE'`, [req.user.id, req.params.lessonId]);
  if (!access.rows[0]) return res.status(403).json({ error: "lesson is restricted" });
  const missing = await q(`SELECT 1 FROM lesson_prerequisites p
    WHERE p.lesson_id=$1 AND NOT EXISTS (
      SELECT 1 FROM lesson_progress lp
      WHERE lp.user_id=$2 AND lp.lesson_id=p.prerequisite_id AND lp.completed=true
    ) LIMIT 1`, [req.params.lessonId, req.user.id]);
  if (!arePrerequisitesComplete(missing.rows.length)) {
    return res.status(403).json({ error: "prerequisites incomplete" });
  }
  const id = newId();
  const r = await q(`INSERT INTO lesson_progress (id,user_id,lesson_id,completed) VALUES ($1,$2,$3,$4)
    ON CONFLICT (user_id,lesson_id) DO UPDATE SET completed=EXCLUDED.completed, updated_at=now() RETURNING *`, [id, req.user.id, req.params.lessonId, !!completed]);
  res.json(r.rows[0]);
});
app.get("/api/progress/course/:courseId", auth, async (req: AuthReq, res) => {
  const access = await q(`SELECT c.owner_id FROM courses c
    LEFT JOIN enrollments e ON e.course_id=c.id AND e.user_id=$1 AND e.status='ACTIVE'
    WHERE c.id=$2 AND (e.id IS NOT NULL OR c.owner_id=$1)`, [req.user.id, req.params.courseId]);
  if (!access.rows[0] && req.user.role !== "ADMIN") return res.status(403).json({ error: "course progress requires enrollment" });
  const r = await q(`SELECT l.id AS lesson_id,COALESCE(lp.completed,false) AS completed
    FROM lessons l JOIN topics t ON t.id=l.topic_id
    LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.user_id=$1
    WHERE t.course_id=$2 ORDER BY t."order",l."order"`, [req.user.id, req.params.courseId]);
  res.json({ data: r.rows });
});

// ASSESSMENTS
app.get("/api/courses/:courseId/assessments", optionalAuth, async (req: AuthReq, res) => {
  if (!await assertCourseVisible(req.params.courseId, req.user, res)) return;
  const r = await q("SELECT * FROM assessments WHERE course_id=$1", [req.params.courseId]);
  res.json({ data: r.rows });
});
app.get("/api/assessments/:id/questions", auth, async (req: AuthReq, res) => {
  const assessment = await q("SELECT course_id FROM assessments WHERE id=$1", [req.params.id]);
  if (!assessment.rows[0]) return res.status(404).json({ error: "assessment not found" });
  const enrolled = await q("SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='ACTIVE'", [req.user.id, assessment.rows[0].course_id]);
  if (!enrolled.rows[0] && req.user.role !== "ADMIN") return res.status(403).json({ error: "assessment requires active enrollment" });
  const result = await q(`SELECT q.id,q.text,q.marks,
    COALESCE(json_agg(json_build_object('id',o.id,'text',o.text)) FILTER (WHERE o.id IS NOT NULL),'[]') AS options
    FROM assessment_versions v JOIN questions q ON q.version_id=v.id
    LEFT JOIN answer_options o ON o.question_id=q.id
    WHERE v.assessment_id=$1 AND v.version=(SELECT MAX(version) FROM assessment_versions WHERE assessment_id=$1)
    GROUP BY q.id ORDER BY q."order",q.id`, [req.params.id]);
  res.json({ data: result.rows });
});
app.post("/api/courses/:courseId/assessments", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    maxAttempts: z.number().int().min(1).max(100).optional(),
    passingScore: z.number().finite().min(0).max(100).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid assessment", requestId: (req as any).rid });
  if (!await assertCourseOwner(req.params.courseId, req.user, res)) return;
  const { title, maxAttempts, passingScore } = parsed.data;
  const id = newId(); const vid = newId();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO assessments (id,course_id,title,max_attempts,passing_score) VALUES ($1,$2,$3,$4,$5)", [id, req.params.courseId, title, maxAttempts ?? 3, passingScore ?? 60]);
    await client.query("INSERT INTO assessment_versions (id,assessment_id,version) VALUES ($1,$2,1)", [vid, id]);
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json({ id, versionId: vid });
});
app.post("/api/assessments/:id/questions", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    versionId: z.string().min(1),
    text: z.string().trim().min(1).max(2000),
    marks: z.number().finite().positive().max(100).optional(),
    options: z.array(z.object({
      text: z.string().trim().min(1).max(500),
      isCorrect: z.boolean(),
    })).min(2).max(10),
  }).safeParse(req.body);
  if (!parsed.success || !parsed.data.options.some((option) => option.isCorrect)) {
    return res.status(400).json({ error: "invalid question or options" });
  }
  const assessment = await q(`SELECT a.course_id,v.id AS version_id FROM assessments a
    JOIN assessment_versions v ON v.assessment_id=a.id
    WHERE a.id=$1 AND v.id=$2`, [req.params.id, parsed.data.versionId]);
  if (!assessment.rows[0]) return res.status(404).json({ error: "assessment version not found" });
  if (!await assertCourseOwner(assessment.rows[0].course_id, req.user, res)) return;
  const { versionId, text, marks, options } = parsed.data;
  const qid = newId();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("INSERT INTO questions (id,version_id,text,marks) VALUES ($1,$2,$3,$4)", [qid, versionId, text, marks ?? 1]);
    for (const option of options) {
      await client.query("INSERT INTO answer_options (id,question_id,text,is_correct) VALUES ($1,$2,$3,$4)", [newId(), qid, option.text, option.isCorrect]);
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  res.status(201).json({ id: qid });
});
app.post("/api/assessments/:id/attempts", auth, async (req: AuthReq, res) => {
  const a = await q("SELECT a.*, c.owner_id FROM assessments a JOIN courses c ON c.id=a.course_id WHERE a.id=$1", [req.params.id]);
  if (!a.rows[0]) return res.status(404).json({ error: "not found" });
  const enrolled = await q("SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='ACTIVE'", [req.user.id, a.rows[0].course_id]);
  if (!enrolled.rows[0]) return res.status(403).json({ error: "assessment requires active enrollment" });
  if (a.rows[0].deadline && new Date(a.rows[0].deadline).getTime() < Date.now()) {
    return res.status(409).json({ error: "assessment deadline has passed" });
  }
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1 || ':' || $2))", [req.params.id, req.user.id]);
    const idempotencyKey = normalizeIdempotencyKey(req.headers["idempotency-key"]);
    if (idempotencyKey) {
      const existing = await client.query(
        "SELECT * FROM assessment_attempts WHERE assessment_id=$1 AND user_id=$2 AND idempotency_key=$3",
        [req.params.id, req.user.id, idempotencyKey],
      );
      if (existing.rows[0]) {
        await client.query("COMMIT");
        res.status(200).json(existing.rows[0]);
        return;
      }
    }
    const cnt = await client.query("SELECT COUNT(*) c FROM assessment_attempts WHERE assessment_id=$1 AND user_id=$2", [req.params.id, req.user.id]);
    if (!canStartAttempt(parseInt(cnt.rows[0].c), a.rows[0].max_attempts)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "max attempts reached" });
    }
    const v = await client.query("SELECT id FROM assessment_versions WHERE assessment_id=$1 ORDER BY version DESC LIMIT 1", [req.params.id]);
    if (!v.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "assessment has no version" });
    }
    const questions = await client.query("SELECT 1 FROM questions WHERE version_id=$1 LIMIT 1", [v.rows[0].id]);
    if (!questions.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "assessment has no questions" });
    }
    const id = newId();
    const r = await client.query(
      "INSERT INTO assessment_attempts (id,assessment_id,user_id,version_id,idempotency_key) VALUES ($1,$2,$3,$4,$5) RETURNING *",
      [id, req.params.id, req.user.id, v.rows[0].id, idempotencyKey],
    );
    await client.query("COMMIT");
    res.status(201).json(r.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});
app.post("/api/attempts/:id/submit", auth, async (req: AuthReq, res) => {
  const parsed = z.object({
    answers: z.record(z.string().min(1), z.array(z.string().min(1))),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid answers" });
  const { answers } = parsed.data;
  const att = await q("SELECT * FROM assessment_attempts WHERE id=$1", [req.params.id]);
  if (!att.rows[0]) return res.status(404).json({ error: "not found" });
  if (att.rows[0].user_id !== req.user.id) return res.status(403).json({ error: "forbidden" });
  if (att.rows[0].status === "SUBMITTED" || att.rows[0].status === "GRADED") return res.json(att.rows[0]);
  // grade
  const ver = await q("SELECT id FROM assessment_versions WHERE id=$1", [att.rows[0].version_id]);
  const qs = await q("SELECT * FROM questions WHERE version_id=$1", [att.rows[0].version_id]);
  let score = 0, maxScore = 0;
  for (const qn of qs.rows) {
    maxScore += qn.marks;
    const opts = await q("SELECT * FROM answer_options WHERE question_id=$1", [qn.id]);
    const correct = opts.rows.filter((o:any)=>o.is_correct).map((o:any)=>o.id);
    const given = (answers?.[qn.id]) || [];
    const ok = JSON.stringify([...given].sort()) === JSON.stringify([...correct].sort()) && given.length>0;
    if (ok) score += qn.marks;
  }
  const pct = maxScore ? (score/maxScore)*100 : 0;
  const r = await q("UPDATE assessment_attempts SET status='SUBMITTED', score=$1, max_score=$2, percentage=$3, answers=$4, submitted_at=now() WHERE id=$5 AND status='IN_PROGRESS' RETURNING *", [score, maxScore, pct, JSON.stringify(answers||{}), req.params.id]);
  if (!r.rows[0]) {
    const existing = await q("SELECT * FROM assessment_attempts WHERE id=$1", [req.params.id]);
    return res.json(existing.rows[0]);
  }
  res.json(r.rows[0]);
});
app.get("/api/attempts/:id", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT * FROM assessment_attempts WHERE id=$1", [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: "not found" });
  if (r.rows[0].user_id !== req.user.id && req.user.role !== "ADMIN") return res.status(403).json({ error: "forbidden" });
  res.json(r.rows[0]);
});

// ASSIGNMENTS
app.get("/api/courses/:courseId/assignments", optionalAuth, async (req: AuthReq, res) => {
  if (!await assertCourseVisible(req.params.courseId, req.user, res)) return;
  const r = await q("SELECT * FROM assignments WHERE course_id=$1", [req.params.courseId]);
  res.json({ data: r.rows });
});
app.post("/api/courses/:courseId/assignments", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    title: z.string().trim().min(1).max(200),
    description: z.string().trim().max(5000).optional(),
    dueDate: z.string().datetime().optional(),
    maxScore: z.number().finite().positive().max(10000).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid assignment" });
  if (!await assertCourseOwner(req.params.courseId, req.user, res)) return;
  const { title, description, dueDate, maxScore } = parsed.data;
  const id = newId();
  const r = await q("INSERT INTO assignments (id,course_id,title,description,due_date,max_score) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *", [id, req.params.courseId, title, description, dueDate, maxScore ?? 100]);
  res.status(201).json(r.rows[0]);
});
app.post("/api/assignments/:id/submit", auth, async (req: AuthReq, res) => {
  const parsed = z.object({
    content: z.string().trim().max(20000).optional(),
    fileUrl: z.string().url().max(2000).optional(),
  }).refine((value) => Boolean(value.content || value.fileUrl)).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "submission content or fileUrl required" });
  const { content, fileUrl } = parsed.data;
  const assignment = await q("SELECT a.* FROM assignments a WHERE a.id=$1", [req.params.id]);
  if (!assignment.rows[0]) return res.status(404).json({ error: "assignment not found" });
  const enrolled = await q("SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='ACTIVE'", [req.user.id, assignment.rows[0].course_id]);
  if (!enrolled.rows[0]) return res.status(403).json({ error: "assignment requires active enrollment" });
  if (assignment.rows[0].due_date && new Date(assignment.rows[0].due_date).getTime() < Date.now()) {
    return res.status(409).json({ error: "submission deadline has passed" });
  }
  const id = newId();
  const result = await q(`INSERT INTO assignment_submissions (id,assignment_id,user_id,content,file_url)
    VALUES ($1,$2,$3,$4,$5) ON CONFLICT (assignment_id,user_id) DO NOTHING RETURNING *`,
  [id, req.params.id, req.user.id, content, fileUrl]);
  if (!result.rows[0]) return res.status(409).json({ error: "already submitted" });
  res.status(201).json(result.rows[0]);
});
app.get("/api/assignments/:id/submissions", auth, requireRole("INSTRUCTOR","ASSESSOR","ADMIN"), async (req, res) => {
  const assignment = await q(`SELECT c.owner_id FROM assignments a
    JOIN courses c ON c.id=a.course_id WHERE a.id=$1`, [req.params.id]);
  if (!assignment.rows[0]) return res.status(404).json({ error: "assignment not found" });
  const user = (req as AuthReq).user;
  if (user.role !== "ADMIN" && assignment.rows[0].owner_id !== user.id) return res.status(403).json({ error: "not course owner" });
  const r = await q("SELECT s.*, u.name, u.email FROM assignment_submissions s JOIN users u ON u.id=s.user_id WHERE s.assignment_id=$1", [req.params.id]);
  res.json({ data: r.rows });
});
app.post("/api/submissions/:id/grade", auth, requireRole("INSTRUCTOR","ASSESSOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({
    score: z.number().finite(),
    feedback: z.string().trim().max(5000).optional(),
    rubricScores: z.array(z.object({
      criterion: z.string().trim().min(1).max(200),
      score: z.number().finite(),
      weight: z.number().finite().min(0).optional(),
      maxScore: z.number().finite().positive().optional(),
    })).optional(),
  }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid grade", requestId: (req as any).rid });
  const { score, feedback, rubricScores } = parsed.data;
  if (rubricScores?.some((rubric) => rubric.score < 0 || rubric.score > (rubric.maxScore ?? 5))) {
    return res.status(400).json({ error: "invalid rubric score", requestId: (req as any).rid });
  }
  const submission = await q(`SELECT s.*, a.max_score, a.course_id, c.owner_id
    FROM assignment_submissions s
    JOIN assignments a ON a.id=s.assignment_id
    JOIN courses c ON c.id=a.course_id
    WHERE s.id=$1`, [req.params.id]);
  if (!submission.rows[0]) return res.status(404).json({ error: "submission not found" });
  if (req.user.role !== "ADMIN" && submission.rows[0].owner_id !== req.user.id) {
    return res.status(403).json({ error: "not course staff" });
  }
  if (!isValidScore(score, submission.rows[0].max_score)) return res.status(400).json({ error: "invalid score" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("UPDATE assignment_submissions SET score=$1, feedback=$2, graded_by=$3, graded_at=now() WHERE id=$4", [score, feedback, req.user.id, req.params.id]);
    await client.query("INSERT INTO grade_audit (id,submission_id,actor_id,previous_score,new_score,reason) VALUES ($1,$2,$3,$4,$5,$6)", [newId(), req.params.id, req.user.id, submission.rows[0].score, score, feedback || "grade updated"]);
    if (rubricScores) {
      await client.query("DELETE FROM rubric_scores WHERE submission_id=$1", [req.params.id]);
      for (const rubric of rubricScores) {
        await client.query("INSERT INTO rubric_scores (id,submission_id,criterion,score,weight,max_score) VALUES ($1,$2,$3,$4,$5,$6)", [newId(), req.params.id, rubric.criterion, rubric.score, rubric.weight ?? 1, rubric.maxScore ?? 5]);
      }
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
  const r = await q("SELECT * FROM assignment_submissions WHERE id=$1", [req.params.id]);
  res.json(r.rows[0]);
});

// CERTIFICATES
app.post("/api/certificates", auth, requireRole("ADMIN","INSTRUCTOR"), async (req: AuthReq, res) => {
  const { userId, courseId, data } = req.body || {};
  if (!userId || !courseId) return res.status(400).json({ error: "userId and courseId required" });
  const course = await q("SELECT id,owner_id FROM courses WHERE id=$1", [courseId]);
  if (!course.rows[0]) return res.status(404).json({ error: "course not found" });
  if (req.user.role !== "ADMIN" && course.rows[0].owner_id !== req.user.id) {
    return res.status(403).json({ error: "not course owner" });
  }
  const enrollment = await q("SELECT 1 FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='ACTIVE'", [userId, courseId]);
  if (!enrollment.rows[0]) return res.status(403).json({ error: "learner is not enrolled" });
  const progress = await q(`SELECT COUNT(*) total, COUNT(*) FILTER (WHERE lp.completed) completed
    FROM lessons l JOIN topics t ON t.id=l.topic_id
    LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.user_id=$1
    WHERE t.course_id=$2`, [userId, courseId]);
  const row = progress.rows[0];
  const assessmentProgress = await q(`SELECT
      COUNT(*) total_assessments,
      COUNT(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM assessment_attempts aa
        WHERE aa.assessment_id=a.id AND aa.user_id=$1
          AND aa.percentage >= a.passing_score
      )) passed_assessments
    FROM assessments a WHERE a.course_id=$2`, [userId, courseId]);
  const assessmentRow = assessmentProgress.rows[0];
  if (!isCertificateEligible(parseInt(row.total), parseInt(row.completed), parseInt(assessmentRow.total_assessments), parseInt(assessmentRow.passed_assessments))) {
    return res.status(409).json({ error: "certificate requirements not met" });
  }
  const id = newId();
  const result = await q(`INSERT INTO certificates (id,user_id,course_id,data)
    VALUES ($1,$2,$3,$4) ON CONFLICT (user_id,course_id) DO NOTHING RETURNING *`,
  [id, userId, courseId, data ? JSON.stringify(data) : null]);
  if (!result.rows[0]) return res.status(409).json({ error: "already issued" });
  res.status(201).json(result.rows[0]);
});
app.get("/api/certificates/me", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT * FROM certificates WHERE user_id=$1", [req.user.id]);
  res.json({ data: r.rows });
});

// PREREQUISITES AND SERVER-SIDE LEARNING RULES
app.post("/api/lessons/:lessonId/prerequisites", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({ prerequisiteId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "prerequisiteId required" });
  const { prerequisiteId } = parsed.data;
  if (prerequisiteId === req.params.lessonId) return res.status(400).json({ error: "lesson cannot depend on itself" });
  const lesson = await q("SELECT t.course_id FROM lessons l JOIN topics t ON t.id=l.topic_id WHERE l.id=$1", [req.params.lessonId]);
  if (!lesson.rows[0]) return res.status(404).json({ error: "lesson not found" });
  const prerequisite = await q("SELECT t.course_id FROM lessons l JOIN topics t ON t.id=l.topic_id WHERE l.id=$1", [prerequisiteId]);
  if (!prerequisite.rows[0] || prerequisite.rows[0].course_id !== lesson.rows[0].course_id) {
    return res.status(400).json({ error: "prerequisite must belong to the same course" });
  }
  if (!await assertCourseOwner(lesson.rows[0].course_id, req.user, res)) return;
  await q("INSERT INTO lesson_prerequisites (lesson_id,prerequisite_id) VALUES ($1,$2) ON CONFLICT DO NOTHING", [req.params.lessonId, prerequisiteId]);
  res.status(201).json({ lessonId: req.params.lessonId, prerequisiteId });
});
app.get("/api/lessons/:lessonId/access", auth, async (req: AuthReq, res) => {
  const enrolled = await q(`SELECT 1 FROM enrollments e JOIN topics t ON t.course_id=e.course_id JOIN lessons l ON l.topic_id=t.id WHERE e.user_id=$1 AND l.id=$2 AND e.status='ACTIVE'`, [req.user.id, req.params.lessonId]);
  if (!enrolled.rows[0]) return res.status(403).json({ error: "lesson is restricted" });
  const missing = await q(`SELECT p.prerequisite_id FROM lesson_prerequisites p WHERE p.lesson_id=$1
    AND NOT EXISTS (SELECT 1 FROM lesson_progress lp WHERE lp.user_id=$2 AND lp.lesson_id=p.prerequisite_id AND lp.completed=true)`, [req.params.lessonId, req.user.id]);
  if (missing.rows.length) return res.status(403).json({ error: "prerequisites incomplete", missing: missing.rows.map((r: any) => r.prerequisite_id) });
  res.json({ accessible: true });
});
app.post("/api/attempts/:id/reevaluate", auth, requireRole("INSTRUCTOR","ASSESSOR","ADMIN"), async (req: AuthReq, res) => {
  const parsed = z.object({ score: z.number().finite() }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "invalid score" });
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const attempt = await client.query(`SELECT aa.*,c.owner_id
      FROM assessment_attempts aa
      JOIN assessments a ON a.id=aa.assessment_id
      JOIN courses c ON c.id=a.course_id
      WHERE aa.id=$1 FOR UPDATE OF aa`, [req.params.id]);
    if (!attempt.rows[0]) {
      await client.query("ROLLBACK");
      return res.status(404).json({ error: "not found" });
    }
    if (req.user.role !== "ADMIN" && attempt.rows[0].owner_id !== req.user.id) {
      await client.query("ROLLBACK");
      return res.status(403).json({ error: "not course staff" });
    }
    if (attempt.rows[0].status !== "SUBMITTED") {
      await client.query("ROLLBACK");
      return res.status(409).json({ error: "only submitted attempts can be re-evaluated" });
    }
    const { score } = parsed.data;
    if (!isValidScore(score, attempt.rows[0].max_score)) {
      await client.query("ROLLBACK");
      return res.status(400).json({ error: "invalid score" });
    }
    const percentage = attempt.rows[0].max_score ? score / attempt.rows[0].max_score * 100 : 0;
    const result = await client.query("UPDATE assessment_attempts SET score=$1,percentage=$2,status='GRADED' WHERE id=$3 RETURNING *", [score, percentage, req.params.id]);
    await client.query("INSERT INTO grade_audit (id,attempt_id,actor_id,previous_score,new_score,reason) VALUES ($1,$2,$3,$4,$5,$6)", [newId(), req.params.id, req.user.id, attempt.rows[0].score, score, "assessment re-evaluation"]);
    await client.query("COMMIT");
    res.json(result.rows[0]);
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
});
app.post("/api/certificates/eligible", auth, async (req: AuthReq, res) => {
  const { courseId } = req.body || {};
  if (!courseId) return res.status(400).json({ error: "courseId required" });
  const enrolled = await q("SELECT status FROM enrollments WHERE user_id=$1 AND course_id=$2 AND status='ACTIVE'", [req.user.id, courseId]);
  if (!enrolled.rows[0]) return res.status(403).json({ error: "not actively enrolled" });
  const progress = await q(`SELECT COUNT(*) total, COUNT(*) FILTER (WHERE lp.completed) completed
    FROM lessons l JOIN topics t ON t.id=l.topic_id
    LEFT JOIN lesson_progress lp ON lp.lesson_id=l.id AND lp.user_id=$1
    WHERE t.course_id=$2`, [req.user.id, courseId]);
  const row = progress.rows[0];
  const assessmentProgress = await q(`SELECT
      COUNT(*) total_assessments,
      COUNT(*) FILTER (WHERE EXISTS (
        SELECT 1 FROM assessment_attempts aa
        WHERE aa.assessment_id=a.id AND aa.user_id=$1
          AND aa.percentage >= a.passing_score
      )) passed_assessments
    FROM assessments a WHERE a.course_id=$2`, [req.user.id, courseId]);
  const assessmentRow = assessmentProgress.rows[0];
  const eligible = isCertificateEligible(parseInt(row.total), parseInt(row.completed), parseInt(assessmentRow.total_assessments), parseInt(assessmentRow.passed_assessments));
  res.json({ eligible, completedLessons: parseInt(row.completed), totalLessons: parseInt(row.total), passedAssessments: parseInt(assessmentRow.passed_assessments), totalAssessments: parseInt(assessmentRow.total_assessments) });
});

// ASSESSMENT 08 - MOCK/SANDBOX EDTECH INTEGRATIONS
app.post("/api/integrations/video/sign", auth, async (req: AuthReq, res) => {
  const parsed = z.object({ lessonId: z.string().min(1) }).safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: "lessonId required" });
  const { lessonId } = parsed.data;
  const access = await q(`SELECT l.id FROM enrollments e
    JOIN topics t ON t.course_id=e.course_id
    JOIN lessons l ON l.topic_id=t.id
    WHERE e.user_id=$1 AND l.id=$2 AND e.status='ACTIVE'`, [req.user.id, lessonId]);
  if (!access.rows[0]) return res.status(403).json({ error: "video access denied" });
  const missing = await q(`SELECT 1 FROM lesson_prerequisites p
    WHERE p.lesson_id=$1 AND NOT EXISTS (
      SELECT 1 FROM lesson_progress lp
      WHERE lp.user_id=$2 AND lp.lesson_id=p.prerequisite_id AND lp.completed=true
    ) LIMIT 1`, [lessonId, req.user.id]);
  if (missing.rows[0]) return res.status(403).json({ error: "lesson prerequisites incomplete" });
  res.json({ provider: "mock-stream", lessonId, signedUrl: `https://video.example.test/mock/${encodeURIComponent(lessonId || "sample")}`, expiresInSeconds: 900 });
});
app.post("/api/integrations/storage/upload", auth, async (req: AuthReq, res) => {
  const { filename, contentType } = req.body || {};
  if (!filename) return res.status(400).json({ error: "filename required" });
  res.status(201).json({ uploadUrl: "https://storage.example.test/upload", objectUrl: `https://storage.example.test/objects/${encodeURIComponent(filename)}`, contentType: contentType || "application/octet-stream" });
});
app.post("/api/integrations/email", auth, async (req: AuthReq, res) => {
  const { to, subject } = req.body || {};
  if (!to || !subject) return res.status(400).json({ error: "to and subject required" });
  res.status(202).json({ sandbox: true, status: "queued", id: newId() });
});
app.post("/api/integrations/calendar", auth, async (req: AuthReq, res) => {
  const { title, startsAt } = req.body || {};
  if (!title || !startsAt) return res.status(400).json({ error: "title and startsAt required" });
  res.status(201).json({ sandbox: true, eventId: newId(), title, startsAt });
});
app.post("/api/payments/sandbox/checkout", auth, async (req: AuthReq, res) => {
  const { courseId } = req.body || {};
  if (!courseId) return res.status(400).json({ error: "courseId required" });
  res.status(201).json({ provider: "sandbox", checkoutUrl: `https://payments.example.test/checkout/${encodeURIComponent(courseId)}`, paymentId: newId() });
});
app.post("/api/payments/sandbox/webhook", async (req, res) => {
  const { paymentId, status, courseId } = req.body || {};
  if (!paymentId || !status || !courseId) return res.status(400).json({ error: "invalid sandbox event" });
  await q(`INSERT INTO integration_events (id,provider,event_type,idempotency_key,payload,processed_at)
    VALUES ($1,'sandbox-payment','payment-status',$2,$3,now())
    ON CONFLICT (idempotency_key) DO NOTHING`, [newId(), paymentId, JSON.stringify({ status, courseId })]);
  res.status(status === "paid" ? 200 : 202).json({ received: true, idempotencyKey: paymentId });
});

app.use((err: any, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  const status = err?.status === 413 ? 413 : 500;
  console.error(JSON.stringify({
    event: "request_error",
    requestId: (_req as any).rid,
    status,
  }));
  res.status(status).json({
    error: status === 413 ? "request body too large" : "internal server error",
    requestId: (_req as any).rid,
  });
});

export { app };

if (require.main === module) {
  const port = process.env.PORT || 4000;
  const server = app.listen(port, () => console.log("backend on", port));
  const shutdown = () => server.close(() => process.exit(0));
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
}
