import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import SalesList from "./SalesList";

vi.mock("@/shared/lib/apiClient", () => ({
  apiClient: { get: vi.fn() },
}));

const sale = (id: number, syncedLateAt: string | null) => ({
  id,
  status: "PAID",
  subtotal: 100,
  taxTotal: 0,
  total: 100,
  refundedTotal: 0,
  netTotal: 100,
  syncedLateAt,
  createdAt: "2026-12-28T09:00:00.000Z",
  updatedAt: "2026-12-28T09:00:00.000Z",
  user: null,
});

const respondWith = (...sales: ReturnType<typeof sale>[]) =>
  vi.mocked(apiClient.get).mockResolvedValue({
    data: {
      data: sales,
      meta: { page: 1, pageSize: 20, pageCount: 1, total: sales.length },
    },
  });

const renderList = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SalesList params={{}} />
    </QueryClientProvider>,
  );

describe("SalesList", () => {
  beforeEach(() => vi.clearAllMocks());

  it("marks only the sales that reached the server after their register closed", async () => {
    respondWith(sale(1, "2026-12-28T12:00:00.000Z"), sale(2, null));

    renderList();

    const [late, onTime] = await screen.findAllByRole("button");
    expect(late).toHaveTextContent(/synced late/i);
    expect(onTime).not.toHaveTextContent(/synced late/i);
  });
});
