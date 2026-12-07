import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { User } from "@/generated/prisma/client.js";
import { ConflictError } from "@/lib/errors.js";
import { hashCardRef } from "@/lib/card-ref.js";
import { verifyPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";
import { userService } from "./user.service.js";

let boss: User;
let ana: User;
let admin: string;
let anaSession: string;

const put = (id: number, body: object, authorization = admin) =>
  request(app)
    .put(`/api/users/${id}`)
    .set("Authorization", authorization)
    .send(body);
const putPassword = (id: number, body: object) =>
  request(app)
    .put(`/api/users/${id}/password`)
    .set("Authorization", admin)
    .send(body);
const remove = (id: number) =>
  request(app).delete(`/api/users/${id}`).set("Authorization", admin);
const me = (authorization: string) =>
  request(app).get("/api/auth/me").set("Authorization", authorization);
const reload = ({ id }: User) =>
  prisma.user.findUniqueOrThrow({ where: { id } });

describe("changing users", () => {
  beforeEach(async () => {
    await resetDatabase();
    boss = await createUser("boss", { role: "ADMIN" });
    ana = await createUser("ana", { cardRefHash: hashCardRef("1234567890") });
    admin = await logIn("boss");
    anaSession = await logIn("ana");
  });
  afterAll(() => prisma.$disconnect());

  describe("PUT /api/users/:id", () => {
    it("changes the details and keeps the session", async () => {
      const response = await put(ana.id, {
        username: " Anna ",
        email: "Anna@Example.com",
        name: "Anna",
        lastname: "Lopez",
      });

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({
        username: "anna",
        email: "anna@example.com",
        name: "Anna",
        lastname: "Lopez",
        role: "CASHIER",
        hasCard: true,
      });
      expect(response.body.data).not.toHaveProperty("passwordHash");
      expect((await me(anaSession)).status).toBe(200);
    });

    it.each([{ role: "MANAGER" }, { blocked: true }])(
      "ends the user's sessions on %o",
      async (change) => {
        const response = await put(ana.id, change);

        expect(response.status).toBe(201);
        await expect(reload(ana)).resolves.toMatchObject(change);
        expect((await me(anaSession)).status).toBe(401);
        expect((await me(admin)).status).toBe(200);
      },
    );

    it("keeps the session when role and block stay as they were", async () => {
      await put(ana.id, { role: "CASHIER", blocked: false });

      expect((await me(anaSession)).status).toBe(200);
    });

    it("unblocks a user", async () => {
      await put(ana.id, { blocked: true });

      await put(ana.id, { blocked: false });

      await logIn("ana");
    });

    it("replaces and removes the card", async () => {
      await put(ana.id, { cardRef: "5555555555" });
      expect((await reload(ana)).cardRefHash).toBe(hashCardRef("5555555555"));

      const response = await put(ana.id, { cardRef: null });

      expect(response.body.data.hasCard).toBe(false);
      expect((await reload(ana)).cardRefHash).toBeNull();
    });

    it("clears the card of a new admin", async () => {
      const response = await put(ana.id, { role: "ADMIN" });

      expect(response.body.data).toMatchObject({
        role: "ADMIN",
        hasCard: false,
      });
      expect((await reload(ana)).cardRefHash).toBeNull();
    });

    it("refuses a card for an admin", async () => {
      const response = await put(boss.id, { cardRef: "5555555555" });

      expect(response.status).toBe(400);
      expect((await reload(boss)).cardRefHash).toBeNull();
    });

    it("ignores unknown fields, the password included", async () => {
      const response = await put(ana.id, {
        password: "another-secret",
        nickname: "A",
      });

      expect(response.status).toBe(201);
      expect((await reload(ana)).passwordHash).toBe(ana.passwordHash);
      expect((await me(anaSession)).status).toBe(200);
    });

    it.each([{ cardRef: "5555555555" }, { cardRef: null }])(
      "ends the sessions when the card goes (%o)",
      async (change) => {
        await put(ana.id, change);

        expect((await me(anaSession)).status).toBe(401);
      },
    );

    it("keeps the session when the same card is sent again", async () => {
      await put(ana.id, { cardRef: "1234567890" });

      expect((await me(anaSession)).status).toBe(200);
    });

    it("keeps the session when a first card is assigned", async () => {
      const carl = await createUser("carl");
      const carlSession = await logIn("carl");

      await put(carl.id, { cardRef: "5555555555" });

      expect((await me(carlSession)).status).toBe(200);
    });

    it.each([{ username: "ab" }, { role: null }, { blocked: "yes" }])(
      "rejects %o without changing anything",
      async (body) => {
        const response = await put(ana.id, body);

        expect(response.status).toBe(400);
        await expect(reload(ana)).resolves.toEqual(ana);
      },
    );

    it("refuses a taken username and keeps the session", async () => {
      const response = await put(ana.id, { username: "boss", blocked: true });

      expect(response.status).toBe(409);
      await expect(reload(ana)).resolves.toEqual(ana);
      expect((await me(anaSession)).status).toBe(200);
    });

    it.each([{ role: "CASHIER" }, { blocked: true }])(
      "stops an admin from applying %o to themselves",
      async (change) => {
        const before = await reload(boss);

        const response = await put(boss.id, change);

        expect(response.status).toBe(403);
        await expect(reload(boss)).resolves.toEqual(before);
        expect((await me(admin)).status).toBe(200);
      },
    );

    it("lets an admin edit their own name", async () => {
      const response = await put(boss.id, { name: "Big", role: "ADMIN" });

      expect(response.status).toBe(201);
      expect((await me(admin)).status).toBe(200);
    });
  });

  describe("PUT /api/users/:id/password", () => {
    it("resets the password and ends the sessions", async () => {
      const response = await putPassword(ana.id, {
        password: "brand-new-pass",
      });

      expect(response.status).toBe(201);
      expect(response.body).toEqual({ data: null });
      await expect(
        verifyPassword("brand-new-pass", (await reload(ana)).passwordHash),
      ).resolves.toBe(true);
      expect((await me(anaSession)).status).toBe(401);
    });

    it("rejects a short password", async () => {
      const response = await putPassword(ana.id, { password: "short" });

      expect(response.status).toBe(400);
      expect((await reload(ana)).passwordHash).toBe(ana.passwordHash);
    });

    it("sends admins to /me/password for their own", async () => {
      const response = await putPassword(boss.id, {
        password: "brand-new-pass",
      });

      expect(response.status).toBe(403);
      expect((await reload(boss)).passwordHash).toBe(boss.passwordHash);
    });
  });

  describe("DELETE /api/users/:id", () => {
    it("soft deletes, frees the card and ends the sessions", async () => {
      const response = await remove(ana.id);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({ id: ana.id, hasCard: false });
      await expect(reload(ana)).resolves.toMatchObject({
        deletedAt: expect.any(Date),
        cardRefHash: null,
        username: "ana",
      });
      expect((await me(anaSession)).status).toBe(401);
    });

    it("stops an admin from deleting themselves", async () => {
      const response = await remove(boss.id);

      expect(response.status).toBe(403);
      expect((await reload(boss)).deletedAt).toBeNull();
    });

    it("answers 404 for a user already deleted", async () => {
      await remove(ana.id);

      expect((await remove(ana.id)).status).toBe(404);
      expect((await put(ana.id, { name: "Ghost" })).status).toBe(404);
      expect(
        (await putPassword(ana.id, { password: "brand-new-pass" })).status,
      ).toBe(404);
    });
  });

  it("is forbidden to non admins", async () => {
    const response = await put(boss.id, { blocked: true }, anaSession);

    expect(response.status).toBe(403);
    expect((await reload(boss)).blocked).toBe(false);
  });

  // Each admin passes the "not yourself" rule; only the lock stops both.
  it.each([
    [
      "demoting",
      (id: number, by: number) =>
        userService.update(id, { role: "CASHIER" }, by),
    ],
    [
      "blocking",
      (id: number, by: number) => userService.update(id, { blocked: true }, by),
    ],
    ["deleting", (id: number, by: number) => userService.delete(id, by)],
  ])("keeps one admin when two are %s each other", async (_name, act) => {
    const second = await createUser("second", { role: "ADMIN" });

    for (let attempt = 0; attempt < 5; attempt++) {
      await prisma.user.updateMany({
        where: { id: { in: [boss.id, second.id] } },
        data: { role: "ADMIN", blocked: false, deletedAt: null },
      });

      const results = await Promise.allSettled([
        act(second.id, boss.id),
        act(boss.id, second.id),
      ]);

      const failures = results.filter((result) => result.status === "rejected");
      expect(failures).toHaveLength(1);
      expect(failures[0]!.reason).toBeInstanceOf(ConflictError);
      await expect(
        prisma.user.count({
          where: { role: "ADMIN", blocked: false, deletedAt: null },
        }),
      ).resolves.toBe(1);
    }
  });

  it("leaves no session behind a login that overlaps a block", async () => {
    for (let attempt = 0; attempt < 5; attempt++) {
      await put(ana.id, { blocked: false });

      await Promise.all([
        request(app)
          .post("/api/auth/login/card")
          .send({ cardRef: "1234567890" }),
        put(ana.id, { blocked: true }),
      ]);

      await expect(
        prisma.refreshToken.count({
          where: { userId: ana.id, revokedAt: null },
        }),
      ).resolves.toBe(0);
    }
  });

  it("revokes cleanly while a token is being rotated", async () => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const user = await createUser(`racer${attempt}`, {
        cardRefHash: hashCardRef(`900000000${attempt}`),
      });
      const login = await request(app)
        .post("/api/auth/login")
        .send({ username: user.username, password: "super-secret" });

      const [, deleted] = await Promise.all([
        request(app)
          .post("/api/auth/refresh")
          .set("Cookie", login.headers["set-cookie"]!),
        remove(user.id),
      ]);

      expect(deleted.status).toBe(200);
      await expect(
        prisma.refreshToken.count({
          where: { userId: user.id, revokedAt: null },
        }),
      ).resolves.toBe(0);
    }
  });

  // Without one queue for user changes, these three can lock each other. The
  // demoted admin has the lowest id, the first row everyone waits for.
  it("does not deadlock under simultaneous changes to admins", async () => {
    const second = await createUser("second", { role: "ADMIN" });
    await createUser("third", { role: "ADMIN" });
    const pause = (ms: number) =>
      new Promise((resolve) => setTimeout(resolve, ms));

    for (let attempt = 0; attempt < 150; attempt++) {
      await prisma.user.update({
        where: { id: boss.id },
        data: { role: "ADMIN" },
      });

      await Promise.all([
        userService.update(boss.id, { role: "MANAGER" }, second.id),
        userService.update(ana.id, { name: `Ana ${attempt}` }, second.id),
        pause(attempt % 8).then(() =>
          userService.update(boss.id, { name: `Boss ${attempt}` }, second.id),
        ),
      ]);
    }
  }, 60_000);
});
