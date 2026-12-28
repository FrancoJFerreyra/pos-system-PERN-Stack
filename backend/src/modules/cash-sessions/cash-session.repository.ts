import {
  buildDateRangeFilter,
  buildIncludeQuery,
} from "@/common/http/api-queries.js";
import { toSkipTake } from "@/common/http/pagination.js";
import { CashSession, Prisma } from "@/generated/prisma/client.js";
import { CashSessionStatus } from "@/generated/prisma/enums.js";
import { prisma } from "@/lib/prisma.js";
import { CASH_SESSION_ACTOR_RELATIONS } from "./cash-session.schemas.js";
import {
  CashSessionClosing,
  GetAllCashSessionQuery,
  GetByIdCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

type LockedCashSession = {
  id: number;
  status: CashSessionStatus;
  openingFloat: number;
  openedAt: Date;
  closedAt: Date | null;
};

/** JSON has no `bigint`, and cent amounts stay well within safe integers. */
const toNumber = (value: bigint | null) =>
  value === null ? null : Number(value);

const toCashSession = ({
  expectedCash,
  difference,
  ...session
}: CashSession) => ({
  ...session,
  expectedCash: toNumber(expectedCash),
  difference: toNumber(difference),
});

export const cashSessionRepository = {
  async findMany(query: GetAllCashSessionQuery) {
    const where = {
      status: query.status,
      openedAt: buildDateRangeFilter(query),
    };
    const include = buildIncludeQuery(
      query.populate,
      CASH_SESSION_ACTOR_RELATIONS,
    );
    const [sessions, total] = await prisma.$transaction([
      prisma.cashSession.findMany({
        where,
        include,
        orderBy: [{ openedAt: "desc" }, { id: "desc" }],
        ...toSkipTake(query),
      }),
      prisma.cashSession.count({ where }),
    ]);
    return { items: sessions.map(toCashSession), total };
  },

  async findById(id: number, query: GetByIdCashSessionQuery) {
    const session = await prisma.cashSession.findUnique({
      where: { id },
      include: buildIncludeQuery(query.populate, CASH_SESSION_ACTOR_RELATIONS),
    });
    return session && toCashSession(session);
  },

  async findOpen() {
    const session = await prisma.cashSession.findFirst({
      where: { status: "OPEN" },
    });
    return session && toCashSession(session);
  },

  /**
   * Share-locks the open row until the transaction ends: sales run side by
   * side, while closing the session has to wait for them (and they for it).
   */
  async lockOpen(tx: Prisma.TransactionClient) {
    const [session] = await tx.$queryRaw<{ id: number }[]>`
      SELECT id FROM cash_sessions WHERE status = 'OPEN' FOR SHARE`;
    return session ?? null;
  },

  /** No lock: a session only ever goes from OPEN to CLOSED, never back. */
  async findStatus(tx: Prisma.TransactionClient, id: number) {
    const session = await tx.cashSession.findUnique({
      where: { id },
      select: { status: true },
    });
    return session?.status ?? null;
  },

  /** `lockOpen` for a given session, whose status the caller checks. */
  async lockByIdShared(tx: Prisma.TransactionClient, id: number) {
    const [session] = await tx.$queryRaw<LockedCashSession[]>`
      SELECT id, status, "openingFloat", "openedAt", "closedAt" FROM cash_sessions
      WHERE id = ${id} FOR SHARE`;
    return session ?? null;
  },

  /** Takes the row exclusively, so no sale can join while it is being closed. */
  async lockById(tx: Prisma.TransactionClient, id: number) {
    const [session] = await tx.$queryRaw<LockedCashSession[]>`
      SELECT id, status, "openingFloat", "openedAt", "closedAt" FROM cash_sessions
      WHERE id = ${id} FOR UPDATE`;
    return session ?? null;
  },

  /**
   * A sale charged before the session closed reached the server after: its cash
   * joins the closed figures. The caller holds the row (`lockById`).
   */
  async addLateCash(tx: Prisma.TransactionClient, id: number, cash: number) {
    await tx.cashSession.update({
      where: { id },
      data: {
        expectedCash: { increment: cash },
        difference: { decrement: cash },
      },
    });
  },

  async create(data: OpenCashSessionData, openedById: number) {
    return toCashSession(
      await prisma.cashSession.create({ data: { ...data, openedById } }),
    );
  },

  async close(
    tx: Prisma.TransactionClient,
    id: number,
    closing: CashSessionClosing,
    closedById: number,
  ) {
    const session = await tx.cashSession.update({
      where: { id },
      data: {
        ...closing,
        closedById,
        status: "CLOSED",
        closedAt: new Date(),
      },
    });
    return toCashSession(session);
  },
};
