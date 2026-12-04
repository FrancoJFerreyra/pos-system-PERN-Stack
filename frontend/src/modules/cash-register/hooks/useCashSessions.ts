import { useResource } from "@/shared/hooks/useResource";
import type { CashSession } from "../types/cash-session";

const CASH_SESSIONS_RESOURCE = "cash-sessions" as const;

/** Resource options that select the open session; shared so the cache is too. */
export const OPEN_SESSION_QUERY = {
  scope: "open",
  params: { status: "OPEN" },
};

export const useCashSessions = (
  options?: Parameters<typeof useResource<CashSession>>[1],
) => useResource<CashSession>(CASH_SESSIONS_RESOURCE, options);
