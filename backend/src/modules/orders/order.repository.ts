import {
  ACTOR_SELECT,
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

// Neither leaves the server. The hash covers the payments, and whoever knows a
// sale's `clientId` can send it again and be answered with them: both would
// break the blind count.
const omit = { clientId: true, requestHash: true } as const;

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
 * Payments and refunds come with the status of their session, so the service
 * can decide whether the caller may see their methods; it removes it again.
 */
function buildOrderInclude(populate: string[]) {
  const include: Record<string, unknown> = buildIncludeQuery(
    populate,
    ORDER_ACTOR_RELATIONS,
  );
  const cashSession = { select: { status: true } };
  if (populate.includes("payments")) {
    include.payments = { orderBy: { id: "asc" }, include: { cashSession } };
  }
  if (populate.includes("refunds")) {
    include.refunds = {
      orderBy: { id: "asc" },
      include: {
        cashSession,
        payments: { orderBy: { id: "asc" } },
        lines: {
          orderBy: { id: "asc" },
          include: { orderLine: { select: { productName: true } } },
        },
        user: { select: ACTOR_SELECT },
      },
    };
  }
  return include;
}

export const orderRepository = {
  async findMany(query: GetAllOrderQuery) {
    const include = buildOrderInclude(query.populate);
    const where = buildWhereQuery(query);
    const [items, total] = await prisma.$transaction([
      prisma.order.findMany({
        include,
        omit,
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
    return prisma.order.findUnique({ where: { id }, include, omit });
  },

  /** The sale a device already sent, with the hash of what it asked for. */
  async findByClientId(clientId: string) {
    return prisma.order.findUnique({
      where: { clientId },
      include: { lines: true, payments: { orderBy: { id: "asc" } } },
    });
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
      omit,
    });
  },
};
