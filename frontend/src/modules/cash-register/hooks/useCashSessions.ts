import { useResource } from "@/shared/hooks/useResource";
import type { CashSession } from "../types/cash-session";

const CASH_SESSIONS_RESOURCE = "cash-sessions" as const;

export const useCashSessions = (
  options?: Parameters<typeof useResource<CashSession>>[1],
) => useResource<CashSession>(CASH_SESSIONS_RESOURCE, options);
