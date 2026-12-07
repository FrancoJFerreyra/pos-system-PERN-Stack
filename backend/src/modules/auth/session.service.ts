import { Prisma } from "@/generated/prisma/client.js";
import { authRepository } from "./auth.repository.js";

/**
 * What other modules may do with sessions. Kept apart from `authService`, which
 * depends on the users module.
 */
export const sessionService = {
  revokeUserSessions(tx: Prisma.TransactionClient, userId: number) {
    return authRepository.revokeUserSessions(tx, userId);
  },
};
