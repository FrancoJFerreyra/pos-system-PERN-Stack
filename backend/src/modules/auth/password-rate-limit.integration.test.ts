import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { MAX_FAILED_LOGINS } from "@/common/validations/limits.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const credentials = { username: "ana", password: "old-password" };

// The counter lives in memory for the whole file, so this file has one test.
describe("password change rate limit", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("counts wrong current passwords toward the failed-attempt limit", async () => {
    await prisma.user.create({
      data: {
        username: credentials.username,
        email: "ana@example.com",
        passwordHash: await hashPassword(credentials.password),
        name: "Ana",
        lastname: "Perez",
      },
    });
    const login = await request(app).post("/api/auth/login").send(credentials);
    const change = (currentPassword: string) =>
      request(app)
        .put("/api/auth/me/password")
        .set("Authorization", `Bearer ${login.body.data.accessToken}`)
        .send({ currentPassword, newPassword: "new-password" });
    for (let attempt = 0; attempt < MAX_FAILED_LOGINS; attempt++) {
      expect((await change("wrong-password")).status).toBe(400);
    }

    const blocked = await change(credentials.password);

    expect(blocked.status).toBe(429);
  });
});
