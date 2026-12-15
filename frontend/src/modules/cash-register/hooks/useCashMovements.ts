import { useResource } from "@/shared/hooks/useResource";
import type { CashMovement } from "../types/cash-movement";

/** The movements of one session: `/cash-sessions/:id/movements`. */
export const useCashMovements = (
  sessionId: number,
  callbacks?: Parameters<typeof useResource<CashMovement>>[1],
) =>
  useResource<CashMovement>(`cash-sessions/${sessionId}/movements`, {
    params: { populate: "user" },
    ...callbacks,
  });
