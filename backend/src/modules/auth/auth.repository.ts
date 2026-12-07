import { Prisma } from "@/generated/prisma/client.js";
import { prisma, runInTransaction } from "@/lib/prisma.js";

export const authRepository = {
  /** A session lives while one of its tokens is neither revoked nor expired. */
  findLiveToken(sessionId: string, userId: number) {
    return prisma.refreshToken.findFirst({
      where: {
        sessionId,
        userId,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
    });
  },

  createRefreshToken(
    data: Prisma.RefreshTokenUncheckedCreateInput,
    db: Prisma.TransactionClient = prisma,
  ) {
    return db.refreshToken.create({ data });
  },

  findByHash(tokenHash: string) {
    return prisma.refreshToken.findUnique({ where: { tokenHash } });
  },

  /**
   * Revokes the token only if nobody has yet. Checking and writing in one
   * statement means that of two simultaneous callers only one gets `true`.
   */
  async claim(tx: Prisma.TransactionClient, id: number) {
    const { count } = await tx.refreshToken.updateMany({
      where: { id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return count === 1;
  },

  /**
   * Locking first waits for any rotation in flight. The update then runs as a
   * new statement, so it also sees the token that rotation has just added.
   */
  revokeSession(sessionId: string) {
    return runInTransaction(async (tx) => {
      await tx.$queryRaw`
        SELECT id FROM refresh_tokens
        WHERE "sessionId" = ${sessionId}::uuid FOR UPDATE`;
      await tx.refreshToken.updateMany({
        where: { sessionId, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    });
  },

  /** Same lock-then-update as `revokeSession`, for a user's sessions. */
  async revokeUserSessions(
    tx: Prisma.TransactionClient,
    userId: number,
    keptSessionId?: string,
  ) {
    await tx.$queryRaw`
      SELECT id FROM refresh_tokens
      WHERE "userId" = ${userId}
        AND "sessionId" IS DISTINCT FROM ${keptSessionId ?? null}::uuid
      FOR UPDATE`;
    await tx.refreshToken.updateMany({
      where: {
        userId,
        sessionId: keptSessionId ? { not: keptSessionId } : undefined,
        revokedAt: null,
      },
      data: { revokedAt: new Date() },
    });
  },
};
