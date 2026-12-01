import request from "supertest";

jest.mock("./db", () => ({
  pool: { connect: jest.fn() },
  q: jest.fn(async (sql: string) => {
    if (sql.includes("SELECT id FROM users WHERE email")) return { rows: [] };
    if (sql.includes("INSERT INTO users")) return { rows: [{ id: "learner-1", email: "learner@example.test", name: "Synthetic Learner", role: "LEARNER" }] };
    return { rows: [] };
  }),
}));

import { app } from "./index";

describe("EduSphere API", () => {
  it("reports health", async () => {
    const response = await request(app).get("/health");
    expect(response.status).toBe(200);
    expect(response.body.status).toBe("ok");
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
      name: "Synthetic Attacker",
      role: "ADMIN",
    });
    expect(response.status).toBe(400);
    expect(response.body.error).toBe("only learner registration is public");
  });

  it("rejects invalid course pagination", async () => {
    const response = await request(app).get("/api/courses?page=0&limit=101");
    expect(response.status).toBe(400);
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
});
