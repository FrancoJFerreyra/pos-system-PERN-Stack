import { CashSessionStatus } from "@/generated/prisma/enums.js";

export type OpenCashSessionData = {
  openingFloat: number;
};

export type CloseCashSessionData = {
  countedCash: number;
};

export type CashSessionClosing = {
  countedCash: number;
  expectedCash: number;
  difference: number;
};

export type GetAllCashSessionQuery = {
  status?: CashSessionStatus;
};
