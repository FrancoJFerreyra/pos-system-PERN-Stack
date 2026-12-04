export type CashSessionStatus = "OPEN" | "CLOSED";

export type CashSession = {
  id: number;
  status: CashSessionStatus;
  openingFloat: number;
  openedAt: string;
  closedAt: string | null;
};
