import { QueryClient } from "@tanstack/react-query";

/** Shared so that logging out can empty the cache of the previous user. */
export const queryClient = new QueryClient();
