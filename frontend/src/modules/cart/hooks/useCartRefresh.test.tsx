import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import { showErrorToast } from "@/shared/utils/toast.utils";
import { useCartStore } from "../store/cart.store";
import type { CartProduct } from "../types/cart";
import { useCartRefresh } from "./useCartRefresh";

vi.mock("@/shared/lib/apiClient", () => ({ apiClient: { get: vi.fn() } }));
vi.mock("@/shared/utils/toast.utils", () => ({ showErrorToast: vi.fn() }));

const coffee = { id: 1, name: "Coffee", price: 250, taxRate: 0 } as CartProduct;

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);

describe("useCartRefresh when the products cannot be fetched", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCartStore.getState().clear();
    useCartStore.getState().addItem(coffee);
  });

  it("stays quiet without an answer from the server, and keeps the cart", async () => {
    vi.mocked(apiClient.get).mockRejectedValue(new Error("Network Error"));
    const { result } = renderHook(() => useCartRefresh(), { wrapper });

    await result.current();

    expect(showErrorToast).not.toHaveBeenCalled();
    expect(useCartStore.getState().items).toHaveLength(1);
  });

  it("tells about an error the server did answer", async () => {
    vi.mocked(apiClient.get).mockRejectedValue({ response: { status: 500 } });
    const { result } = renderHook(() => useCartRefresh(), { wrapper });

    await result.current();

    expect(showErrorToast).toHaveBeenCalledTimes(1);
  });
});
