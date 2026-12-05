import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { verifyPassword } from "@/lib/password.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { InvalidAdminConfigError, userService } from "./user.service.js";

const env = {
  ADMIN_USERNAME: " Boss ",
  ADMIN_EMAIL: "Boss@Example.com",
  ADMIN_PASSWORD: "super-secret",
};

const admins = () => prisma.user.findMany({ where: { role: "ADMIN" } });

describe("userService.ensureInitialAdmin", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it("creates a normalized admin with a hashed password", async () => {
    await userService.ensureInitialAdmin(env);

    const [admin, ...others] = await admins();
    expect(others).toHaveLength(0);
    expect(admin).toMatchObject({
      username: "boss",
      email: "boss@example.com",
      blocked: false,
      deletedAt: null,
    });
    await expect(
      verifyPassword("super-secret", admin!.passwordHash),
    ).resolves.toBe(true);
  });

  it("does nothing, even without variables, when an active admin exists", async () => {
    await userService.ensureInitialAdmin(env);

    await userService.ensureInitialAdmin({});

    await expect(admins()).resolves.toHaveLength(1);
  });

  it.each([{ blocked: true }, { deletedAt: new Date() }])(
    "creates a new admin when the only one is inactive (%o)",
    async (inactive) => {
      await userService.ensureInitialAdmin(env);
      await prisma.user.updateMany({ data: inactive });

      await userService.ensureInitialAdmin({
        ...env,
        ADMIN_USERNAME: "second",
        ADMIN_EMAIL: "second@example.com",
      });

      await expect(admins()).resolves.toHaveLength(2);
    },
  );

  it("fails when the variables belong to an inactive user", async () => {
    await userService.ensureInitialAdmin(env);
    await prisma.user.updateMany({ data: { blocked: true } });

    await expect(userService.ensureInitialAdmin(env)).rejects.toThrow(
      InvalidAdminConfigError,
    );

    await expect(admins()).resolves.toHaveLength(1);
  });

  it.each([
    {},
    { ...env, ADMIN_PASSWORD: "short" },
    { ...env, ADMIN_EMAIL: "not-an-email" },
  ])("fails and creates nothing with invalid variables (%o)", async (bad) => {
    await expect(userService.ensureInitialAdmin(bad)).rejects.toThrow(
      InvalidAdminConfigError,
    );

    await expect(admins()).resolves.toHaveLength(0);
  });
});
