import { describe, expect, it } from "vitest";
import { refundTotal } from "./refund.utils";

const line = {
  orderLineId: 1,
  productName: "Bread",
  quantity: 3,
  refundedQuantity: 0,
  lineSubtotal: 100,
  lineTax: 0,
};

describe("refundTotal", () => {
  // Same cases as the API: it rejects payments that do not add up to its own.
  it.each([
    [0, 1, 33],
    [1, 1, 34],
    [2, 1, 33],
    [0, 3, 100],
  ])("after %i refunded, %i more units are %i", (refunded, units, total) => {
    const remaining = {
      ...line,
      quantity: 3 - refunded,
      refundedQuantity: refunded,
    };

    expect(refundTotal([remaining], { 1: units })).toBe(total);
  });
});
