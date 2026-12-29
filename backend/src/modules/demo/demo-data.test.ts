import { describe, expect, it } from "vitest";
import { calculateRefundShare } from "../orders/refund.pricing.js";
import {
  calculateLinePricing,
  calculateOrderTotals,
} from "../orders/order.pricing.js";
import { buildDemoData, type DemoData } from "./demo-data.js";

const MADRID = "Europe/Madrid";
/** 18 March 2026, 17:00 in Madrid. */
const AFTERNOON = new Date("2026-03-18T16:00:00Z");
/** 18 March 2026, 06:00 in Madrid. */
const EARLY_MORNING = new Date("2026-03-18T05:00:00Z");
/** 18 October 2026, 00:00:30 in Madrid. */
const JUST_AFTER_MIDNIGHT = new Date("2026-10-17T22:00:30Z");

const madridDay = (date: Date) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: MADRID }).format(date);
const madridTime = (date: Date) =>
  new Intl.DateTimeFormat("en-GB", {
    timeZone: MADRID,
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0);

const everyInstant = ({ sessions, sales }: DemoData) => [
  ...sessions.flatMap(({ openedAt, closedAt, movements }) => [
    openedAt,
    ...(closedAt ? [closedAt] : []),
    ...movements.map(({ at }) => at),
  ]),
  ...sales.flatMap(({ at, refund }) => [at, ...(refund ? [refund.at] : [])]),
];

describe("buildDemoData", () => {
  const data = buildDemoData(AFTERNOON);

  it("generates the same data for the same moment", () => {
    expect(buildDemoData(AFTERNOON)).toEqual(data);
  });

  it("offers a small shop catalogue with unique SKUs", () => {
    expect(data.categories).toHaveLength(6);
    expect(data.products).toHaveLength(30);
    expect(new Set(data.products.map(({ sku }) => sku)).size).toBe(30);
    for (const { price, taxRate, category } of data.products) {
      expect(Number.isInteger(price) && price > 0).toBe(true);
      expect(Number.isInteger(taxRate)).toBe(true);
      expect(data.categories).toContain(category);
    }
  });

  it.each([AFTERNOON, EARLY_MORNING, JUST_AFTER_MIDNIGHT])(
    "never dates anything in the future (%s)",
    (now) => {
      for (const instant of everyInstant(buildDemoData(now))) {
        expect(instant.getTime()).toBeLessThanOrEqual(now.getTime());
      }
    },
  );

  it.each([AFTERNOON, EARLY_MORNING, JUST_AFTER_MIDNIGHT])(
    "leaves one session open, dated today, by the cashier (%s)",
    (now) => {
      const { sessions } = buildDemoData(now);
      const open = sessions.filter(({ closedAt }) => closedAt === null);

      expect(open).toHaveLength(1);
      expect(madridDay(open[0]!.openedAt)).toBe(madridDay(now));
      expect(open[0]!.openedBy).toBe("demo-cashier");
    },
  );

  it("closes one session per past day of about five weeks", () => {
    const days = data.sessions.map(({ openedAt }) => madridDay(openedAt));

    expect(new Set(days).size).toBe(35);
    expect(days).toHaveLength(35);
  });

  it("sells during shop hours in Madrid", () => {
    for (const { at } of data.sales) {
      expect(madridTime(at) >= "09:00" && madridTime(at) < "21:00").toBe(true);
    }
  });

  it("sells inside the life of its session", () => {
    for (const { at, sessionIndex, refund } of data.sales) {
      for (const [instant, index] of [
        [at, sessionIndex],
        ...(refund ? [[refund.at, refund.sessionIndex] as const] : []),
      ] as const) {
        const { openedAt, closedAt } = data.sessions[index]!;
        expect(instant >= openedAt).toBe(true);
        expect(instant <= (closedAt ?? AFTERNOON)).toBe(true);
      }
    }
  });

  it("prices and pays every sale as the app would", () => {
    for (const sale of data.sales) {
      for (const line of sale.lines) {
        expect(line).toMatchObject(calculateLinePricing(line));
      }
      expect(sale).toMatchObject(calculateOrderTotals(sale.lines));
      expect(sale.payment.amount).toBe(sale.total);
      if (sale.payment.method === "CASH") {
        expect(sale.payment.tendered).toBeGreaterThanOrEqual(sale.total);
      } else {
        expect(sale.payment.tendered).toBeUndefined();
      }
    }
  });

  it("uses both payment methods and has a clear top five", () => {
    const methods = new Set(data.sales.map(({ payment }) => payment.method));
    const units = new Map<string, number>();
    for (const line of data.sales.flatMap(({ lines }) => lines)) {
      units.set(line.sku, (units.get(line.sku) ?? 0) + line.quantity);
    }
    const ranked = [...units.values()].sort((a, b) => b - a);

    expect(methods).toEqual(new Set(["CASH", "CARD"]));
    expect(ranked[4]!).toBeGreaterThan(ranked[5]! * 1.3);
  });

  it("refunds some sales, partly and fully, with the server proration", () => {
    const refunded = data.sales.filter(({ refund }) => refund);
    const full = refunded.filter((sale) => sale.refund!.total === sale.total);

    expect(full.length).toBeGreaterThan(1);
    expect(refunded.length - full.length).toBeGreaterThan(1);
    for (const { lines, refund, total } of refunded) {
      for (const { lineIndex, quantity, subtotal, tax } of refund!.lines) {
        const line = lines[lineIndex]!;
        const share = (amount: number) =>
          calculateRefundShare(
            { amount, quantity: line.quantity },
            0,
            quantity,
          );
        expect(quantity).toBeLessThanOrEqual(line.quantity);
        expect([subtotal, tax]).toEqual([
          share(line.lineSubtotal),
          share(line.lineTax),
        ]);
      }
      expect(refund!.total).toBe(
        sum(refund!.lines, ({ subtotal, tax }) => subtotal + tax),
      );
      expect(refund!.total).toBeLessThanOrEqual(total);
    }
  });

  it("closes each session on the cash it should hold", () => {
    const differences: number[] = [];

    data.sessions.forEach((session, index) => {
      if (!session.closing) return;
      const sold = sum(
        data.sales.filter(
          (sale) =>
            sale.sessionIndex === index && sale.payment.method === "CASH",
        ),
        ({ total }) => total,
      );
      const returned = sum(
        data.sales.filter(
          (sale) =>
            sale.refund?.sessionIndex === index &&
            sale.payment.method === "CASH",
        ),
        ({ refund }) => refund!.total,
      );
      const moved = sum(session.movements, ({ type, amount }) =>
        type === "IN" ? amount : -amount,
      );
      const { expectedCash, countedCash, difference } = session.closing;

      expect(expectedCash).toBe(session.openingFloat + sold - returned + moved);
      expect(difference).toBe(countedCash - expectedCash);
      expect(countedCash).toBeGreaterThanOrEqual(0);
      differences.push(difference);
    });

    expect(differences.some((difference) => difference === 0)).toBe(true);
    expect(differences.some((difference) => difference !== 0)).toBe(true);
    expect(Math.max(...differences.map(Math.abs))).toBeLessThanOrEqual(500);
    expect(data.sessions.flatMap(({ movements }) => movements)).not.toEqual([]);
  });
});
