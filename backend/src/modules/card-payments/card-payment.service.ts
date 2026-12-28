import Stripe from "stripe";
import { CardProviderError, ValidationError } from "@/lib/errors.js";
import { getStripe } from "@/lib/stripe.js";
import type { CardIntent, CardRefundData } from "./card-payment.types.js";

/** Refunds run while a sale is locked, so a slow answer has to give up soon. */
const REFUND_TIMEOUT_MS = 4000;

/**
 * Runs a Stripe call. A request Stripe refuses becomes `onRefused`; anything
 * else it fails with means "try later", so the caller can retry.
 */
const askStripe = async <T>(
  call: (stripe: Stripe) => Promise<T>,
  onRefused: Error,
): Promise<T> => {
  const stripe = getStripe();
  try {
    return await call(stripe);
  } catch (error) {
    if (error instanceof Stripe.errors.StripeInvalidRequestError) {
      throw onRefused;
    }
    if (error instanceof Stripe.errors.StripeError) {
      console.error("Stripe call failed:", error);
      throw new CardProviderError();
    }
    throw error;
  }
};

/** Asks Stripe for a refund; one that ends up failed counts as refused. */
const createRefund = async (
  params: Stripe.RefundCreateParams,
  options: Stripe.RequestOptions,
  onRefused: Error,
) => {
  const refund = await askStripe(
    (stripe) => stripe.refunds.create(params, options),
    onRefused,
  );
  if (refund.status === "failed" || refund.status === "canceled") {
    throw onRefused;
  }
  return refund.id;
};

/** What Stripe holds for an intent. */
const readIntent = async (paymentIntentId: string) => {
  const unknown = new ValidationError(
    `The card payment ${paymentIntentId} does not exist.`,
  );
  const intent = await askStripe(
    (stripe) =>
      stripe.paymentIntents.retrieve(paymentIntentId, {
        expand: ["latest_charge"],
      }),
    unknown,
  );
  // A refunded intent still says `succeeded`: only its charge tells.
  const charge = intent.latest_charge;
  const refunded =
    typeof charge === "object" && charge ? charge.amount_refunded : 0;
  return {
    isPaid: intent.status === "succeeded",
    amount: intent.amount_received,
    currency: intent.currency,
    refunded,
  };
};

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

  /** Throws unless Stripe still holds `amount` cents, in euros, for the intent. */
  async assertPaid(paymentIntentId: string, amount: number) {
    const intent = await readIntent(paymentIntentId);
    if (
      !intent.isPaid ||
      intent.amount !== amount ||
      intent.currency !== "eur" ||
      intent.refunded > 0
    ) {
      throw new ValidationError(
        `The card payment ${paymentIntentId} was not completed for ${amount}.`,
      );
    }
  },

  /**
   * Gives back a whole charge no sale was stored for; does nothing if there is
   * none. Any failure is a `CardProviderError`, so it never reads as returned.
   */
  async release(paymentIntentId: string) {
    try {
      const intent = await readIntent(paymentIntentId);
      if (!intent.isPaid || intent.refunded > 0) return;
    } catch (error) {
      if (error instanceof ValidationError) return;
      throw error;
    }
    await createRefund(
      { payment_intent: paymentIntentId },
      { idempotencyKey: `release-${paymentIntentId}` },
      new CardProviderError(),
    );
  },

  /**
   * Gives back part of a charge and returns the id of the Stripe refund. Asked
   * again for the same amount from the same starting point, Stripe answers with
   * the refund it already made, so a refund that was not saved is not repeated.
   */
  async refund({ paymentIntentId, alreadyRefunded, amount }: CardRefundData) {
    return createRefund(
      { payment_intent: paymentIntentId, amount },
      {
        idempotencyKey: `refund-${paymentIntentId}-${alreadyRefunded}-${amount}`,
        timeout: REFUND_TIMEOUT_MS,
        maxNetworkRetries: 0,
      },
      new ValidationError(
        `Stripe refused to refund the card payment ${paymentIntentId}.`,
      ),
    );
  },
};
