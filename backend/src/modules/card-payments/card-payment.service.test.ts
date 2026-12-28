import Stripe from "stripe";
import { CardProviderError, ValidationError } from "@/lib/errors.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const create = vi.fn();
const retrieve = vi.fn();
const refund = vi.fn();
vi.mock("@/lib/stripe.js", () => ({
  getStripe: () => ({
    paymentIntents: { create, retrieve },
    refunds: { create: refund },
  }),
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

const paid = {
  status: "succeeded",
  amount_received: 500,
  currency: "eur",
  latest_charge: { amount_refunded: 0 },
};
const unknownIntent = new Stripe.errors.StripeInvalidRequestError({
  type: "invalid_request_error",
  message: "No such payment_intent",
});
const noAnswer = new Stripe.errors.StripeConnectionError({
  type: "api_error",
  message: "down",
});

describe("cardPaymentService.assertPaid", () => {
  beforeEach(() => retrieve.mockReset());

  it("accepts an intent paid in full in euros", async () => {
    retrieve.mockResolvedValue(paid);

    await expect(
      cardPaymentService.assertPaid("pi_1", 500),
    ).resolves.toBeUndefined();
    expect(retrieve).toHaveBeenCalledWith("pi_1", {
      expand: ["latest_charge"],
    });
  });

  it.each([
    ["unconfirmed", { status: "requires_payment_method" }],
    ["for another amount", { amount_received: 499 }],
    ["in another currency", { currency: "usd" }],
    ["already refunded", { latest_charge: { amount_refunded: 500 } }],
  ])("rejects an intent that is %s", async (_name, change) => {
    retrieve.mockResolvedValue({ ...paid, ...change });

    await expect(
      cardPaymentService.assertPaid("pi_1", 500),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("tells an intent Stripe does not know from Stripe not answering", async () => {
    retrieve.mockRejectedValueOnce(unknownIntent);
    await expect(
      cardPaymentService.assertPaid("pi_1", 500),
    ).rejects.toBeInstanceOf(ValidationError);

    vi.spyOn(console, "error").mockImplementationOnce(() => {});
    retrieve.mockRejectedValueOnce(noAnswer);
    await expect(
      cardPaymentService.assertPaid("pi_1", 500),
    ).rejects.toBeInstanceOf(CardProviderError);
  });
});

describe("cardPaymentService.release", () => {
  beforeEach(() => {
    retrieve.mockReset();
    refund.mockReset();
  });

  it("returns a whole charge", async () => {
    retrieve.mockResolvedValue(paid);
    refund.mockResolvedValue({ id: "re_1", status: "succeeded" });

    await cardPaymentService.release("pi_1");

    expect(refund).toHaveBeenCalledWith(
      { payment_intent: "pi_1" },
      { idempotencyKey: "release-pi_1" },
    );
  });

  it.each([
    ["was never paid", { status: "requires_payment_method" }],
    ["was already refunded", { latest_charge: { amount_refunded: 500 } }],
  ])("does nothing when the intent %s", async (_name, change) => {
    retrieve.mockResolvedValue({ ...paid, ...change });

    await cardPaymentService.release("pi_1");

    expect(refund).not.toHaveBeenCalled();
  });

  it("never passes for returned when Stripe refuses or the refund fails", async () => {
    retrieve.mockResolvedValue(paid);

    refund.mockRejectedValueOnce(unknownIntent);
    await expect(cardPaymentService.release("pi_1")).rejects.toBeInstanceOf(
      CardProviderError,
    );

    refund.mockResolvedValueOnce({ id: "re_1", status: "failed" });
    await expect(cardPaymentService.release("pi_1")).rejects.toBeInstanceOf(
      CardProviderError,
    );
  });

  it("does nothing for an intent Stripe does not know", async () => {
    retrieve.mockRejectedValue(unknownIntent);

    await cardPaymentService.release("pi_1");

    expect(refund).not.toHaveBeenCalled();
  });
});

describe("cardPaymentService.refund", () => {
  const data = { paymentIntentId: "pi_1", alreadyRefunded: 100, amount: 50 };

  beforeEach(() => refund.mockReset());

  it("names the refund after its starting point, so a retry is the same one", async () => {
    refund.mockResolvedValue({ id: "re_1", status: "succeeded" });

    await expect(cardPaymentService.refund(data)).resolves.toBe("re_1");
    expect(refund).toHaveBeenCalledWith(
      { payment_intent: "pi_1", amount: 50 },
      expect.objectContaining({ idempotencyKey: "refund-pi_1-100-50" }),
    );
  });

  it("throws ValidationError when Stripe refuses or the refund fails", async () => {
    refund.mockRejectedValueOnce(unknownIntent);
    await expect(cardPaymentService.refund(data)).rejects.toBeInstanceOf(
      ValidationError,
    );

    refund.mockResolvedValueOnce({ id: "re_1", status: "failed" });
    await expect(cardPaymentService.refund(data)).rejects.toBeInstanceOf(
      ValidationError,
    );
  });
});
