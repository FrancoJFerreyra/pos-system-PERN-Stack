import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";

const cashierDefaults = [
  "products:view",
  "categories:view",
  "orders:view",
  "orders:manage",
];
const managerDefaults = [
  "products:view",
  "products:manage",
  "categories:view",
  "categories:manage",
  "orders:view",
  "orders:manage",
  "cash:view",
  "cash:manage",
  "refunds:manage",
  "reports:view",
];

let admin: string;

const getAll = (authorization = admin) =>
  request(app).get("/api/permissions").set("Authorization", authorization);
const put = (role: string, body: object, authorization = admin) =>
  request(app)
    .put(`/api/permissions/${role}`)
    .set("Authorization", authorization)
    .send(body);

describe("/api/permissions", () => {
  beforeEach(async () => {
    await resetDatabase();
    await createUser("boss", { role: "ADMIN" });
    admin = await logIn("boss");
  });
  afterAll(() => prisma.$disconnect());

  it("returns the defaults, with everything for the admin", async () => {
    const response = await getAll();

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual({
      CASHIER: cashierDefaults,
      MANAGER: managerDefaults,
      ADMIN: managerDefaults,
    });
  });

  it("replaces one role's permissions, adding the implied views", async () => {
    const response = await put("CASHIER", {
      permissions: ["cash:manage", "products:view", "cash:manage"],
    });

    const expected = ["products:view", "cash:view", "cash:manage"];
    expect(response.status).toBe(201);
    expect(response.body.data).toEqual(expected);
    expect((await getAll()).body.data).toMatchObject({
      CASHIER: expected,
      MANAGER: managerDefaults,
    });
  });

  it("can leave a role without permissions", async () => {
    await put("MANAGER", { permissions: ["orders:view"] });

    await put("MANAGER", { permissions: [] });

    expect((await getAll()).body.data.MANAGER).toEqual([]);
  });

  it.each([
    {},
    { permissions: "orders:view" },
    { permissions: ["users:view"] },
    { permissions: ["orders:delete"] },
  ])("rejects %o", async (body) => {
    const response = await put("CASHIER", body);

    expect(response.status).toBe(400);
    expect((await getAll()).body.data.CASHIER).toEqual(cashierDefaults);
  });

  it("ignores unknown fields", async () => {
    const response = await put("CASHIER", { permissions: [], role: "ADMIN" });

    expect(response.status).toBe(201);
    expect((await getAll()).body.data).toMatchObject({
      CASHIER: [],
      ADMIN: managerDefaults,
    });
  });

  it("does not let the admin permissions change", async () => {
    const response = await put("ADMIN", { permissions: [] });

    expect(response.status).toBe(403);
    expect((await getAll()).body.data.ADMIN).toEqual(managerDefaults);
  });

  it("answers 404 for an unknown role", async () => {
    expect((await put("OWNER", { permissions: [] })).status).toBe(404);
  });

  it("tells each user their permissions on login, refresh and /me", async () => {
    await createUser("cashier");
    await put("CASHIER", { permissions: ["cash:manage"] });
    const expected = ["cash:view", "cash:manage"];

    const login = await request(app)
      .post("/api/auth/login")
      .send({ username: "cashier", password: "super-secret" });
    const refresh = await request(app)
      .post("/api/auth/refresh")
      .set("Cookie", login.headers["set-cookie"]!);
    const me = await request(app)
      .get("/api/auth/me")
      .set("Authorization", `Bearer ${refresh.body.data.accessToken}`);

    expect(login.body.data.user.permissions).toEqual(expected);
    expect(refresh.body.data.user.permissions).toEqual(expected);
    expect(me.body.data.permissions).toEqual(expected);
  });

  it("is admin only", async () => {
    await createUser("manager", { role: "MANAGER" });
    const manager = await logIn("manager");

    expect((await getAll(manager)).status).toBe(403);
    expect((await put("CASHIER", { permissions: [] }, manager)).status).toBe(
      403,
    );
    expect((await getAll()).body.data.CASHIER).toEqual(cashierDefaults);
    expect((await request(app).get("/api/permissions")).status).toBe(401);
  });
});
