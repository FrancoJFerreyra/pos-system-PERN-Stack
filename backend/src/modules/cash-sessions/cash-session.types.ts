import { ApiRelationQuery, DateRangeQuery } from "@/common/http/api-types.js";
import { PaginationQuery } from "@/common/http/pagination.js";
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
} & DateRangeQuery &
  ApiRelationQuery &
  PaginationQuery;

export type GetByIdCashSessionQuery = ApiRelationQuery;
