import { Prisma } from "@/generated/prisma/client.js";
import { prisma } from "@/lib/prisma.js";

export const paymentRepository = {
  /** Which of these card charges already pay for a stored sale. */
  async findUsedIntents(paymentIntentIds: string[]) {
    const payments = await prisma.payment.findMany({
      where: { stripePaymentIntentId: { in: paymentIntentIds } },
      select: { stripePaymentIntentId: true },
    });
    return new Set(payments.map((payment) => payment.stripePaymentIntentId));
  },

  /** Cash kept in the drawer: the amounts, not what customers handed over. */
  async sumCash(cashSessionId: number, tx: Prisma.TransactionClient) {
    const { _sum } = await tx.payment.aggregate({
      where: { cashSessionId, method: "CASH" },
      _sum: { amount: true },
    });
    return _sum.amount ?? 0;
  },
};
