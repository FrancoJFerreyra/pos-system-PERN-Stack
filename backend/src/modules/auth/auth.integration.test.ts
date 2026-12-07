import { jwtVerify } from "jose";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { hashRefreshToken } from "@/lib/refresh-token.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const credentials = { username: "ana", password: "super-secret" };

const createUser = async (overrides: object = {}) =>
  prisma.user.create({
    data: {
      username: credentials.username,
      email: "ana@example.com",
      passwordHash: await hashPassword(credentials.password),
      name: "Ana",
      lastname: "Perez",
      ...overrides,
    },
  });

const login = (body: object = credentials) =>
  request(app).post("/api/auth/login").send(body);

const cookieOf = (response: request.Response) =>
  String(response.headers["set-cookie"]?.[0] ?? "");

describe("POST /api/auth/login", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("returns the user without secrets and a signed access token", async () => {
    const user = await createUser();

    const response = await login({ ...credentials, username: " ANA " });

    expect(response.status).toBe(200);
    expect(response.body.data.user).toEqual({
      id: user.id,
      username: "ana",
      email: "ana@example.com",
      name: "Ana",
      lastname: "Perez",
      role: "CASHIER",
      permissions: [
        "products:view",
        "categories:view",
        "orders:view",
        "orders:manage",
      ],
    });
    const { payload } = await jwtVerify(
      response.body.data.accessToken,
      new TextEncoder().encode(process.env.JWT_SECRET),
    );
    const [session] = await prisma.refreshToken.findMany();
    expect(payload).toMatchObject({
      sub: String(user.id),
      sid: session!.sessionId,
    });
    expect(payload.exp! - payload.iat!).toBe(15 * 60);
  });

  it("sends the refresh token only as a protected cookie and stores its hash", async () => {
    await createUser();

    const response = await login();

    const cookie = cookieOf(response);
    expect(cookie).toMatch(/^refresh_token=[A-Za-z0-9_-]{43};/);
    expect(cookie).toContain("Path=/api/auth");
    expect(cookie).toContain("HttpOnly");
    expect(cookie).toContain("Secure");
    expect(cookie).toContain("SameSite=Strict");
    const token = cookie.slice("refresh_token=".length, cookie.indexOf(";"));
    expect(JSON.stringify(response.body)).not.toContain(token);

    const [session] = await prisma.refreshToken.findMany();
    expect(session!.tokenHash).toBe(hashRefreshToken(token));
    const lifetime =
      session!.expiresAt.getTime() - session!.createdAt.getTime();
    expect(Math.round(lifetime / 60_000)).toBe(8 * 60);
  });

  it("starts an independent session on every login", async () => {
    await createUser();

    await login();
    await login();

    const sessions = await prisma.refreshToken.findMany();
    expect(new Set(sessions.map((s) => s.sessionId)).size).toBe(2);
  });

  it.each([
    ["a wrong password", {}, { ...credentials, password: "nope-nope" }],
    ["an unknown user", {}, { ...credentials, username: "ghost" }],
    ["a blocked user", { blocked: true }, credentials],
    ["a deleted user", { deletedAt: new Date() }, credentials],
  ])("answers the same 401 for %s", async (_case, overrides, body) => {
    await createUser(overrides);

    const response = await login(body);

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid credentials.");
    expect(response.body.data).toBeUndefined();
    expect(cookieOf(response)).toBe("");
    await expect(prisma.refreshToken.count()).resolves.toBe(0);
  });

  it("answers 400 for a body without credentials", async () => {
    const response = await login({});

    expect(response.status).toBe(400);
  });
});
