import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";
import { NewRefundData } from "./refund.types.js";

export const refundRepository = {
  /**
   * Makes refunds of one sale wait for each other, so each one counts what the
   * others already gave back.
   */
  async lockOrder(tx: Prisma.TransactionClient, orderId: number) {
    const [order] = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM orders WHERE id = ${orderId} FOR NO KEY UPDATE`;
    return order ?? null;
  },

  /** A sale with what it was paid with and everything already refunded. */
  async findSale(orderId: number, tx: Prisma.TransactionClient = prisma) {
    return tx.order.findUnique({
      where: { id: orderId },
      include: {
        lines: { orderBy: { id: "asc" }, include: { refundLines: true } },
        payments: true,
        refunds: { include: { payments: true } },
      },
    });
  },

  async create(
    { lines, payments, ...refund }: NewRefundData,
    tx: Prisma.TransactionClient,
  ) {
    await tx.order.update({
      where: { id: refund.orderId },
      data: { refundedTotal: { increment: refund.total } },
    });
    return tx.refund.create({
      data: {
        ...refund,
        lines: { create: lines },
        payments: { create: payments },
      },
      include: {
        lines: { orderBy: { id: "asc" } },
        payments: { orderBy: { id: "asc" } },
      },
    });
  },

  async sumCash(cashSessionId: number, tx: Prisma.TransactionClient) {
    const { _sum } = await tx.refundPayment.aggregate({
      where: { method: "CASH", refund: { cashSessionId } },
      _sum: { amount: true },
    });
    return _sum.amount ?? 0;
  },
};
