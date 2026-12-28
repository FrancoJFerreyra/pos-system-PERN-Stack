import { randomUUID } from "node:crypto";

const intents = new Map<string, number>();

/** A card payment of `amount` cents that the fake Stripe reports as paid. */
export const paidCard = (amount: number) => {
  const paymentIntentId = `pi_${randomUUID().replaceAll("-", "")}`;
  intents.set(paymentIntentId, amount);
  return { method: "CARD", amount, paymentIntentId };
};

/** Stands in for `@/lib/stripe.js`: `vi.mock("@/lib/stripe.js", () => fakeStripeModule)`. */
export const fakeStripeModule = {
  getStripe: () => ({
    paymentIntents: {
      retrieve: async (id: string) => {
        const amount = intents.get(id);
        // An intent nobody paid, as Stripe reports one the customer never confirmed.
        if (amount === undefined)
          return { id, status: "requires_payment_method" };
        return {
          id,
          status: "succeeded",
          amount_received: amount,
          currency: "eur",
        };
      },
    },
  }),
};
