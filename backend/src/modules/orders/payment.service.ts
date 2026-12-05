import { Prisma } from "@/generated/prisma/client.js";
import { paymentRepository } from "./payment.repository.js";

export const paymentService = {
  async getCashTotal(cashSessionId: number, tx: Prisma.TransactionClient) {
    return paymentRepository.sumCash(cashSessionId, tx);
  },
};
