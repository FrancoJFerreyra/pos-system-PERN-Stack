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
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser } from "../../../tests/users.js";
import { permissionRepository } from "../permissions/permission.repository.js";

const credentials = { username: "ana", password: "super-secret" };

const login = () => request(app).post("/api/auth/login").send(credentials);
const refresh = (cookie: string) =>
  request(app).post("/api/auth/refresh").set("Cookie", cookie);

/** Stands for a database hiccup while the permissions are being read. */
const failNextPermissionRead = () =>
  vi
    .spyOn(permissionRepository, "findAll")
    .mockRejectedValueOnce(new Error("connection lost"));

describe("a failed permission read", () => {
  beforeEach(async () => {
    await resetDatabase();
    await createUser("ana");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => vi.restoreAllMocks());
  afterAll(() => prisma.$disconnect());

  it("leaves the refresh token usable for a retry", async () => {
    const [cookie] = (await login()).headers["set-cookie"] as unknown as [
      string,
    ];
    failNextPermissionRead();

    expect((await refresh(cookie)).status).toBe(500);

    expect((await refresh(cookie)).status).toBe(200);
  });

  it("opens no session on login", async () => {
    failNextPermissionRead();

    expect((await login()).status).toBe(500);

    await expect(prisma.refreshToken.count()).resolves.toBe(0);
  });
});
