import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
vi.mock("@/lib/stripe.js", () => ({
  getStripe: () => ({ paymentIntents: { create } }),
}));

const { cardPaymentService } = await import("./card-payment.service.js");

describe("cardPaymentService.createIntent", () => {
  beforeEach(() => {
    create.mockReset();
    create.mockResolvedValue({ id: "pi_1", client_secret: "pi_1_secret" });
  });

  it("opens a card-only euro intent for the amount in cents", async () => {
    const intent = await cardPaymentService.createIntent(1250);

    expect(create).toHaveBeenCalledWith({
      amount: 1250,
      currency: "eur",
      allowed_payment_method_types: ["card"],
    });
    expect(intent).toEqual({
      paymentIntentId: "pi_1",
      clientSecret: "pi_1_secret",
    });
  });
});
