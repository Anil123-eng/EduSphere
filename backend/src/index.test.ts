import request from "supertest";

jest.mock("./db", () => ({
  pool: { connect: jest.fn() },
  q: jest.fn(),
}));

import { app } from "./index";
import { pool, q } from "./db";
import { signAccess, signRefresh } from "./utils/jwt";

describe("EduSphere API", () => {
  beforeEach(() => {
    (q as jest.Mock).mockReset();
    (pool.connect as jest.Mock).mockReset();
    (q as jest.Mock).mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id FROM users WHERE email")) return { rows: [] };
      if (sql.includes("INSERT INTO users")) {
        return { rows: [{ id: "learner-1", email: "learner@example.test", name: "Synthetic Learner", role: "LEARNER" }] };
      }
      if (sql.includes("SELECT id,email,name,role FROM users WHERE id=$1")) {
        return { rows: [{ id: "instructor-1", email: "instructor@example.test", name: "Synthetic Instructor", role: "INSTRUCTOR" }] };
      }
      if (sql.includes("SELECT owner_id FROM courses WHERE id=$1")) return { rows: [{ owner_id: "another-instructor" }] };
      if (sql.includes("SELECT owner_id,status FROM courses WHERE id=$1")) {
        return { rows: [{ owner_id: "another-instructor", status: "DRAFT" }] };
      }
      return { rows: [] };
    });
  });

  it("reports health", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
  });

  it("generates distinct refresh tokens for repeated logins", () => {
    const user = { id: "learner-1", email: "learner@example.test", role: "LEARNER" };
    expect(signRefresh(user)).not.toBe(signRefresh(user));
  });

  it("redirects the API root to the web application", async () => {
    const response = await request(app).get("/");
    expect(response.status).toBe(302);
    expect(response.headers.location).toMatch(/^http:\/\/localhost:/);
  });

  it("rejects missing authentication", async () => {
    const response = await request(app).get("/api/users/me");
    expect(response.status).toBe(401);
  });

  it("rejects invalid lesson progress access", async () => {
    const response = await request(app).post("/api/lessons/missing/progress").send({ completed: true });
    expect(response.status).toBe(401);
  });

  it("rejects public registration with a privileged role", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "attacker@example.test",
      password: "SyntheticPassword123!",
      confirmPassword: "SyntheticPassword123!",
      name: "Synthetic Attacker",
      role: "ADMIN",
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("only learner registration is public");
  });

  it("rejects registration passwords shorter than eight characters", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "short@example.test",
      password: "1234567",
      confirmPassword: "1234567",
      name: "Short Password",
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Password must contain at least 8 characters.");
  });

  it("rejects registration when confirmation does not match", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "mismatch@example.test",
      password: "Test@123",
      confirmPassword: "Test@124",
      name: "Mismatch Password",
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("Passwords do not match.");
  });

  it("accepts registration passwords with exactly eight characters", async () => {
    const response = await request(app).post("/api/auth/register").send({
      email: "valid@example.test",
      password: "Test@123",
      confirmPassword: "Test@123",
      name: "Valid Password",
    });
    expect(response.status).toBe(201);
    expect(response.body.user.role).toBe("LEARNER");
  });

  it("rejects malformed login input instead of throwing a server error", async () => {
    const response = await request(app).post("/api/auth/login").send({});
    expect(response.status).toBe(400);
  });

  it("does not allow an instructor to edit another owner's course", async () => {
    const token = signAccess({ id: "instructor-1", email: "instructor@example.test", role: "INSTRUCTOR" });
    const response = await request(app)
      .patch("/api/courses/course-owned-by-someone-else")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Tampered title" });
    expect(response.status).toBe(403);
  });

  it("does not allow learners to enroll in unpublished courses", async () => {
    const token = signAccess({ id: "learner-1", email: "learner@example.test", role: "LEARNER" });
    const response = await request(app)
      .post("/api/courses/draft-course/enroll")
      .set("Authorization", `Bearer ${token}`);
    expect(response.status).toBe(404);
  });

  it("hides draft course details from public requests", async () => {
    const response = await request(app).get("/api/courses/draft-course");
    expect(response.status).toBe(404);
  });

  it("rejects invalid course pagination", async () => {
    const response = await request(app).get("/api/courses?page=0&limit=101");
    expect(response.status).toBe(400);
  });

  it("returns an empty public catalog using valid pagination parameters", async () => {
    const response = await request(app).get("/api/courses?page=2&limit=5&search=math");
    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: [], page: 2, limit: 5 });
    expect(q).toHaveBeenCalledWith(
      expect.stringContaining("LIMIT $2 OFFSET $3"),
      ["math", 5, 5],
    );
  });

  it("does not expose server exception details to API clients", async () => {
    (q as jest.Mock).mockRejectedValueOnce(new Error("synthetic database diagnostic"));
    const response = await request(app).get("/api/courses");
    expect(response.status).toBe(500);
    expect(response.body.error).toBe("internal server error");
    expect(JSON.stringify(response.body)).not.toContain("synthetic database diagnostic");
  });

  it("updates the authenticated user's profile", async () => {
    (q as jest.Mock).mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id,email,name,role FROM users WHERE id=$1")) {
        return { rows: [{ id: "learner-1", email: "learner@example.test", name: "Old Name", role: "LEARNER" }] };
      }
      if (sql.includes("UPDATE users SET name=")) {
        return { rows: [{ id: "learner-1", email: "learner@example.test", name: "Updated Name", role: "LEARNER" }] };
      }
      return { rows: [] };
    });
    const token = signAccess({ id: "learner-1", email: "learner@example.test", role: "LEARNER" });
    const response = await request(app)
      .patch("/api/users/me")
      .set("Authorization", `Bearer ${token}`)
      .send({ name: "Updated Name" });
    expect(response.status).toBe(200);
    expect(response.body.name).toBe("Updated Name");
  });

  it("exposes basic operational metrics", async () => {
    const response = await request(app).get("/metrics");
    expect(response.status).toBe(200);
    expect(response.body).toEqual(expect.objectContaining({
      requests: expect.any(Number),
      inFlight: expect.any(Number),
      status2xx: expect.any(Number),
    }));
  });

  it("does not sign video access when lesson prerequisites are incomplete", async () => {
    (q as jest.Mock).mockImplementation(async (sql: string) => {
      if (sql.includes("SELECT id,email,name,role FROM users WHERE id=$1")) {
        return { rows: [{ id: "learner-1", email: "learner@example.test", name: "Synthetic Learner", role: "LEARNER" }] };
      }
      if (sql.includes("FROM enrollments e")) return { rows: [{ id: "restricted-lesson" }] };
      if (sql.includes("FROM lesson_prerequisites p")) return { rows: [{ prerequisite_id: "required-lesson" }] };
      return { rows: [] };
    });
    const token = signAccess({ id: "learner-1", email: "learner@example.test", role: "LEARNER" });
    const response = await request(app)
      .post("/api/integrations/video/sign")
      .set("Authorization", `Bearer ${token}`)
      .send({ lessonId: "restricted-lesson" });
    expect(response.status).toBe(403);
    expect(response.body.error).toBe("lesson prerequisites incomplete");
  });

  it("updates a grade and its audit record in one transaction", async () => {
    const query = jest.fn(async (sql: string) => {
      if (sql.includes("FROM assessment_attempts aa")) {
        return { rows: [{ id: "attempt-1", owner_id: "instructor-1", status: "SUBMITTED", max_score: 100, score: 70 }] };
      }
      if (sql.startsWith("UPDATE assessment_attempts")) return { rows: [{ id: "attempt-1", score: 90, percentage: 90, status: "GRADED" }] };
      return { rows: [] };
    });
    const release = jest.fn();
    (pool.connect as jest.Mock).mockResolvedValue({ query, release });
    const token = signAccess({ id: "instructor-1", email: "instructor@example.test", role: "INSTRUCTOR" });
    const response = await request(app)
      .post("/api/attempts/attempt-1/reevaluate")
      .set("Authorization", `Bearer ${token}`)
      .send({ score: 90 });
    expect(response.status).toBe(200);
    expect(query.mock.calls.map(([sql]) => sql)).toEqual([
      "BEGIN",
      expect.stringContaining("FOR UPDATE OF aa"),
      expect.stringContaining("UPDATE assessment_attempts"),
      expect.stringContaining("INSERT INTO grade_audit"),
      "COMMIT",
    ]);
    expect(release).toHaveBeenCalledTimes(1);
  });
});
