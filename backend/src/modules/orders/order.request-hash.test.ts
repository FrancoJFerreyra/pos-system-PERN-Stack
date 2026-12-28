import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import { hashOrderRequest } from "./order.request-hash.js";
import type { CreateOrderData } from "./order.types.js";

const request: CreateOrderData = {
  lines: [
    { productId: 1, quantity: 2 },
    { productId: 2, quantity: 1 },
  ],
  payments: [{ method: "CASH", amount: 500, tendered: 1000 }],
};

describe("hashOrderRequest", () => {
  it("ignores the order of the lines", () => {
    const reordered = { ...request, lines: [...request.lines].reverse() };

    expect(hashOrderRequest(reordered)).toBe(hashOrderRequest(request));
  });

  it("ignores the order of the keys", () => {
    const rekeyed: CreateOrderData = {
      payments: [{ tendered: 1000, amount: 500, method: "CASH" }],
      lines: [
        { quantity: 2, productId: 1 },
        { quantity: 1, productId: 2 },
      ],
    };

    expect(hashOrderRequest(rekeyed)).toBe(hashOrderRequest(request));
  });

  it.each<[string, Partial<CreateOrderData>]>([
    [
      "a quantity",
      {
        lines: [
          { productId: 1, quantity: 3 },
          { productId: 2, quantity: 1 },
        ],
      },
    ],
    [
      "a product",
      {
        lines: [
          { productId: 1, quantity: 2 },
          { productId: 3, quantity: 1 },
        ],
      },
    ],
    ["the payment method", { payments: [{ method: "CARD", amount: 500 }] }],
    [
      "the cash tendered",
      { payments: [{ method: "CASH", amount: 500, tendered: 500 }] },
    ],
  ])("changes with %s", (_name, change) => {
    expect(hashOrderRequest({ ...request, ...change })).not.toBe(
      hashOrderRequest(request),
    );
  });

  // Sales stored before the offline fields existed are retried with the hash
  // they were stored under.
  it("hashes a sale without the offline fields as it always did", () => {
    const legacy = createHash("sha256")
      .update(
        JSON.stringify({
          lines: [
            { productId: 1, quantity: 2 },
            { productId: 2, quantity: 1 },
          ],
          payments: [{ method: "CASH", amount: 500, tendered: 1000 }],
        }),
      )
      .digest("hex");

    expect(hashOrderRequest(request)).toBe(legacy);
  });

  it.each([
    ["session", { cashSessionId: 7 }],
    ["time", { chargedAt: new Date("2026-12-28T09:00:00Z") }],
    [
      "price",
      {
        lines: [
          { productId: 1, quantity: 2, unitPrice: 90 },
          { productId: 2, quantity: 1 },
        ],
      },
    ],
  ])("changes with the offline %s", (_, change) => {
    expect(hashOrderRequest({ ...request, ...change })).not.toBe(
      hashOrderRequest(request),
    );
  });
});
