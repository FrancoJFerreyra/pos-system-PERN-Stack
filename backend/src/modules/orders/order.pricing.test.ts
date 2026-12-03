import { describe, expect, it } from "vitest";
import { calculateLinePricing, calculateOrderTotals } from "./order.pricing.js";

describe("calculateLinePricing", () => {
  it("adds tax on top of the net price", () => {
    expect(
      calculateLinePricing({ unitPrice: 1000, quantity: 2, taxRate: 21 }),
    ).toEqual({ lineSubtotal: 2000, lineTax: 420 });
  });

  it("returns zero tax for a 0% rate", () => {
    expect(
      calculateLinePricing({ unitPrice: 999, quantity: 3, taxRate: 0 }),
    ).toEqual({ lineSubtotal: 2997, lineTax: 0 });
  });

  it("rounds tax half-up to the nearest cent", () => {
    // 10 cents * 5% = 0.5 cents -> 1
    expect(
      calculateLinePricing({ unitPrice: 10, quantity: 1, taxRate: 5 }).lineTax,
    ).toBe(1);
    // 999 cents * 21% = 209.79 cents -> 210
    expect(
      calculateLinePricing({ unitPrice: 999, quantity: 1, taxRate: 21 })
        .lineTax,
    ).toBe(210);
  });
});

describe("calculateOrderTotals", () => {
  it("sums line subtotals and taxes into the total", () => {
    expect(
      calculateOrderTotals([
        { lineSubtotal: 2000, lineTax: 420 },
        { lineSubtotal: 999, lineTax: 210 },
      ]),
    ).toEqual({ subtotal: 2999, taxTotal: 630, total: 3629 });
  });

  it("returns zeros for an empty order", () => {
    expect(calculateOrderTotals([])).toEqual({
      subtotal: 0,
      taxTotal: 0,
      total: 0,
    });
  });
});
