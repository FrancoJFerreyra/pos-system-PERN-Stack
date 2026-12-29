import { reportRepository } from "./report.repository.js";
import type { LocalClock, SlotTotal } from "./report.types.js";

const TOP_PRODUCTS = 5;
const HOURS_PER_DAY = 24;

const range = (first: number, last: number) =>
  Array.from({ length: last - first + 1 }, (_, index) => first + index);

/** The value of every slot, zero where the database had nothing to group. */
const fillSlots = (slots: number[], totals: SlotTotal[]) => {
  const valueBySlot = new Map(totals.map(({ slot, value }) => [slot, value]));
  return slots.map((slot) => ({ slot, value: valueBySlot.get(slot) ?? 0 }));
};

const sum = (totals: SlotTotal[]) =>
  totals.reduce((total, { value }) => total + value, 0);

/** The day of the month and the hour it is now in the shop. */
const readClock = ({ now, timeZone }: LocalClock) => {
  const parts = new Intl.DateTimeFormat("en", {
    timeZone,
    day: "numeric",
    hour: "numeric",
    hourCycle: "h23",
  }).formatToParts(now);
  const read = (type: "day" | "hour") =>
    Number(parts.find((part) => part.type === type)?.value);
  return { day: read("day"), hour: read("hour") };
};

export const reportService = {
  /** Counts only, never amounts: whoever counts the drawer may see them. */
  async getSales(timeZone: string, now = new Date()) {
    const clock = { now, timeZone };
    const [topProducts, days, hours] = await Promise.all([
      reportRepository.findTopProducts(TOP_PRODUCTS, clock),
      reportRepository.countSales("day", clock),
      reportRepository.countSales("hour", clock),
    ]);
    return {
      topProducts,
      byDay: fillSlots(range(1, readClock(clock).day), days).map(
        ({ slot, value }) => ({ day: slot, count: value }),
      ),
      byHour: fillSlots(range(0, HOURS_PER_DAY - 1), hours).map(
        ({ slot, value }) => ({ hour: slot, count: value }),
      ),
    };
  },

  /** Money taken net of refunds, in cents. A refund counts when it is made. */
  async getRevenue(timeZone: string, now = new Date()) {
    const clock = { now, timeZone };
    const [hours, days] = await Promise.all([
      reportRepository.sumRevenue("hour", "day", clock),
      reportRepository.sumRevenue("day", "month", clock),
    ]);
    const { day, hour } = readClock(clock);
    return {
      today: {
        total: sum(hours),
        byHour: fillSlots(range(0, hour), hours).map(({ slot, value }) => ({
          hour: slot,
          amount: value,
        })),
      },
      month: {
        total: sum(days),
        byDay: fillSlots(range(1, day), days).map(({ slot, value }) => ({
          day: slot,
          amount: value,
        })),
      },
    };
  },
};
