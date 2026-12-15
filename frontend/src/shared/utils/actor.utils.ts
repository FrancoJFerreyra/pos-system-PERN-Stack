import type { Actor } from "@/shared/types/api";

/** `null` when the record predates user attribution. */
export const actorName = (actor?: Actor | null) =>
  actor ? `${actor.name} ${actor.lastname}` : null;
