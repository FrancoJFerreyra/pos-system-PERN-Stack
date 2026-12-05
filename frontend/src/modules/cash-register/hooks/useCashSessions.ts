import { useResource } from "@/shared/hooks/useResource";
import type { ApiError } from "@/shared/types/api";
import type { CashSession, ClosedCashSession } from "../types/cash-session";

const CASH_SESSIONS_RESOURCE = "cash-sessions" as const;

/** Resource options that select the open session; shared so the cache is too. */
export const OPEN_SESSION_QUERY = {
  scope: "open",
  params: { status: "OPEN" },
};

export const useCashSessions = (
  options?: Parameters<typeof useResource<CashSession>>[1],
) => useResource<CashSession>(CASH_SESSIONS_RESOURCE, options);

type CloseOptions = {
  onClosed: (session: ClosedCashSession) => void;
  onError: (error: ApiError) => void;
};

/** Closing is an action on one session: `POST /cash-sessions/:id/close`. */
export const useCloseCashSession = (
  id: number,
  { onClosed, onError }: CloseOptions,
) => {
  const { invalidateList: reloadOpenSession } =
    useCashSessions(OPEN_SESSION_QUERY);
  const { useCreate } = useResource<ClosedCashSession>(
    `${CASH_SESSIONS_RESOURCE}/${id}/close`,
    {
      onCreateSuccess: (session) => {
        onClosed(session);
        reloadOpenSession();
      },
      onError: (error) => {
        // Someone else closed it: show what the register looks like now.
        if (error.httpStatus === 409) reloadOpenSession();
        onError(error);
      },
    },
  );
  return useCreate();
};
