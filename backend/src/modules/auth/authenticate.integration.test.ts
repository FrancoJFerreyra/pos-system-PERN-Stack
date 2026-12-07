import { SignJWT } from "jose";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const credentials = { username: "ana", password: "super-secret" };

async function loggedInUser() {
  const user = await prisma.user.create({
    data: {
      username: credentials.username,
      email: "ana@example.com",
      passwordHash: await hashPassword(credentials.password),
      name: "Ana",
      lastname: "Perez",
    },
  });
  const response = await request(app).post("/api/auth/login").send(credentials);
  const [row] = await prisma.refreshToken.findMany({
    orderBy: { id: "desc" },
    take: 1,
  });
  return {
    user,
    accessToken: response.body.data.accessToken as string,
    row: row!,
  };
}

const me = (authorization?: string) => {
  const call = request(app).get("/api/auth/me");
  return authorization ? call.set("Authorization", authorization) : call;
};

const sign = (
  claims: { sub: string; sid: string },
  { secret = process.env.JWT_SECRET!, expiresIn = 900 } = {},
) =>
  new SignJWT({ sid: claims.sid })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(claims.sub)
    .setExpirationTime(Math.floor(Date.now() / 1000) + expiresIn)
    .sign(new TextEncoder().encode(secret));

describe("GET /api/auth/me", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("returns the current user, as stored now", async () => {
    const { user, accessToken } = await loggedInUser();
    await prisma.user.update({
      where: { id: user.id },
      data: { role: "MANAGER" },
    });

    const response = await me(`Bearer ${accessToken}`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      id: user.id,
      username: "ana",
      email: "ana@example.com",
      name: "Ana",
      lastname: "Perez",
      role: "MANAGER",
      permissions: expect.arrayContaining(["cash:manage"]),
    });
  });

  it.each([
    ["no header", undefined],
    ["another scheme", "Basic YW5hOnNlY3JldA=="],
    ["garbage", "Bearer not-a-token"],
  ])("answers 401 for %s", async (_case, header) => {
    const response = await me(header);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Authentication required.");
  });

  it("rejects an expired token or one signed with another secret", async () => {
    const { user, row } = await loggedInUser();
    const claims = { sub: String(user.id), sid: row.sessionId };

    const expired = await sign(claims, { expiresIn: -1 });
    const forged = await sign(claims, { secret: "x".repeat(40) });

    await expect(me(`Bearer ${expired}`)).resolves.toMatchObject({
      status: 401,
    });
    await expect(me(`Bearer ${forged}`)).resolves.toMatchObject({
      status: 401,
    });
  });

  it.each([
    ["the session is revoked", { revokedAt: new Date() }],
    ["the session is over", { expiresAt: new Date(Date.now() - 1000) }],
  ])("answers 401 once %s", async (_case, change) => {
    const { accessToken, row } = await loggedInUser();
    await prisma.refreshToken.update({ where: { id: row.id }, data: change });

    await expect(me(`Bearer ${accessToken}`)).resolves.toMatchObject({
      status: 401,
    });
  });

  it("keeps working after a rotation within the same session", async () => {
    const { accessToken, row } = await loggedInUser();
    await prisma.refreshToken.update({
      where: { id: row.id },
      data: { revokedAt: new Date() },
    });
    await prisma.refreshToken.create({
      data: {
        tokenHash: "rotated",
        sessionId: row.sessionId,
        expiresAt: row.expiresAt,
        userId: row.userId,
      },
    });

    await expect(me(`Bearer ${accessToken}`)).resolves.toMatchObject({
      status: 200,
    });
  });

  it.each([{ blocked: true }, { deletedAt: new Date() }])(
    "answers 401 once the user is disabled (%o)",
    async (change) => {
      const { user, accessToken } = await loggedInUser();
      await prisma.user.update({ where: { id: user.id }, data: change });

      await expect(me(`Bearer ${accessToken}`)).resolves.toMatchObject({
        status: 401,
      });
    },
  );
});
