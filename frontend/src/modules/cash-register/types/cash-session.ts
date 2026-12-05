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
};

export type ClosedCashSession = CashSession & {
  status: "CLOSED";
  closedAt: string;
  countedCash: number;
  expectedCash: number;
  difference: number;
};
