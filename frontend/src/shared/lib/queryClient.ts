import { QueryClient } from "@tanstack/react-query";
import { CACHE_MAX_AGE } from "./queryPersister";

/**
 * Shared so that logging out can empty the cache of the previous user. A query
 * is kept in memory at least as long as it may be restored from disk, or the
 * restored data would be discarded as unused.
 */
export const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: CACHE_MAX_AGE } },
});
