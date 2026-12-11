import { z } from "zod";

/** An ISO 8601 instant with a `Z` or an offset: the client sends instants. */
const instantSchema = z.iso
  .datetime({ offset: true })
  .transform((value) => new Date(value));

/** `?from=&to=`: `from` is inclusive and `to` exclusive. */
export const dateRangeShape = {
  from: instantSchema.optional(),
  to: instantSchema.optional(),
};

export const dateRangeIsOrdered = ({ from, to }: { from?: Date; to?: Date }) =>
  !from || !to || from < to;

export const DATE_RANGE_ERROR = {
  message: "`from` must be before `to`",
  path: ["to"],
};
