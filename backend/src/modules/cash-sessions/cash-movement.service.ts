import { paginate } from "@/common/http/pagination.js";
import { runInTransaction } from "@/lib/prisma.js";
import { cashMovementRepository } from "./cash-movement.repository.js";
import {
  CreateCashMovementData,
  GetAllCashMovementQuery,
} from "./cash-movement.types.js";
import { cashSessionService } from "./cash-session.service.js";

export const cashMovementService = {
  async getAll(cashSessionId: number, query: GetAllCashMovementQuery) {
    await cashSessionService.getById(cashSessionId, { populate: [] });
    return paginate(
      query,
      await cashMovementRepository.findMany(cashSessionId, query),
    );
  },

  async create(
    cashSessionId: number,
    data: CreateCashMovementData,
    userId: number,
  ) {
    return runInTransaction(async (tx) => {
      await cashSessionService.lockOpenSessionById(cashSessionId, tx);
      return cashMovementRepository.create(tx, cashSessionId, data, userId);
    });
  },
};
