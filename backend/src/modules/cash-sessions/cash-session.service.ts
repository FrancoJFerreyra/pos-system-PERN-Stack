import { paginate } from "@/common/http/pagination.js";
import { Prisma } from "@/generated/prisma/client.js";
import {
  ConflictError,
  ResourceNotFoundError,
  UniqueConstraintError,
} from "@/lib/errors.js";
import { runInTransaction } from "@/lib/prisma.js";
import { paymentService } from "../orders/payment.service.js";
import { cashMovementRepository } from "./cash-movement.repository.js";
import { cashSessionRepository } from "./cash-session.repository.js";
import {
  CloseCashSessionData,
  GetAllCashSessionQuery,
  GetByIdCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

const assertOpen = <T extends { status: string }>(
  session: T | null,
  id: number,
) => {
  if (!session) {
    throw new ResourceNotFoundError("CashSession", { id });
  }
  if (session.status !== "OPEN") {
    throw new ConflictError("The cash session is already closed.");
  }
  return session;
};

export const cashSessionService = {
  async getAll(query: GetAllCashSessionQuery) {
    return paginate(query, await cashSessionRepository.findMany(query));
  },

  async getById(id: number, query: GetByIdCashSessionQuery) {
    const session = await cashSessionRepository.findById(id, query);
    if (!session) {
      throw new ResourceNotFoundError("CashSession", { id });
    }
    return session;
  },

  /** Keeps the open session from being closed while `tx` is running. */
  async lockOpenSession(tx: Prisma.TransactionClient) {
    const session = await cashSessionRepository.lockOpen(tx);
    if (!session) {
      throw new ConflictError("There is no open cash session.");
    }
    return session;
  },

  /** `lockOpenSession` for callers that name the session. */
  async lockOpenSessionById(id: number, tx: Prisma.TransactionClient) {
    return assertOpen(await cashSessionRepository.lockByIdShared(tx, id), id);
  },

  /**
   * The lookup gives a clear error in the common case; the database index is
   * what actually guarantees a single open session when requests race.
   */
  async open(data: OpenCashSessionData, userId: number) {
    const openSession = await cashSessionRepository.findOpen();
    if (openSession) {
      throw new UniqueConstraintError("status", "OPEN");
    }
    return cashSessionRepository.create(data, userId);
  },

  /**
   * Reconciles the drawer. The lock comes first: it waits for the sales in
   * progress, so the total read afterwards already includes them.
   */
  async close(
    id: number,
    { countedCash }: CloseCashSessionData,
    userId: number,
  ) {
    return runInTransaction(async (tx) => {
      const session = assertOpen(
        await cashSessionRepository.lockById(tx, id),
        id,
      );

      const cashSales = await paymentService.getCashTotal(id, tx);
      const movements = await cashMovementRepository.sumNet(id, tx);
      const expectedCash = session.openingFloat + cashSales + movements;

      return cashSessionRepository.close(
        tx,
        id,
        {
          countedCash,
          expectedCash,
          difference: countedCash - expectedCash,
        },
        userId,
      );
    });
  },
};
