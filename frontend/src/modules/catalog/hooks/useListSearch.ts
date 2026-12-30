import { useLocation } from "react-router";

/**
 * The query string of the list an edit form was opened from, so saving goes
 * back to the same page; empty when the form was opened by its address.
 */
export const useListSearch = (): string => {
  const state = useLocation().state as { listSearch?: string } | null;
  return state?.listSearch ?? "";
};
