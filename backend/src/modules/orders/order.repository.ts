import { buildIncludeQuery } from "@/common/http/api-queries.js";
import { prisma } from "@/lib/prisma.js";
import { OrderWhereInput } from "@/generated/prisma/models.js";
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
    const include = buildIncludeQuery(query.populate);
    const where = buildWhereQuery(query);
    return prisma.order.findMany({
      include,
      where,
      orderBy: { createdAt: "desc" },
    });
  },

  async findById(id: number, query: GetByIdOrderQuery) {
    const include = buildIncludeQuery(query.populate);
    return prisma.order.findUnique({ where: { id }, include });
  },

  async create({ lines, ...totals }: NewOrderData) {
    return prisma.order.create({
      data: { ...totals, lines: { create: lines } },
      include: { lines: true },
    });
  },
};
