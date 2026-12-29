import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";
import type {
  LocalClock,
  ReportPeriod,
  ReportUnit,
  SlotTotal,
} from "./report.types.js";

const nowInstant = ({ now }: LocalClock) =>
  Prisma.sql`${now.toISOString()}::timestamptz`;

/** Columns hold UTC without a zone: reads one as the shop's local time. */
const toLocal = (column: Prisma.Sql, { timeZone }: LocalClock) =>
  Prisma.sql`(${column} AT TIME ZONE 'UTC' AT TIME ZONE ${timeZone})`;

/** Keeps the rows from the local start of the period until now. */
const isWithin = (
  column: Prisma.Sql,
  period: ReportPeriod,
  clock: LocalClock,
) => {
  const { timeZone } = clock;
  const now = nowInstant(clock);
  return Prisma.sql`${column} >= date_trunc(${period}, ${now} AT TIME ZONE ${timeZone})
        AT TIME ZONE ${timeZone} AT TIME ZONE 'UTC'
      AND ${column} <= ${now} AT TIME ZONE 'UTC'`;
};

const ORDER_DATE = Prisma.sql`o."createdAt"`;
const REFUND_DATE = Prisma.sql`r."createdAt"`;

// Sums are cast to float8, which holds cents exactly far beyond 32 bits and
// reaches JavaScript as a number instead of a bigint.
export const reportRepository = {
  /** How many sales were made this month in each slot; empty ones are absent. */
  async countSales(unit: ReportUnit, clock: LocalClock) {
    return prisma.$queryRaw<SlotTotal[]>`
      SELECT date_part(${unit}, sales.at)::int AS slot, COUNT(*)::int AS value
      FROM (
        SELECT ${toLocal(ORDER_DATE, clock)} AS at
        FROM orders o
        WHERE o.status = 'PAID' AND ${isWithin(ORDER_DATE, "month", clock)}
      ) sales
      GROUP BY slot`;
  },

  /** Sales minus refunds, each in the slot where it happened. */
  async sumRevenue(unit: ReportUnit, period: ReportPeriod, clock: LocalClock) {
    return prisma.$queryRaw<SlotTotal[]>`
      SELECT date_part(${unit}, money.at)::int AS slot,
        SUM(money.amount)::float8 AS value
      FROM (
        SELECT ${toLocal(ORDER_DATE, clock)} AS at, o.total AS amount
        FROM orders o
        WHERE o.status = 'PAID' AND ${isWithin(ORDER_DATE, period, clock)}
        UNION ALL
        SELECT ${toLocal(REFUND_DATE, clock)}, -r.total
        FROM refunds r
        WHERE ${isWithin(REFUND_DATE, period, clock)}
      ) money
      GROUP BY slot`;
  },

  /**
   * The products with most units sold this month minus those given back. A
   * product keeps one entry when renamed; a deleted one is told by its SKU.
   */
  async findTopProducts(limit: number, clock: LocalClock) {
    return prisma.$queryRaw<{ name: string; quantity: number }[]>`
      SELECT
        (array_agg(units.name ORDER BY units."lineId" DESC))[1] AS name,
        SUM(units.quantity)::float8 AS quantity
      FROM (
        SELECT l.id AS "lineId", l."productId", l."productSku" AS sku,
          l."productName" AS name, l.quantity
        FROM order_lines l
        JOIN orders o ON o.id = l."orderId"
        WHERE o.status = 'PAID' AND ${isWithin(ORDER_DATE, "month", clock)}
        UNION ALL
        SELECT l.id, l."productId", l."productSku", l."productName", -rl.quantity
        FROM refund_lines rl
        JOIN refunds r ON r.id = rl."refundId"
        JOIN order_lines l ON l.id = rl."orderLineId"
        WHERE ${isWithin(REFUND_DATE, "month", clock)}
      ) units
      GROUP BY units."productId",
        CASE WHEN units."productId" IS NULL THEN units.sku END
      HAVING SUM(units.quantity) > 0
      ORDER BY quantity DESC, name
      LIMIT ${limit}`;
  },
};
