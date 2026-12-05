import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const credentials = { username: "ana", password: "super-secret" };

const cookieOf = (response: request.Response) =>
  String(response.headers["set-cookie"]?.[0] ?? "").split(";")[0]!;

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
  return {
    cookie: cookieOf(response),
    accessToken: response.body.data.accessToken as string,
  };
}

const post = (path: "logout" | "refresh", cookie?: string) => {
  const call = request(app).post(`/api/auth/${path}`);
  return cookie ? call.set("Cookie", cookie) : call;
};

const me = (accessToken: string) =>
  request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${accessToken}`);

const liveTokens = () =>
  prisma.refreshToken.count({ where: { revokedAt: null } });

describe("POST /api/auth/logout", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("ends the session at once and leaves the others alone", async () => {
    const session = await login();
    const other = await login();

    const response = await post("logout", session.cookie);

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ data: null });
    await expect(me(session.accessToken)).resolves.toMatchObject({
      status: 401,
    });
    await expect(post("refresh", session.cookie)).resolves.toMatchObject({
      status: 401,
    });
    await expect(me(other.accessToken)).resolves.toMatchObject({ status: 200 });
    await expect(liveTokens()).resolves.toBe(1);
  });

  it("tells the browser to drop the cookie", async () => {
    const { cookie } = await login();

    const response = await post("logout", cookie);

    const header = String(response.headers["set-cookie"]);
    expect(header).toMatch(/^refresh_token=;/);
    expect(header).toContain("Expires=Thu, 01 Jan 1970");
    // A browser only replaces a cookie whose path matches.
    expect(header).toContain("Path=/api/auth");
    expect(header).toContain("HttpOnly");
    expect(header).toContain("SameSite=Strict");
  });

  it("ends the whole session even from an already rotated cookie", async () => {
    const { cookie } = await login();
    const rotated = await post("refresh", cookie);

    await post("logout", cookie);

    await expect(post("refresh", cookieOf(rotated))).resolves.toMatchObject({
      status: 401,
    });
    await expect(liveTokens()).resolves.toBe(0);
  });

  it.each([undefined, "refresh_token=unknown"])(
    "succeeds with nothing to close (%s)",
    async (cookie) => {
      await login();

      const response = await post("logout", cookie);

      expect(response.status).toBe(200);
      await expect(liveTokens()).resolves.toBe(1);
    },
  );
});
