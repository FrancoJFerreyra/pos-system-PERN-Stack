import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { hashRefreshToken } from "@/lib/refresh-token.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { authRepository } from "./auth.repository.js";

const credentials = { username: "ana", password: "super-secret" };

const cookieOf = (response: request.Response) =>
  String(response.headers["set-cookie"]?.[0] ?? "").split(";")[0]!;

const tokenOf = (cookie: string) => cookie.slice("refresh_token=".length);

async function login() {
  await prisma.user.upsert({
    where: { username: credentials.username },
    update: {},
    create: {
      username: credentials.username,
      email: "ana@example.com",
      passwordHash: await hashPassword(credentials.password),
      name: "Ana",
      lastname: "Perez",
    },
  });
  const response = await request(app).post("/api/auth/login").send(credentials);
  return cookieOf(response);
}

const refresh = (cookie?: string) => {
  const call = request(app).post("/api/auth/refresh");
  return cookie ? call.set("Cookie", cookie) : call;
};

const me = (accessToken: string) =>
  request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${accessToken}`);

const rowOf = (cookie: string) =>
  prisma.refreshToken.findUniqueOrThrow({
    where: { tokenHash: hashRefreshToken(tokenOf(cookie)) },
  });

const liveTokens = () =>
  prisma.refreshToken.count({ where: { revokedAt: null } });

describe("POST /api/auth/refresh", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("trades the cookie for a new one in the same session and deadline", async () => {
    const first = await login();

    const response = await refresh(`theme=dark; ${first}`);

    expect(response.status).toBe(200);
    expect(response.body.data.user.username).toBe("ana");
    await expect(me(response.body.data.accessToken)).resolves.toMatchObject({
      status: 200,
    });
    const second = cookieOf(response);
    expect(second).not.toBe(first);
    expect(String(response.headers["set-cookie"])).toContain("HttpOnly");

    const [before, after] = [await rowOf(first), await rowOf(second)];
    expect(before.revokedAt).not.toBeNull();
    expect(after).toMatchObject({
      revokedAt: null,
      sessionId: before.sessionId,
      expiresAt: before.expiresAt,
    });
  });

  it.each([undefined, "refresh_token=unknown", "other=value"])(
    "answers 401 for the cookie %s",
    async (cookie) => {
      await login();

      const response = await refresh(cookie);

      expect(response.status).toBe(401);
      await expect(liveTokens()).resolves.toBe(1);
    },
  );

  it("answers 401 once the session is over", async () => {
    const cookie = await login();
    await prisma.refreshToken.updateMany({
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    await expect(refresh(cookie)).resolves.toMatchObject({ status: 401 });
    await expect(prisma.refreshToken.count()).resolves.toBe(1);
  });

  it.each([{ blocked: true }, { deletedAt: new Date() }])(
    "answers 401 to a disabled user (%o)",
    async (change) => {
      const cookie = await login();
      await prisma.user.updateMany({ data: change });

      await expect(refresh(cookie)).resolves.toMatchObject({ status: 401 });
      await expect(prisma.refreshToken.count()).resolves.toBe(1);
    },
  );

  it("revokes the whole session, and only it, when a used token returns", async () => {
    const stolen = await login();
    const otherSession = await login();
    const rotated = await refresh(stolen);

    const reuse = await refresh(stolen);

    expect(reuse.status).toBe(401);
    await expect(refresh(cookieOf(rotated))).resolves.toMatchObject({
      status: 401,
    });
    await expect(me(rotated.body.data.accessToken)).resolves.toMatchObject({
      status: 401,
    });
    await expect(refresh(otherSession)).resolves.toMatchObject({
      status: 200,
    });
  });

  it("lets only one of two simultaneous uses win, then ends the session", async () => {
    const cookie = await login();

    const responses = await Promise.all([refresh(cookie), refresh(cookie)]);

    expect(responses.map((r) => r.status).sort()).toEqual([200, 401]);
    await expect(prisma.refreshToken.count()).resolves.toBe(2);
    await expect(liveTokens()).resolves.toBe(0);
  });

  it("revokes a token created by a rotation still in progress", async () => {
    const row = await rowOf(await login());
    let revocation: Promise<unknown> = Promise.resolve();

    await prisma.$transaction(async (tx) => {
      await tx.refreshToken.update({
        where: { id: row.id },
        data: { revokedAt: new Date() },
      });
      await tx.refreshToken.create({
        data: {
          tokenHash: "in-progress",
          sessionId: row.sessionId,
          expiresAt: row.expiresAt,
          userId: row.userId,
        },
      });
      revocation = authRepository.revokeSession(row.sessionId);
      // Give the revocation time to start while this is still uncommitted.
      await new Promise((resolve) => setTimeout(resolve, 300));
    });
    await revocation;

    await expect(liveTokens()).resolves.toBe(0);
  });
});
