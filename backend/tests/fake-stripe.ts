import { randomUUID } from "node:crypto";
import Stripe from "stripe";

type RefundParams = { payment_intent: string; amount?: number };
type FakeRefund = { id: string; paymentIntentId: string; amount: number };

const intents = new Map<string, { amount: number; refunded: number }>();
const refundsByKey = new Map<string, FakeRefund>();
let refundsAreDown = false;

/** A card payment of `amount` cents that the fake Stripe reports as paid. */
export const paidCard = (amount: number) => {
  const paymentIntentId = `pi_${randomUUID().replaceAll("-", "")}`;
  intents.set(paymentIntentId, { amount, refunded: 0 });
  return { method: "CARD", amount, paymentIntentId };
};

/** The amounts the fake Stripe gave back for an intent, in order. */
export const refundedAmounts = (paymentIntentId: string) =>
  [...refundsByKey.values()]
    .filter((refund) => refund.paymentIntentId === paymentIntentId)
    .map(({ amount }) => amount);

/** Makes every refund fail as if Stripe could not be reached, until undone. */
export const setRefundsDown = (down: boolean) => {
  refundsAreDown = down;
};

/** Stands in for `@/lib/stripe.js`: `vi.mock("@/lib/stripe.js", () => fakeStripeModule)`. */
export const fakeStripeModule = {
  getStripe: () => ({
    paymentIntents: {
      retrieve: async (id: string) => {
        const intent = intents.get(id);
        // An intent nobody paid, as Stripe reports one the customer never confirmed.
        if (!intent) return { id, status: "requires_payment_method" };
        // Refunding leaves the intent as it was; only its charge tells.
        return {
          id,
          status: "succeeded",
          amount_received: intent.amount,
          currency: "eur",
          latest_charge: { amount_refunded: intent.refunded },
        };
      },
    },
    refunds: {
      create: async (
        { payment_intent, amount }: RefundParams,
        { idempotencyKey }: { idempotencyKey: string },
      ) => {
        if (refundsAreDown) {
          throw new Stripe.errors.StripeConnectionError({
            type: "api_error",
            message: "down",
          });
        }
        const repeated = refundsByKey.get(idempotencyKey);
        if (repeated) return { id: repeated.id, status: "succeeded" };

        const intent = intents.get(payment_intent)!;
        const given = amount ?? intent.amount - intent.refunded;
        intent.refunded += given;
        const id = `re_${randomUUID().replaceAll("-", "")}`;
        refundsByKey.set(idempotencyKey, {
          id,
          paymentIntentId: payment_intent,
          amount: given,
        });
        return { id, status: "succeeded" };
      },
    },
  }),
};
