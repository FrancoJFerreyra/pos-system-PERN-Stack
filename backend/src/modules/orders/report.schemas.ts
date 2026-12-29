import { z } from "zod";

/**
 * Zones go by name. An offset such as "+02:00" is a valid zone too, but Postgres
 * reads its sign the other way round.
 */
const isNamedTimeZone = (value: string) => {
  if (!/^[A-Za-z]/.test(value)) return false;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
};

export const reportQuerySchema = z.object({
  // Days start at the midnight of whoever reads the report, not of the server.
  timeZone: z
    .string()
    .refine(isNamedTimeZone, { message: "Must be an IANA time zone name" }),
});
