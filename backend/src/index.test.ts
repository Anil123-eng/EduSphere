import request from "supertest";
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
});
