import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { verifyPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";

const newUser = {
  username: " Bruno ",
  email: "Bruno@Example.com",
  password: "another-secret",
  name: "Bruno",
  lastname: "Diaz",
};

let admin: string;

const list = (authorization = admin) =>
  request(app).get("/api/users").set("Authorization", authorization);
const getOne = (id: number | string) =>
  request(app).get(`/api/users/${id}`).set("Authorization", admin);
const create = (body: object) =>
  request(app).post("/api/users").set("Authorization", admin).send(body);
const stored = (username: string) =>
  prisma.user.findUnique({ where: { username } });

describe("/api/users", () => {
  beforeEach(async () => {
    await resetDatabase();
    await createUser("boss", { role: "ADMIN" });
    admin = await logIn("boss");
  });
  afterAll(() => prisma.$disconnect());

  it("requires authentication", async () => {
    const response = await request(app).get("/api/users");

    expect(response.status).toBe(401);
  });

  it.each(["CASHIER", "MANAGER"] as const)(
    "is forbidden to a %s",
    async (role) => {
      await createUser("staff", { role });
      const staff = await logIn("staff");

      expect((await list(staff)).status).toBe(403);
      const response = await request(app)
        .post("/api/users")
        .set("Authorization", staff)
        .send(newUser);
      expect(response.status).toBe(403);
      await expect(stored("bruno")).resolves.toBeNull();
    },
  );

  it("creates a normalized cashier without returning any secret", async () => {
    const response = await create(newUser);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      id: expect.any(Number),
      username: "bruno",
      email: "bruno@example.com",
      name: "Bruno",
      lastname: "Diaz",
      role: "CASHIER",
      blocked: false,
      hasCard: false,
      createdAt: expect.any(String),
      updatedAt: expect.any(String),
    });
    const user = await stored("bruno");
    await expect(
      verifyPassword("another-secret", user!.passwordHash),
    ).resolves.toBe(true);
  });

  it("stores the card hashed so it can be used to log in", async () => {
    const response = await create({ ...newUser, cardRef: "1234567890" });

    expect(response.body.data.hasCard).toBe(true);
    expect((await stored("bruno"))!.cardRefHash).not.toBe("1234567890");
    const login = await request(app)
      .post("/api/auth/login/card")
      .send({ cardRef: "1234567890" });
    expect(login.status).toBe(200);
  });

  it("refuses a card for an admin", async () => {
    const response = await create({
      ...newUser,
      role: "ADMIN",
      cardRef: "1234567890",
    });

    expect(response.status).toBe(400);
    await expect(stored("bruno")).resolves.toBeNull();
  });

  it.each([
    { username: "ab" },
    { email: "nope" },
    { password: "short" },
    { name: " " },
    { lastname: undefined },
    { role: "OWNER" },
    { cardRef: "123" },
  ])("rejects invalid data (%o)", async (invalid) => {
    const response = await create({ ...newUser, ...invalid });

    expect(response.status).toBe(400);
    await expect(prisma.user.count()).resolves.toBe(1);
  });

  it.each([{ username: "BOSS" }, { email: "boss@example.com" }])(
    "refuses a taken value (%o)",
    async (taken) => {
      const response = await create({ ...newUser, ...taken });

      expect(response.status).toBe(409);
      await expect(prisma.user.count()).resolves.toBe(1);
    },
  );

  it("lists and gets users, leaving out the deleted ones", async () => {
    const gone = await createUser("gone", { deletedAt: new Date() });
    const ana = await createUser("ana", { blocked: true });

    const response = await list();

    expect(response.status).toBe(200);
    expect(
      response.body.data.map((user: { username: string }) => user.username),
    ).toEqual(["boss", "ana"]);
    expect(response.body.data[1]).not.toHaveProperty("passwordHash");
    expect((await getOne(ana.id)).body.data).toMatchObject({ blocked: true });
    expect((await getOne(gone.id)).status).toBe(404);
  });

  it.each(["999", "abc", "99999999999", "0x1", "1e0"])(
    "answers 404 for the id %s",
    async (id) => {
      expect((await getOne(id)).status).toBe(404);
    },
  );
});
