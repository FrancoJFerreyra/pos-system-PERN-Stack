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
   * Holds the session a sale charged offline belongs to, and says whether it
   * arrived after the session closed. A closed session is taken exclusively,
   * because its figures change; `chargedAt` has to fall inside its life, so a
   * sale cannot be dropped into any closed session.
   */
  async lockSessionForSale(
    id: number,
    chargedAt: Date,
    tx: Prisma.TransactionClient,
  ) {
    // Closed stays closed, so the lock can be chosen up front. Going from a
    // share lock to an exclusive one would deadlock two late sales of one session.
    const status = await cashSessionRepository.findStatus(tx, id);
    if (!status) {
      throw new ResourceNotFoundError("CashSession", { id });
    }
    const session = await (status === "CLOSED"
      ? cashSessionRepository.lockById(tx, id)
      : cashSessionRepository.lockByIdShared(tx, id));
    if (!session) {
      throw new ResourceNotFoundError("CashSession", { id });
    }
    const endedAt = session.closedAt ?? new Date();
    if (chargedAt < session.openedAt || chargedAt > endedAt) {
      throw new ConflictError("The sale was not charged during that session.");
    }
    return { id: session.id, isLate: session.status === "CLOSED" };
  },

  /** Adds the cash of a late sale to the figures its session closed with. */
  async addLateCash(id: number, cash: number, tx: Prisma.TransactionClient) {
    await cashSessionRepository.addLateCash(tx, id, cash);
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
