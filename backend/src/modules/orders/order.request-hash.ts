import { createHash } from "node:crypto";
import type { CreateOrderData } from "./order.types.js";

/**
 * Fingerprint of what a sale asks for, to tell a retry from a different sale
 * sent under the same `clientId`. Line and key order do not change it.
 */
export const hashOrderRequest = ({
  lines,
  payments,
}: Pick<CreateOrderData, "lines" | "payments">): string => {
  const canonical = {
    lines: [...lines]
      .sort((a, b) => a.productId - b.productId)
      .map(({ productId, quantity }) => ({ productId, quantity })),
    payments: payments.map(({ method, amount, tendered }) => ({
      method,
      amount,
      tendered,
    })),
  };

  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
};
