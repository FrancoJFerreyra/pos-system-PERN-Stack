import request from "supertest";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { DEMO_ACCOUNTS } from "@/modules/demo/demo-accounts.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser } from "../../../tests/users.js";

const OLD = "super-secret";
const NEW = "new-password";
const DEMO_USERNAMES = DEMO_ACCOUNTS.map(({ username }) => username);

const login = (username: string, password = OLD) =>
  request(app).post("/api/auth/login").send({ username, password });

async function session(username: string) {
  const response = await login(username).expect(200);
  return {
    accessToken: response.body.data.accessToken as string,
    cookie: String(response.headers["set-cookie"]?.[0]).split(";")[0]!,
  };
}

const changePassword = (accessToken: string, currentPassword = OLD) =>
  request(app)
    .put("/api/auth/me/password")
    .set("Authorization", `Bearer ${accessToken}`)
    .send({ currentPassword, newPassword: NEW });

describe("PUT /api/auth/me/password on the public demo", () => {
  beforeEach(resetDatabase);
  afterEach(() => vi.unstubAllEnvs());
  afterAll(() => prisma.$disconnect());

  it.each(DEMO_USERNAMES)(
    "refuses %s and leaves the password and sessions alone",
    async (username) => {
      vi.stubEnv("DEMO_MODE", "true");
      await createUser(username);
      const current = await session(username);
      const elsewhere = await session(username);

      const response = await changePassword(current.accessToken);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        name: "DemoAccountError",
        message: "Demo accounts cannot change their password.",
      });
      await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${elsewhere.accessToken}`)
        .expect(200);
      await request(app)
        .post("/api/auth/refresh")
        .set("Cookie", elsewhere.cookie)
        .expect(200);
      await login(username, NEW).expect(401);
      await login(username, OLD).expect(200);
    },
  );

  it("still lets other accounts change their password", async () => {
    vi.stubEnv("DEMO_MODE", "true");
    await createUser("ana");
    const current = await session("ana");

    await changePassword(current.accessToken).expect(201);
    await login("ana", NEW).expect(200);
  });

  it.each(["false", ""])(
    "lets a demo username change its password when DEMO_MODE is '%s'",
    async (value) => {
      vi.stubEnv("DEMO_MODE", value);
      const username = DEMO_USERNAMES[0]!;
      await createUser(username);
      const current = await session(username);
      const elsewhere = await session(username);

      await changePassword(current.accessToken).expect(201);
      await request(app)
        .get("/api/auth/me")
        .set("Authorization", `Bearer ${elsewhere.accessToken}`)
        .expect(401);
      await login(username, NEW).expect(200);
    },
  );
});
