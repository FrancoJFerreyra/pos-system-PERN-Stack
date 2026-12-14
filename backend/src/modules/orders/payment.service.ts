import { Prisma } from "@/generated/prisma/client.js";
import { paymentRepository } from "./payment.repository.js";
import { refundRepository } from "./refund.repository.js";

export const paymentService = {
  /** Cash the session's sales left in the drawer, less what it gave back. */
  async getCashTotal(cashSessionId: number, tx: Prisma.TransactionClient) {
    const sold = await paymentRepository.sumCash(cashSessionId, tx);
    return sold - (await refundRepository.sumCash(cashSessionId, tx));
  },
};
