import { z } from "zod";
import { hashPassword } from "@/lib/password.js";
import { userRepository } from "./user.repository.js";
import { initialAdminSchema } from "./user.schemas.js";

export class InvalidAdminConfigError extends Error {
  constructor(details: string) {
    super(`There is no active admin and one cannot be created:\n${details}`);
    this.name = this.constructor.name;
  }
}

export const userService = {
  /** Without an admin nobody could create users, so the app bootstraps one. */
  async ensureInitialAdmin(env: Record<string, string | undefined>) {
    if ((await userRepository.countActiveAdmins()) > 0) return;

    const config = initialAdminSchema.safeParse(env);
    if (!config.success) {
      throw new InvalidAdminConfigError(z.prettifyError(config.error));
    }

    await userRepository.create({
      username: config.data.ADMIN_USERNAME,
      email: config.data.ADMIN_EMAIL,
      passwordHash: await hashPassword(config.data.ADMIN_PASSWORD),
      name: "System",
      lastname: "Administrator",
      role: "ADMIN",
    });
  },
};
