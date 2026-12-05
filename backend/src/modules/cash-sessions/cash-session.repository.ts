import { CashSession, Prisma } from "@/generated/prisma/client.js";
import { CashSessionStatus } from "@/generated/prisma/enums.js";
import { prisma } from "@/lib/prisma.js";
import {
  CashSessionClosing,
  GetAllCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

type LockedCashSession = {
  id: number;
  status: CashSessionStatus;
  openingFloat: number;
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
  async findMany({ status }: GetAllCashSessionQuery) {
    const sessions = await prisma.cashSession.findMany({
      where: { status },
      orderBy: { openedAt: "desc" },
    });
    return sessions.map(toCashSession);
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

  /** Takes the row exclusively, so no sale can join while it is being closed. */
  async lockById(tx: Prisma.TransactionClient, id: number) {
    const [session] = await tx.$queryRaw<LockedCashSession[]>`
      SELECT id, status, "openingFloat" FROM cash_sessions
      WHERE id = ${id} FOR UPDATE`;
    return session ?? null;
  },

  async create(data: OpenCashSessionData) {
    return toCashSession(await prisma.cashSession.create({ data }));
  },

  async close(
    tx: Prisma.TransactionClient,
    id: number,
    closing: CashSessionClosing,
  ) {
    const session = await tx.cashSession.update({
      where: { id },
      data: { ...closing, status: "CLOSED", closedAt: new Date() },
    });
    return toCashSession(session);
  },
};
