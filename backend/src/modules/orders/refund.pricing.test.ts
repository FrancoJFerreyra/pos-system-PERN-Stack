import { describe, expect, it } from "vitest";
import { calculateRefundShare } from "./refund.pricing.js";

describe("calculateRefundShare", () => {
  it("adds up to the line amount however the units are split", () => {
    const line = { amount: 100, quantity: 3 };

    const shares = [0, 1, 2].map((refunded) =>
      calculateRefundShare(line, refunded, 1),
    );

    expect(shares).toEqual([33, 34, 33]);
  });

  it("returns the whole amount when every unit is refunded at once", () => {
    expect(calculateRefundShare({ amount: 100, quantity: 3 }, 0, 3)).toBe(100);
  });

  it("rounds half up", () => {
    expect(calculateRefundShare({ amount: 5, quantity: 2 }, 0, 1)).toBe(3);
  });
});
