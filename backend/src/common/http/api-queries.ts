/** What a record may reveal about the user who acted on it: never hashes. */
const ACTOR_SELECT = {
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
