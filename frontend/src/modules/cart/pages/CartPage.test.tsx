import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import type { AuthUser } from "@/shared/types/auth";
import { listQueuedSales } from "../offline/sale-queue";
import { useCartStore } from "../store/cart.store";
import type { CartProduct } from "../types/cart";
import CartPage from "./CartPage";

vi.mock("@/shared/lib/apiClient", () => ({
  apiClient: { get: vi.fn(), post: vi.fn() },
}));
vi.mock("@/shared/utils/toast.utils", () => ({
  showErrorToast: vi.fn(),
  showSuccessToast: vi.fn(),
}));
vi.mock("../components/CardPaymentStep", () => ({
  default: ({ onPaid }: { onPaid: (paymentIntentId: string) => void }) => (
    <button onClick={() => onPaid("pi_1")}>Pay by card</button>
  ),
}));
vi.mock("../hooks/useCartRefresh", () => {
  const refresh = () => Promise.resolve();
  return { useCartRefresh: () => refresh };
});

const coffee = { id: 1, name: "Coffee", price: 250, taxRate: 0 } as CartProduct;

const failWith = (status: number, name: string) => ({
  response: { status, data: { name, code: status, message: name } },
});

const charge = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.click(await screen.findByRole("button", { name: "Charge" }));
  await user.type(
    screen.getByRole("spinbutton", { name: /cash received/i }),
    "3",
  );
  const buttons = screen.getAllByRole("button", { name: "Charge" });
  await user.click(buttons[buttons.length - 1]);
};

const cashier = { id: 7 } as AuthUser;

const sentBody = (call: number) =>
  vi.mocked(apiClient.post).mock.calls[call][1] as {
    clientId: string;
    lines: { productId: number; quantity: number }[];
    payments: unknown[];
  };

describe("CartPage charging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.indexedDB = new IDBFactory();
    useAuthStore.setState({ status: "authenticated", user: cashier });
    useCartStore.getState().clear();
    useCartStore.getState().addItem(coffee);
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        data: [{ id: 1 }],
        meta: { page: 1, pageSize: 20, pageCount: 1, total: 1 },
      },
    });
  });

  const renderPage = () =>
    render(
      <QueryClientProvider client={new QueryClient()}>
        <CartPage />
      </QueryClientProvider>,
    );

  it("sends the same clientId when a rejected charge is retried", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValue(failWith(500, "Error"));
    renderPage();

    await charge(user);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await charge(user);

    expect(sentBody(0).clientId).toBe(useCartStore.getState().saleId);
    expect(sentBody(1).clientId).toBe(sentBody(0).clientId);
  });

  describe("without a connection", () => {
    it("queues the sale with who charged it, where and when, and empties the cart", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.post).mockRejectedValue(new Error("Network Error"));
      const { saleId } = useCartStore.getState();
      renderPage();

      await charge(user);

      await vi.waitFor(async () =>
        expect(await listQueuedSales()).toEqual([
          {
            clientId: saleId,
            userId: 7,
            cashSessionId: 1,
            chargedAt: expect.stringMatching(/^\d{4}-\d{2}-\d{2}T/),
            // What the customer was shown, which the online request never sends.
            lines: sentBody(0).lines.map((line) => ({
              ...line,
              unitPrice: coffee.price,
            })),
            payments: sentBody(0).payments,
          },
        ]),
      );
      expect(useCartStore.getState().items).toEqual([]);
      expect(showSuccessToast).toHaveBeenCalledWith(
        expect.stringMatching(/will be sent/i),
      );
      // The dialog stays mounted until its exit animation ends.
      await vi.waitFor(() =>
        expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
      );
    });

    it("keeps the cart and says so when the sale cannot be queued either", async () => {
      const user = userEvent.setup();
      vi.mocked(apiClient.post).mockRejectedValue(new Error("Network Error"));
      globalThis.indexedDB = undefined as unknown as IDBFactory;
      renderPage();

      await charge(user);

      await vi.waitFor(() =>
        expect(showErrorToast).toHaveBeenCalledWith(
          expect.stringMatching(/was not registered/i),
        ),
      );
      expect(useCartStore.getState().items).toHaveLength(1);
      expect(showSuccessToast).not.toHaveBeenCalled();
    });
  });

  it("does not queue a sale the server answered", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValue(
      failWith(400, "ValidationError"),
    );
    renderPage();

    await charge(user);

    await vi.waitFor(() => expect(showErrorToast).toHaveBeenCalled());
    expect(await listQueuedSales()).toEqual([]);
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  describe("once the card was charged", () => {
    const chargeByCard = async (user: ReturnType<typeof userEvent.setup>) => {
      await user.click(await screen.findByRole("button", { name: "Charge" }));
      // Pasted: typing decimals at zero delay races with the field's caret.
      await user.click(screen.getByRole("spinbutton", { name: "Card" }));
      await user.paste("2.50");
      const buttons = screen.getAllByRole("button", { name: "Charge" });
      await user.click(buttons[buttons.length - 1]);
      await user.click(screen.getByRole("button", { name: "Pay by card" }));
    };

    it.each([500, 503, 429, 401, 403])(
      "queues the sale when the server answers %s, which returns no money",
      async (status) => {
        const user = userEvent.setup();
        vi.mocked(apiClient.post).mockRejectedValue(failWith(status, "Error"));
        renderPage();

        await chargeByCard(user);

        await vi.waitFor(async () =>
          expect(await listQueuedSales()).toEqual([
            expect.objectContaining({
              payments: [
                { method: "CARD", amount: 250, paymentIntentId: "pi_1" },
              ],
            }),
          ]),
        );
        expect(useCartStore.getState().items).toEqual([]);
        expect(showErrorToast).not.toHaveBeenCalled();
      },
    );

    it.each([
      [400, "ValidationError"],
      [404, "ResourceNotFoundError"],
      [409, "ConflictError"],
    ])(
      "says the money was returned when the sale is refused with %s",
      async (status, name) => {
        const user = userEvent.setup();
        vi.mocked(apiClient.post).mockRejectedValue(failWith(status, name));
        renderPage();

        await chargeByCard(user);

        await vi.waitFor(() =>
          expect(showErrorToast).toHaveBeenCalledWith(
            expect.stringMatching(/card payment was returned/i),
          ),
        );
        expect(await listQueuedSales()).toEqual([]);
        expect(useCartStore.getState().items).toHaveLength(1);
        // The intent is spent: charging again has to start a new one.
        await vi.waitFor(() =>
          expect(
            screen.queryByRole("button", { name: "Pay by card" }),
          ).not.toBeInTheDocument(),
        );
      },
    );
  });

  it.each([
    ["DuplicateSaleError", /already charged/i],
    ["ConflictError", /register is closed/i],
  ])("explains a %s", async (name, message) => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValue(failWith(409, name));
    renderPage();

    await charge(user);

    await vi.waitFor(() =>
      expect(showErrorToast).toHaveBeenCalledWith(
        expect.stringMatching(message),
      ),
    );
  });
});
