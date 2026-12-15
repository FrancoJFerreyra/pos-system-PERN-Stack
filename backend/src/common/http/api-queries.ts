import type { DateRangeQuery } from "./api-types.js";

/** What a record may reveal about the user who acted on it: never hashes. */
export const ACTOR_SELECT = {
  id: true,
  username: true,
  name: true,
  lastname: true,
} as const;

/**
 * Turns `?populate=` names into a Prisma `include`. Names listed in
 * `actorRelations` point at a user and expose only `ACTOR_SELECT`.
 */
export const buildIncludeQuery = (
  includeQuery: string[] = [],
  actorRelations: readonly string[] = [],
) =>
  includeQuery.reduce(
    (acc, current) => ({
      ...acc,
      [current]: actorRelations.includes(current)
        ? { select: ACTOR_SELECT }
        : true,
    }),
    {},
  );

/** `createdAt >= from` and `< to`, or nothing when neither bound is given. */
export const buildDateRangeFilter = ({ from, to }: DateRangeQuery) =>
  from || to ? { gte: from, lt: to } : undefined;
