import { describe, expect, it } from "vitest";
import { createOrderSchema, getAllOrderQuerySchema } from "./order.schemas.js";

const clientId = "7b1c2f0e-3a4d-4c8e-9f21-0d5b6a7c8e90";

describe("createOrderSchema", () => {
  it("accepts lines and coerces numeric strings", () => {
    const result = createOrderSchema.parse({
      clientId,
      lines: [{ productId: "1", quantity: "2" }],
      payments: [{ method: "CARD", amount: 100 }],
    });

    expect(result.lines).toEqual([{ productId: 1, quantity: 2 }]);
  });

  it.each([undefined, "not-a-uuid"])("rejects the clientId %s", (value) => {
    const result = createOrderSchema.safeParse({
      clientId: value,
      lines: [{ productId: 1, quantity: 1 }],
      payments: [{ method: "CARD", amount: 100 }],
    });

    expect(result.success).toBe(false);
  });

  it.each([
    ["no lines", { lines: [] }],
    ["zero quantity", { lines: [{ productId: 1, quantity: 0 }] }],
    ["fractional quantity", { lines: [{ productId: 1, quantity: 1.5 }] }],
    [
      "repeated product",
      {
        lines: [
          { productId: 1, quantity: 1 },
          { productId: 1, quantity: 2 },
        ],
      },
    ],
  ])("rejects %s", (_name, body) => {
    const payments = [{ method: "CARD", amount: 100 }];

    expect(
      createOrderSchema.safeParse({ clientId, payments, ...body }).success,
    ).toBe(false);
  });
});

describe("getAllOrderQuerySchema", () => {
  it("rejects an unknown status", () => {
    expect(getAllOrderQuerySchema.safeParse({ status: "DONE" }).success).toBe(
      false,
    );
  });
});
