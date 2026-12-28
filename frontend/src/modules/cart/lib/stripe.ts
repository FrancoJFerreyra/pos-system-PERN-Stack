import { loadStripe } from "@stripe/stripe-js";

const publishableKey = import.meta.env.VITE_STRIPE_PUBLISHABLE_KEY as
  string | undefined;

/** `null` when the publishable test key is not configured: cards cannot be taken. */
export const stripePromise = publishableKey ? loadStripe(publishableKey) : null;
