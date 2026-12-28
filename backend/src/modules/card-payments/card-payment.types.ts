export type CreateIntentData = { amount: number };

export type CardIntent = { paymentIntentId: string; clientSecret: string };

export type CardRefundData = {
  paymentIntentId: string;
  /** Cents given back before this refund. */
  alreadyRefunded: number;
  amount: number;
};
