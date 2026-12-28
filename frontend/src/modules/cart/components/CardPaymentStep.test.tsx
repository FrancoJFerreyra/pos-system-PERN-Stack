import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import CardPaymentStep from "./CardPaymentStep";

const confirmPayment = vi.hoisted(() => vi.fn());
const paymentElement = vi.hoisted(() => vi.fn());

vi.mock("../lib/stripe", () => ({ stripePromise: Promise.resolve({}) }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  PaymentElement: (props: object) => {
    paymentElement(props);
    return <div>card fields</div>;
  },
  useStripe: () => ({ confirmPayment }),
  useElements: () => ({}),
}));
vi.mock("@/shared/lib/apiClient", () => ({ apiClient: { post: vi.fn() } }));

const post = vi.mocked(apiClient.post);

const renderStep = (onPaid = vi.fn(), onBack = vi.fn()) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <CardPaymentStep amount={1250} onPaid={onPaid} onBack={onBack} />
    </QueryClientProvider>,
  );
  return { onPaid, onBack };
};

describe("CardPaymentStep", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    post.mockResolvedValue({
      data: { data: { paymentIntentId: "pi_1", clientSecret: "pi_1_secret" } },
    });
  });

  it("opens one intent for the card amount and reports the paid intent", async () => {
    confirmPayment.mockResolvedValue({
      paymentIntent: { id: "pi_1", status: "succeeded" },
    });
    const { onPaid } = renderStep();

    await userEvent.click(
      await screen.findByRole("button", { name: "Pay by card" }),
    );

    expect(post).toHaveBeenCalledTimes(1);
    expect(post).toHaveBeenCalledWith("/api/card-payments/intents", {
      amount: 1250,
    });
    expect(onPaid).toHaveBeenCalledWith("pi_1");
  });

  it("does not offer to save the customer's details on the cashier's screen", async () => {
    renderStep();

    await screen.findByText("card fields");

    expect(paymentElement).toHaveBeenCalledWith({
      options: { wallets: { link: "never" } },
    });
  });

  it("shows the decline and does not report a payment", async () => {
    confirmPayment.mockResolvedValue({
      error: { message: "Your card was declined." },
    });
    const { onPaid } = renderStep();

    await userEvent.click(
      await screen.findByRole("button", { name: "Pay by card" }),
    );

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Your card was declined.",
    );
    expect(onPaid).not.toHaveBeenCalled();
  });

  it("explains when the intent cannot be opened and lets the cashier go back", async () => {
    post.mockRejectedValue(new Error("offline"));
    const { onBack } = renderStep();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The card payment could not be started",
    );
    await userEvent.click(screen.getByRole("button", { name: "Back" }));
    expect(onBack).toHaveBeenCalled();
  });
});
