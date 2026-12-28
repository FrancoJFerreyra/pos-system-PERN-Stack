import { describe, expect, it } from "vitest";
import { splitCardRefund } from "./refund.cards.js";

const charge = (stripePaymentIntentId: string | null, amount: number) => ({
  stripePaymentIntentId,
  amount,
});

describe("splitCardRefund", () => {
  it("takes from each charge only what it has left", () => {
    const parts = splitCardRefund(
      150,
      [charge("pi_a", 100), charge("pi_b", 100)],
      [charge("pi_a", 30)],
    );

    expect(parts).toEqual([
      { paymentIntentId: "pi_a", amount: 70, alreadyRefunded: 30 },
      { paymentIntentId: "pi_b", amount: 80, alreadyRefunded: 0 },
    ]);
  });

  it("skips a charge already given back in full", () => {
    const parts = splitCardRefund(
      50,
      [charge("pi_a", 100), charge("pi_b", 100)],
      [charge("pi_a", 100)],
    );

    expect(parts).toEqual([
      { paymentIntentId: "pi_b", amount: 50, alreadyRefunded: 0 },
    ]);
  });

  it("leaves without a charge what was paid before Stripe", () => {
    expect(splitCardRefund(50, [charge(null, 100)], [])).toEqual([
      { amount: 50, alreadyRefunded: 0 },
    ]);
  });
});
