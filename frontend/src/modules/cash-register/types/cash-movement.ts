import type { Actor } from "@/shared/types/api";

export const CASH_MOVEMENT_TYPES = ["OUT", "IN"] as const;

export type CashMovement = {
  id: number;
  cashSessionId: number;
  type: (typeof CASH_MOVEMENT_TYPES)[number];
  amount: number;
  reason: string;
  createdAt: string;
  /** With `?populate=user`. */
  user?: Actor | null;
};
