import Stripe from "stripe";

let client: Stripe | undefined;

/**
 * The shared Stripe client. Only test keys are accepted: this project charges
 * no real cards, so a live key in the environment is a configuration mistake.
 */
export function getStripe() {
  if (client) return client;
  const key = process.env.STRIPE_SECRET_KEY ?? "";
  if (!key.startsWith("sk_test_")) {
    throw new Error("STRIPE_SECRET_KEY must be a Stripe test key (sk_test_…).");
  }
  client = new Stripe(key);
  return client;
}
