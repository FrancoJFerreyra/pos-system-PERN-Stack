import { z } from "zod";
import { Prisma, User } from "@/generated/prisma/client.js";
import { hashCardRef } from "@/lib/card-ref.js";
import { UniqueConstraintError } from "@/lib/errors.js";
import { hashPassword } from "@/lib/password.js";
import { mapPrismaError } from "@/lib/prisma-errors.js";
import { userRepository } from "./user.repository.js";
import { initialAdminSchema } from "./user.schemas.js";

export class InvalidAdminConfigError extends Error {
  constructor(details: string) {
    super(`There is no active admin and one cannot be created:\n${details}`);
    this.name = this.constructor.name;
  }
}

export const userService = {
  /** Holds the user still until `tx` ends; `false` if it already changed. */
  lockUnchanged(tx: Prisma.TransactionClient, user: User) {
    return userRepository.lockUnchanged(tx, user);
  },

  /** `false` when the password changed since `currentHash` was read. */
  async replacePassword(
    tx: Prisma.TransactionClient,
    id: number,
    currentHash: string,
    newPassword: string,
  ) {
    return userRepository.replacePasswordHash(
      tx,
      id,
      currentHash,
      await hashPassword(newPassword),
    );
  },

  findByCardRef(cardRef: string) {
    return userRepository.findByCardRefHash(hashCardRef(cardRef));
  },

  findById(id: number) {
    return userRepository.findById(id);
  },

  findByUsername(username: string) {
    return userRepository.findByUsername(username);
  },

  /** Without an admin nobody could create users, so the app bootstraps one. */
  async ensureInitialAdmin(env: Record<string, string | undefined>) {
    if ((await userRepository.countActiveAdmins()) > 0) return;

    const config = initialAdminSchema.safeParse(env);
    if (!config.success) {
      throw new InvalidAdminConfigError(z.prettifyError(config.error));
    }

    const admin = {
      username: config.data.ADMIN_USERNAME,
      email: config.data.ADMIN_EMAIL,
      passwordHash: await hashPassword(config.data.ADMIN_PASSWORD),
      name: "System",
      lastname: "Administrator",
      role: "ADMIN" as const,
    };

    try {
      await userRepository.create(admin);
    } catch (error) {
      if (!(mapPrismaError(error) instanceof UniqueConstraintError)) {
        throw error;
      }
      throw new InvalidAdminConfigError(
        "ADMIN_USERNAME or ADMIN_EMAIL already belongs to another user.",
      );
    }
  },
};
