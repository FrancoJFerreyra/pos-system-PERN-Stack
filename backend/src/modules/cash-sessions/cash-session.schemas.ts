import { CashSessionStatus } from "@/generated/prisma/enums.js";
import { z } from "zod";

export const openCashSessionSchema = z.object({
  openingFloat: z.number().int().min(0),
});

export const getAllCashSessionQuerySchema = z.object({
  status: z.enum(CashSessionStatus).optional(),
});
