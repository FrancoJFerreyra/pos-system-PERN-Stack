import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { UnauthorizedError } from "@/lib/errors.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser } from "../../../tests/users.js";
import { authService } from "./auth.service.js";

/** The request authenticated just before the admin acted. */
describe("own password change of a user just blocked or deleted", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it.each([{ blocked: true }, { deletedAt: new Date() }])(
    "writes nothing and requires authentication (%o)",
    async (inactive) => {
      const user = await createUser("ana", inactive);

      await expect(
        authService.changePassword(
          { user, sessionId: crypto.randomUUID() },
          { currentPassword: "super-secret", newPassword: "brand-new-pass" },
        ),
      ).rejects.toBeInstanceOf(UnauthorizedError);

      await expect(
        prisma.user.findUniqueOrThrow({ where: { id: user.id } }),
      ).resolves.toMatchObject({ passwordHash: user.passwordHash });
    },
  );
});
