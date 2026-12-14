import {
  buildDateRangeFilter,
  buildIncludeQuery,
} from "@/common/http/api-queries.js";
import { toSkipTake } from "@/common/http/pagination.js";
import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";
import { OrderWhereInput } from "@/generated/prisma/models.js";
import { ORDER_ACTOR_RELATIONS } from "./order.schemas.js";
import {
  GetAllOrderQuery,
  GetByIdOrderQuery,
  NewOrderData,
} from "./order.types.js";

function buildWhereQuery(query: GetAllOrderQuery): OrderWhereInput {
  const where: OrderWhereInput = {};

  if (query.status) {
    where.status = query.status;
  }

  const createdAt = buildDateRangeFilter(query);
  if (createdAt) {
    where.createdAt = createdAt;
  }

  // An order belongs to the session its payments were taken in.
  if (query.cashSessionId) {
    where.payments = { some: { cashSessionId: query.cashSessionId } };
  }

  return where;
}

/**
 * Payments come with the status of their session, so the service can decide
 * whether the caller may see them; the service removes it again.
 */
function buildOrderInclude(populate: string[]) {
  const include = buildIncludeQuery(populate, ORDER_ACTOR_RELATIONS);
  return populate.includes("payments")
    ? {
        ...include,
        payments: {
          orderBy: { id: "asc" },
          include: { cashSession: { select: { status: true } } },
        },
      }
    : include;
}

export const orderRepository = {
  async findMany(query: GetAllOrderQuery) {
    const include = buildOrderInclude(query.populate);
    const where = buildWhereQuery(query);
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        include,
        where,
        orderBy: [{ createdAt: "desc" }, { id: "desc" }],
        ...toSkipTake(query),
      }),
      prisma.order.count({ where }),
    ]);
    return { items, total };
  },

  async findById(id: number, query: GetByIdOrderQuery) {
    const include = buildOrderInclude(query.populate);
    return prisma.order.findUnique({ where: { id }, include });
  },

  /** Orders are only stored once fully paid, so they are born `PAID`. */
  async create(
    { lines, payments, ...totals }: NewOrderData,
    tx: Prisma.TransactionClient,
  ) {
    return tx.order.create({
      data: {
        ...totals,
        status: "PAID",
        lines: { create: lines },
        payments: { create: payments },
      },
      include: { lines: true, payments: { orderBy: { id: "asc" } } },
    });
  },
};
