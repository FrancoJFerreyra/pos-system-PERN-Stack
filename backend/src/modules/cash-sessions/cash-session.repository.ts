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

  async create(data: OpenCashSessionData) {
    return prisma.cashSession.create({ data });
  },
};
