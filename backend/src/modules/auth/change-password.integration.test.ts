import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const OLD = "old-password";
const NEW = "new-password";

const createUser = async (username: string) =>
  prisma.user.create({
    data: {
      username,
      email: `${username}@example.com`,
      passwordHash: await hashPassword(OLD),
      name: "Ana",
      lastname: "Perez",
    },
  });

const login = (username = "ana", password = OLD) =>
  request(app).post("/api/auth/login").send({ username, password });

async function session(username = "ana") {
  const response = await login(username);
  return {
    accessToken: response.body.data.accessToken as string,
    cookie: String(response.headers["set-cookie"]?.[0]).split(";")[0]!,
  };
}

const changePassword = (accessToken: string, body: object) =>
  request(app)
    .put("/api/auth/me/password")
    .set("Authorization", `Bearer ${accessToken}`)
    .send(body);

const me = (accessToken: string) =>
  request(app)
    .get("/api/auth/me")
    .set("Authorization", `Bearer ${accessToken}`);

const refresh = (cookie: string) =>
  request(app).post("/api/auth/refresh").set("Cookie", cookie);

describe("PUT /api/auth/me/password", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("changes the password and keeps only the session that asked", async () => {
    await createUser("ana");
    await createUser("bob");
    const current = await session();
    const elsewhere = await session();
    const stranger = await session("bob");

    const response = await changePassword(current.accessToken, {
      currentPassword: OLD,
      newPassword: NEW,
    });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ data: null });
    await expect(me(elsewhere.accessToken)).resolves.toMatchObject({
      status: 401,
    });
    await expect(refresh(elsewhere.cookie)).resolves.toMatchObject({
      status: 401,
    });
    await expect(me(current.accessToken)).resolves.toMatchObject({
      status: 200,
    });
    await expect(refresh(current.cookie)).resolves.toMatchObject({
      status: 200,
    });
    await expect(me(stranger.accessToken)).resolves.toMatchObject({
      status: 200,
    });
    await expect(login("ana", OLD)).resolves.toMatchObject({ status: 401 });
    await expect(login("ana", NEW)).resolves.toMatchObject({ status: 200 });
  });

  // 400, not 401: the session is fine, so a client must not try to refresh it.
  it.each([
    ["a wrong current password", { currentPassword: "nope", newPassword: NEW }],
    ["a short new password", { currentPassword: OLD, newPassword: "short" }],
    ["a missing current password", { newPassword: NEW }],
  ])("answers 400 and changes nothing for %s", async (_case, body) => {
    await createUser("ana");
    const current = await session();
    const elsewhere = await session();

    const response = await changePassword(current.accessToken, body);

    expect(response.status).toBe(400);
    await expect(me(elsewhere.accessToken)).resolves.toMatchObject({
      status: 200,
    });
    await expect(login()).resolves.toMatchObject({ status: 200 });
  });

  it("lets only one of two simultaneous changes use the old password", async () => {
    await createUser("ana");
    const [first, second] = [await session(), await session()];

    const responses = await Promise.all(
      [
        [first, "first-password"],
        [second, "second-password"],
      ].map(([from, newPassword]) =>
        changePassword((from as typeof first).accessToken, {
          currentPassword: OLD,
          newPassword,
        }),
      ),
    );

    expect(responses.filter((r) => r.status === 201)).toHaveLength(1);
  });

  it("requires a session", async () => {
    const response = await request(app)
      .put("/api/auth/me/password")
      .send({ currentPassword: OLD, newPassword: NEW });

    expect(response.status).toBe(401);
  });
});
