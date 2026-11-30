import express from "express";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import { v4 as uuidv4 } from "uuid";
import dotenv from "dotenv";
import bcrypt from "bcryptjs";
import { pool, q } from "./db";
import { newId } from "./utils/id";
import { signAccess, signRefresh, verifyRefresh } from "./utils/jwt";
import { auth, requireRole, AuthReq } from "./middleware/auth";

dotenv.config();
const app = express();
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:3000", credentials: true }));
app.use(express.json());
app.use((req, res, next) => { (req as any).rid = uuidv4(); res.setHeader("X-Request-Id", (req as any).rid); next(); });
app.use(morgan("combined"));

// health
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/ready", async (_req, res) => { try { await q("SELECT 1"); res.json({ ready: true }); } catch { res.status(503).json({ ready: false }); } });

// AUTH
app.post("/api/auth/register", async (req, res) => {
  const { email, password, name, role } = req.body || {};
  if (!email || !password || !name) return res.status(400).json({ error: "missing fields" });
  const exists = await q("SELECT id FROM users WHERE email=$1", [email]);
  if (exists.rows[0]) return res.status(409).json({ error: "email exists" });
  const hash = await bcrypt.hash(password, 10);
  const id = newId();
  const r = await q("INSERT INTO users (id,email,password_hash,name,role) VALUES ($1,$2,$3,$4,$5) RETURNING id,email,name,role", [id, email, hash, name, role || "LEARNER"]);
  const u = r.rows[0];
  const access = signAccess(u); const refresh = signRefresh(u);
  await q("INSERT INTO refresh_tokens (id,token,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '7 days')", [newId(), refresh, u.id]);
  res.status(201).json({ user: u, accessToken: access, refreshToken: refresh });
});
app.post("/api/auth/login", async (req, res) => {
  const { email, password } = req.body || {};
  const r = await q("SELECT * FROM users WHERE email=$1", [email]);
  const u = r.rows[0];
  if (!u || !(await bcrypt.compare(password, u.password_hash))) return res.status(401).json({ error: "invalid credentials" });
  const user = { id: u.id, email: u.email, name: u.name, role: u.role };
  const access = signAccess(user); const refresh = signRefresh(user);
  await q("INSERT INTO refresh_tokens (id,token,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '7 days')", [newId(), refresh, u.id]);
  res.json({ user, accessToken: access, refreshToken: refresh });
});
app.post("/api/auth/refresh", async (req, res) => {
  const { refreshToken } = req.body || {};
  try {
    const p = verifyRefresh(refreshToken);
    const r = await q("SELECT * FROM refresh_tokens WHERE token=$1 AND revoked=false", [refreshToken]);
    if (!r.rows[0]) return res.status(401).json({ error: "revoked" });
    await q("UPDATE refresh_tokens SET revoked=true WHERE token=$1", [refreshToken]);
    const u = await q("SELECT id,email,name,role FROM users WHERE id=$1", [p.id]);
    const user = u.rows[0];
    const access = signAccess(user); const refresh = signRefresh(user);
    await q("INSERT INTO refresh_tokens (id,token,user_id,expires_at) VALUES ($1,$2,$3,now()+interval '7 days')", [newId(), refresh, user.id]);
    res.json({ accessToken: access, refreshToken: refresh });
  } catch { res.status(401).json({ error: "invalid" }); }
});
app.post("/api/auth/logout", auth, async (req: AuthReq, res) => {
  const { refreshToken } = req.body || {};
  if (refreshToken) await q("UPDATE refresh_tokens SET revoked=true WHERE token=$1", [refreshToken]);
  res.json({ ok: true });
});
app.get("/api/users/me", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT id,email,name,role FROM users WHERE id=$1", [req.user.id]);
  res.json(r.rows[0]);
});
app.patch("/api/users/me", auth, async (req: AuthReq, res) => {
  const { name } = req.body || {};
  const r = await q("UPDATE users SET name=COALESCE($1,name), updated_at=now() WHERE id=$2 RETURNING id,email,name,role", [name, req.user.id]);
  res.json(r.rows[0]);
});

// ADMIN user management
app.get("/api/admin/users", auth, requireRole("ADMIN"), async (req, res) => {
  const r = await q("SELECT id,email,name,role,created_at FROM users ORDER BY created_at DESC");
  res.json({ data: r.rows });
});

// COURSES
app.get("/api/courses", async (req, res) => {
  const status = req.query.status as string;
  const r = status ? await q("SELECT * FROM courses WHERE status=$1 ORDER BY created_at DESC", [status]) : await q("SELECT * FROM courses ORDER BY created_at DESC");
  res.json({ data: r.rows });
});
app.get("/api/courses/:id", async (req, res) => {
  const r = await q("SELECT * FROM courses WHERE id=$1", [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: "not found" });
  res.json(r.rows[0]);
});
app.post("/api/courses", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const { title, description } = req.body || {};
  if (!title) return res.status(400).json({ error: "title required" });
  const id = newId();
  const r = await q("INSERT INTO courses (id,title,description,owner_id) VALUES ($1,$2,$3,$4) RETURNING *", [id, title, description, req.user.id]);
  res.status(201).json(r.rows[0]);
});
app.patch("/api/courses/:id", auth, async (req: AuthReq, res) => {
  const { title, description, status } = req.body || {};
  const c = await q("SELECT * FROM courses WHERE id=$1", [req.params.id]);
  if (!c.rows[0]) return res.status(404).json({ error: "not found" });
  if (req.user.role !== "ADMIN" && c.rows[0].owner_id !== req.user.id) return res.status(403).json({ error: "forbidden" });
  const r = await q("UPDATE courses SET title=COALESCE($1,title), description=COALESCE($2,description), status=COALESCE($3,status), updated_at=now() WHERE id=$4 RETURNING *", [title, description, status, req.params.id]);
  res.json(r.rows[0]);
});
app.delete("/api/courses/:id", auth, async (req: AuthReq, res) => {
  const c = await q("SELECT * FROM courses WHERE id=$1", [req.params.id]);
  if (!c.rows[0]) return res.status(404).json({ error: "not found" });
  if (req.user.role !== "ADMIN" && c.rows[0].owner_id !== req.user.id) return res.status(403).json({ error: "forbidden" });
  await q("DELETE FROM courses WHERE id=$1", [req.params.id]);
  res.json({ ok: true });
});

// TOPICS
app.get("/api/courses/:courseId/topics", async (req, res) => {
  const r = await q("SELECT * FROM topics WHERE course_id=$1 ORDER BY \"order\"", [req.params.courseId]);
  res.json({ data: r.rows });
});
app.post("/api/courses/:courseId/topics", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const { title, order } = req.body || {};
  if (!title) return res.status(400).json({ error: "title required" });
  const id = newId();
  const r = await q("INSERT INTO topics (id,course_id,title,\"order\") VALUES ($1,$2,$3,$4) RETURNING *", [id, req.params.courseId, title, order || 0]);
  res.status(201).json(r.rows[0]);
});

// LESSONS
app.get("/api/topics/:topicId/lessons", async (req, res) => {
  const r = await q("SELECT * FROM lessons WHERE topic_id=$1 ORDER BY \"order\"", [req.params.topicId]);
  res.json({ data: r.rows });
});
app.post("/api/topics/:topicId/lessons", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const { title, content, videoUrl, order } = req.body || {};
  if (!title) return res.status(400).json({ error: "title required" });
  const id = newId();
  const r = await q("INSERT INTO lessons (id,topic_id,title,content,video_url,\"order\") VALUES ($1,$2,$3,$4,$5,$6) RETURNING *", [id, req.params.topicId, title, content, videoUrl, order || 0]);
  res.status(201).json(r.rows[0]);
});

// ENROLLMENTS
app.post("/api/courses/:courseId/enroll", auth, async (req: AuthReq, res) => {
  try {
    const id = newId();
    const r = await q("INSERT INTO enrollments (id,user_id,course_id) VALUES ($1,$2,$3) RETURNING *", [id, req.user.id, req.params.courseId]);
    res.status(201).json(r.rows[0]);
  } catch (e: any) { res.status(409).json({ error: "already enrolled" }); }
});
app.get("/api/enrollments/me", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT e.*, c.title FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=$1", [req.user.id]);
  res.json({ data: r.rows });
});

// PROGRESS
app.post("/api/lessons/:lessonId/progress", auth, async (req: AuthReq, res) => {
  const { completed } = req.body || {};
  const id = newId();
  const r = await q(`INSERT INTO lesson_progress (id,user_id,lesson_id,completed) VALUES ($1,$2,$3,$4)
    ON CONFLICT (user_id,lesson_id) DO UPDATE SET completed=EXCLUDED.completed, updated_at=now() RETURNING *`, [id, req.user.id, req.params.lessonId, !!completed]);
  res.json(r.rows[0]);
});
app.get("/api/progress/course/:courseId", auth, async (req: AuthReq, res) => {
  const r = await q(`SELECT lp.* FROM lesson_progress lp JOIN lessons l ON l.id=lp.lesson_id JOIN topics t ON t.id=l.topic_id WHERE lp.user_id=$1 AND t.course_id=$2`, [req.user.id, req.params.courseId]);
  res.json({ data: r.rows });
});

// ASSESSMENTS
app.get("/api/courses/:courseId/assessments", async (req, res) => {
  const r = await q("SELECT * FROM assessments WHERE course_id=$1", [req.params.courseId]);
  res.json({ data: r.rows });
});
app.post("/api/courses/:courseId/assessments", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const { title, maxAttempts, passingScore } = req.body || {};
  const id = newId(); const vid = newId();
  await q("INSERT INTO assessments (id,course_id,title,max_attempts,passing_score) VALUES ($1,$2,$3,$4,$5)", [id, req.params.courseId, title, maxAttempts||3, passingScore||60]);
  await q("INSERT INTO assessment_versions (id,assessment_id,version) VALUES ($1,$2,1)", [vid, id]);
  res.status(201).json({ id, versionId: vid });
});
app.post("/api/assessments/:id/questions", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req, res) => {
  const { versionId, text, marks, options } = req.body || {};
  const qid = newId();
  await q("INSERT INTO questions (id,version_id,text,marks) VALUES ($1,$2,$3,$4)", [qid, versionId, text, marks||1]);
  for (const o of (options||[])) {
    await q("INSERT INTO answer_options (id,question_id,text,is_correct) VALUES ($1,$2,$3,$4)", [newId(), qid, o.text, !!o.isCorrect]);
  }
  res.status(201).json({ id: qid });
});
app.post("/api/assessments/:id/attempts", auth, async (req: AuthReq, res) => {
  const a = await q("SELECT * FROM assessments WHERE id=$1", [req.params.id]);
  if (!a.rows[0]) return res.status(404).json({ error: "not found" });
  const cnt = await q("SELECT COUNT(*) c FROM assessment_attempts WHERE assessment_id=$1 AND user_id=$2", [req.params.id, req.user.id]);
  if (parseInt(cnt.rows[0].c) >= a.rows[0].max_attempts) return res.status(403).json({ error: "max attempts reached" });
  const v = await q("SELECT id FROM assessment_versions WHERE assessment_id=$1 ORDER BY version DESC LIMIT 1", [req.params.id]);
  const id = newId();
  const r = await q("INSERT INTO assessment_attempts (id,assessment_id,user_id,version_id) VALUES ($1,$2,$3,$4) RETURNING *", [id, req.params.id, req.user.id, v.rows[0].id]);
  res.status(201).json(r.rows[0]);
});
app.post("/api/attempts/:id/submit", auth, async (req: AuthReq, res) => {
  const { answers } = req.body || {};
  const att = await q("SELECT * FROM assessment_attempts WHERE id=$1", [req.params.id]);
  if (!att.rows[0]) return res.status(404).json({ error: "not found" });
  if (att.rows[0].user_id !== req.user.id) return res.status(403).json({ error: "forbidden" });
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
  const r = await q("UPDATE assessment_attempts SET status='SUBMITTED', score=$1, max_score=$2, percentage=$3, answers=$4, submitted_at=now() WHERE id=$5 RETURNING *", [score, maxScore, pct, JSON.stringify(answers||{}), req.params.id]);
  res.json(r.rows[0]);
});
app.get("/api/attempts/:id", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT * FROM assessment_attempts WHERE id=$1", [req.params.id]);
  if (!r.rows[0]) return res.status(404).json({ error: "not found" });
  if (r.rows[0].user_id !== req.user.id && req.user.role !== "ADMIN") return res.status(403).json({ error: "forbidden" });
  res.json(r.rows[0]);
});

// ASSIGNMENTS
app.get("/api/courses/:courseId/assignments", async (req, res) => {
  const r = await q("SELECT * FROM assignments WHERE course_id=$1", [req.params.courseId]);
  res.json({ data: r.rows });
});
app.post("/api/courses/:courseId/assignments", auth, requireRole("INSTRUCTOR","COURSE_AUTHOR","ADMIN"), async (req: AuthReq, res) => {
  const { title, description, dueDate, maxScore } = req.body || {};
  const id = newId();
  const r = await q("INSERT INTO assignments (id,course_id,title,description,due_date,max_score) VALUES ($1,$2,$3,$4,$5,$6) RETURNING *", [id, req.params.courseId, title, description, dueDate, maxScore||100]);
  res.status(201).json(r.rows[0]);
});
app.post("/api/assignments/:id/submit", auth, async (req: AuthReq, res) => {
  const { content, fileUrl } = req.body || {};
  const id = newId();
  try {
    const r = await q("INSERT INTO assignment_submissions (id,assignment_id,user_id,content,file_url) VALUES ($1,$2,$3,$4,$5) RETURNING *", [id, req.params.id, req.user.id, content, fileUrl]);
    res.status(201).json(r.rows[0]);
  } catch { res.status(409).json({ error: "already submitted" }); }
});
app.get("/api/assignments/:id/submissions", auth, requireRole("INSTRUCTOR","ASSESSOR","ADMIN"), async (req, res) => {
  const r = await q("SELECT s.*, u.name, u.email FROM assignment_submissions s JOIN users u ON u.id=s.user_id WHERE s.assignment_id=$1", [req.params.id]);
  res.json({ data: r.rows });
});
app.post("/api/submissions/:id/grade", auth, requireRole("INSTRUCTOR","ASSESSOR","ADMIN"), async (req: AuthReq, res) => {
  const { score, feedback, rubricScores } = req.body || {};
  await q("UPDATE assignment_submissions SET score=$1, feedback=$2, graded_by=$3, graded_at=now() WHERE id=$4", [score, feedback, req.user.id, req.params.id]);
  if (Array.isArray(rubricScores)) {
    await q("DELETE FROM rubric_scores WHERE submission_id=$1", [req.params.id]);
    for (const r of rubricScores) await q("INSERT INTO rubric_scores (id,submission_id,criterion,score,weight,max_score) VALUES ($1,$2,$3,$4,$5,$6)", [newId(), req.params.id, r.criterion, r.score, r.weight||1, r.maxScore||5]);
  }
  const r = await q("SELECT * FROM assignment_submissions WHERE id=$1", [req.params.id]);
  res.json(r.rows[0]);
});

// CERTIFICATES
app.post("/api/certificates", auth, requireRole("ADMIN","INSTRUCTOR"), async (req: AuthReq, res) => {
  const { userId, courseId, data } = req.body || {};
  const id = newId();
  try {
    const r = await q("INSERT INTO certificates (id,user_id,course_id,data) VALUES ($1,$2,$3,$4) RETURNING *", [id, userId, courseId, data ? JSON.stringify(data) : null]);
    res.status(201).json(r.rows[0]);
  } catch { res.status(409).json({ error: "already issued" }); }
});
app.get("/api/certificates/me", auth, async (req: AuthReq, res) => {
  const r = await q("SELECT * FROM certificates WHERE user_id=$1", [req.user.id]);
  res.json({ data: r.rows });
});

const port = process.env.PORT || 4000;
app.listen(port, () => console.log("backend on", port));
