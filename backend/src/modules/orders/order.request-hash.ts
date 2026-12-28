import { createHash } from "node:crypto";
import type { CreateOrderData } from "./order.types.js";

/**
 * Fingerprint of what a sale asks for, to tell a retry from a different sale
 * sent under the same `clientId`. Line and key order do not change it.
 */
export const hashOrderRequest = ({
  cashSessionId,
  chargedAt,
  lines,
  payments,
}: Pick<
  CreateOrderData,
  "cashSessionId" | "chargedAt" | "lines" | "payments"
>): string => {
  // Absent fields stay out of the JSON, so a sale that never had them hashes
  // as it did before they existed.
  const canonical = {
    cashSessionId,
    chargedAt: chargedAt?.toISOString(),
    lines: [...lines]
      .sort((a, b) => a.productId - b.productId)
      .map(({ productId, quantity, unitPrice }) => ({
        productId,
        quantity,
        unitPrice,
      })),
    payments: payments.map(({ method, amount, tendered, paymentIntentId }) => ({
      method,
      amount,
      tendered,
      paymentIntentId,
    })),
  };

  return createHash("sha256").update(JSON.stringify(canonical)).digest("hex");
};
