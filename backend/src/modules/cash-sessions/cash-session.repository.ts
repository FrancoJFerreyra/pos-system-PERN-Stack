import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";
import {
  GetAllCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

export const cashSessionRepository = {
  async findMany({ status }: GetAllCashSessionQuery) {
    return prisma.cashSession.findMany({
      where: { status },
      orderBy: { openedAt: "desc" },
    });
  },

  /**
   * Share-locks the open row until the transaction ends: sales run side by
   * side, while closing the session has to wait for them (and they for it).
   */
  async lockOpen(tx: Prisma.TransactionClient) {
    const [session] = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM cash_sessions WHERE status = 'OPEN' FOR SHARE`;
    return session ?? null;
  },

  async create(data: OpenCashSessionData) {
    return prisma.cashSession.create({ data });
  },
};
