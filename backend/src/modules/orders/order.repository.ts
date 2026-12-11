import { buildIncludeQuery } from "@/common/http/api-queries.js";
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

  return where;
}

export const orderRepository = {
  async findMany(query: GetAllOrderQuery) {
    const include = buildIncludeQuery(query.populate, ORDER_ACTOR_RELATIONS);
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
    const include = buildIncludeQuery(query.populate, ORDER_ACTOR_RELATIONS);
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
