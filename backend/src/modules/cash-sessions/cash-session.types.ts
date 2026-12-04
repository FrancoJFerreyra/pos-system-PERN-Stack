import { CashSessionStatus } from "@/generated/prisma/enums.js";

export type OpenCashSessionData = {
  openingFloat: number;
};

export type GetAllCashSessionQuery = {
  status?: CashSessionStatus;
};
