import { z } from "zod";
import { reportQuerySchema } from "./report.schemas.js";

export type ReportQuery = z.infer<typeof reportQuerySchema>;

/** The clock of the shop: when it is now, and in which time zone. */
export type LocalClock = {
  now: Date;
  timeZone: string;
};

/** The current day or month, from its local start until now. */
export type ReportPeriod = "day" | "month";

/** What a report groups by: the day of the month or the hour of the day. */
export type ReportUnit = "day" | "hour";

/** `slot` is a day (1 to 31) or an hour (0 to 23). */
export type SlotTotal = {
  slot: number;
  value: number;
};
