import { ValidationError } from "@/lib/errors.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
const retrieve = vi.fn();
vi.mock("@/lib/stripe.js", () => ({
  getStripe: () => ({ paymentIntents: { create, retrieve } }),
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

describe("cardPaymentService.assertPaid", () => {
  const paid = { status: "succeeded", amount_received: 500, currency: "eur" };

  beforeEach(() => retrieve.mockReset());

  it("accepts an intent paid in full in euros", async () => {
    retrieve.mockResolvedValue(paid);

    await expect(
      cardPaymentService.assertPaid("pi_1", 500),
    ).resolves.toBeUndefined();
    expect(retrieve).toHaveBeenCalledWith("pi_1");
  });

  it.each([
    ["unconfirmed", { status: "requires_payment_method" }],
    ["for another amount", { amount_received: 499 }],
    ["in another currency", { currency: "usd" }],
  ])("rejects an intent that is %s", async (_name, change) => {
    retrieve.mockResolvedValue({ ...paid, ...change });

    await expect(
      cardPaymentService.assertPaid("pi_1", 500),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
