import { ValidationError } from "@/lib/errors.js";
import { getStripe } from "@/lib/stripe.js";
import type { CardIntent } from "./card-payment.types.js";

export const cardPaymentService = {
  /** Opens a card charge of `amount` cents; the browser confirms it with the secret. */
  async createIntent(amount: number): Promise<CardIntent> {
    const intent = await getStripe().paymentIntents.create({
      amount,
      currency: "eur",
      allowed_payment_method_types: ["card"],
    });
    // Present whenever the intent is created server side, without `confirm`.
    return { paymentIntentId: intent.id, clientSecret: intent.client_secret! };
  },

  /** Throws unless Stripe says the intent was paid in full, in euros, for `amount` cents. */
  async assertPaid(paymentIntentId: string, amount: number) {
    const intent = await getStripe().paymentIntents.retrieve(paymentIntentId);
    if (
      intent.status !== "succeeded" ||
      intent.amount_received !== amount ||
      intent.currency !== "eur"
    ) {
      throw new ValidationError(
        `The card payment ${paymentIntentId} was not completed for ${amount}.`,
      );
    }
  },
};
