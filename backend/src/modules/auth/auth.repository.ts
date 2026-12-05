import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";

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

  createRefreshToken(data: Prisma.RefreshTokenUncheckedCreateInput) {
    return prisma.refreshToken.create({ data });
  },
};
