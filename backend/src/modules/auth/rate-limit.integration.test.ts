import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const credentials = { username: "ana", password: "super-secret" };

const login = (password = credentials.password) =>
  request(app)
    .post("/api/auth/login")
    .send({ ...credentials, password });

const cardLogin = () =>
  request(app).post("/api/auth/login/card").send({ cardRef: "12345678" });

// The counter lives in memory for the whole file, so this is a single story.
describe("login rate limit", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("blocks after 10 failures across both logins, not counting successes", async () => {
    await prisma.user.create({
      data: {
        username: credentials.username,
        email: "ana@example.com",
        passwordHash: await hashPassword(credentials.password),
        name: "Ana",
        lastname: "Perez",
      },
    });
    for (let attempt = 0; attempt < 12; attempt++) {
      expect((await login()).status).toBe(200);
    }
    for (let attempt = 0; attempt < 5; attempt++) {
      expect((await login("wrong-password")).status).toBe(401);
      expect((await cardLogin()).status).toBe(401);
    }

    const blocked = await login();

    expect(blocked.status).toBe(429);
    expect(blocked.body.message).toBe(
      "Too many failed attempts. Try again later.",
    );
    expect((await cardLogin()).status).toBe(429);
  });
});
