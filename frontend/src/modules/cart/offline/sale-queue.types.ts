import type { PaymentRequest } from "../types/order";

/** A sale charged while offline, waiting to be sent to the server. */
export type QueuedSale = {
  /** Names the sale on the server too, so sending it twice stores it once. */
  clientId: string;
  /** Who charged it: only that cashier may send it. */
  userId: number;
  /** The register that was open when it was charged. */
  cashSessionId: number;
  /** ISO instant of the charge, not of the sync. */
  chargedAt: string;
  lines: { productId: number; quantity: number }[];
  payments: PaymentRequest[];
  /**
   * Why the server refused it. A refused sale is kept for someone to resolve
   * and is never sent again by itself.
   */
  rejection?: string;
};
