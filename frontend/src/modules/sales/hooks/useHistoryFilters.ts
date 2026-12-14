import { useSearchParams } from "react-router";
import { dayRangeToInstants } from "@/shared/utils/date.utils";

export type HistoryFilterKey = "status" | "from" | "to";

/**
 * The filters of a history list. They live in the URL, so coming back from a
 * detail shows the same list.
 */
export const useHistoryFilters = <S extends string>(statuses: readonly S[]) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const status = statuses.find((value) => value === searchParams.get("status"));
  const from = searchParams.get("from") ?? "";
  const to = searchParams.get("to") ?? "";

  const setFilter = (key: HistoryFilterKey, value: string) =>
    setSearchParams(
      (current) => {
        const next = new URLSearchParams(current);
        if (value) next.set(key, value);
        else next.delete(key);
        return next;
      },
      { replace: true },
    );

  return {
    values: { status: status ?? "", from, to },
    setFilter,
    isRangeReversed: Boolean(from && to && from > to),
    /** Query params of the API. */
    params: {
      ...(status && { status }),
      ...dayRangeToInstants(from, to),
    },
  };
};
