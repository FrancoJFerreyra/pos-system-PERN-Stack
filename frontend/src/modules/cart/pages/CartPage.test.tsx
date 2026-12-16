import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import { showErrorToast } from "@/shared/utils/toast.utils";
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

const sentBody = (call: number) =>
  vi.mocked(apiClient.post).mock.calls[call][1] as { clientId: string };

describe("CartPage charging", () => {
  beforeEach(() => {
    vi.clearAllMocks();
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

  it("sends the same clientId when a failed charge is retried", async () => {
    const user = userEvent.setup();
    vi.mocked(apiClient.post).mockRejectedValue(new Error("Network Error"));
    renderPage();

    await charge(user);
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await charge(user);

    expect(sentBody(0).clientId).toBe(useCartStore.getState().saleId);
    expect(sentBody(1).clientId).toBe(sentBody(0).clientId);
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
