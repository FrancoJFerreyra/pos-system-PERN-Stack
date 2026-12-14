import { buildIncludeQuery } from "@/common/http/api-queries.js";
import { toSkipTake } from "@/common/http/pagination.js";
import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";
import { CASH_MOVEMENT_ACTOR_RELATIONS } from "./cash-movement.schemas.js";
import {
  CreateCashMovementData,
  GetAllCashMovementQuery,
} from "./cash-movement.types.js";

export const cashMovementRepository = {
  async findMany(cashSessionId: number, query: GetAllCashMovementQuery) {
    const where = { cashSessionId };
    const include = buildIncludeQuery(
      query.populate,
      CASH_MOVEMENT_ACTOR_RELATIONS,
    );
    const [items, total] = await prisma.$transaction([
      prisma.cashMovement.findMany({
        where,
        include,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...toSkipTake(query),
      }),
      prisma.cashMovement.count({ where }),
    ]);
    return { items, total };
  },

  async create(
    tx: Prisma.TransactionClient,
    cashSessionId: number,
    data: CreateCashMovementData,
    userId: number,
  ) {
    return tx.cashMovement.create({
      data: { ...data, cashSessionId, userId },
    });
  },

  /** What the session's movements add to the drawer; negative if more left it. */
  async sumNet(cashSessionId: number, tx: Prisma.TransactionClient) {
    const totals = await tx.cashMovement.groupBy({
      by: ["type"],
      where: { cashSessionId },
      _sum: { amount: true },
    });
    return totals.reduce((net, { type, _sum }) => {
      const amount = _sum.amount ?? 0;
      return type === "IN" ? net + amount : net - amount;
    }, 0);
  },
};
