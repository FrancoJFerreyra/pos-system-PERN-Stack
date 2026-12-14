import { ApiRelationQuery } from "@/common/http/api-types.js";
import { PaginationQuery } from "@/common/http/pagination.js";
import { CashMovementType } from "@/generated/prisma/enums.js";

export type CreateCashMovementData = {
  type: CashMovementType;
  amount: number;
  reason: string;
};

export type GetAllCashMovementQuery = ApiRelationQuery & PaginationQuery;
