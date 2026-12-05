import { Prisma } from "@/generated/prisma/client.js";

export const paymentRepository = {
  /** Cash kept in the drawer: the amounts, not what customers handed over. */
  async sumCash(cashSessionId: number, tx: Prisma.TransactionClient) {
    const { _sum } = await tx.payment.aggregate({
      where: { cashSessionId, method: "CASH" },
      _sum: { amount: true },
    });
    return _sum.amount ?? 0;
  },
};
