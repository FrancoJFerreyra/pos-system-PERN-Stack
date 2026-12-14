import type { Actor } from "@/shared/types/api";

export type CashSessionStatus = "OPEN" | "CLOSED";

export type CashSession = {
  id: number;
  status: CashSessionStatus;
  openingFloat: number;
  openedAt: string;
  closedAt: string | null;
  countedCash: number | null;
  /** Only known once closed, so the drawer is counted blind. */
  expectedCash: number | null;
  difference: number | null;
  /** With `?populate=openedBy,closedBy`; `null` when nobody was recorded. */
  openedBy?: Actor | null;
  closedBy?: Actor | null;
};

export type ClosedCashSession = CashSession & {
  status: "CLOSED";
  closedAt: string;
  countedCash: number;
  expectedCash: number;
  difference: number;
};
