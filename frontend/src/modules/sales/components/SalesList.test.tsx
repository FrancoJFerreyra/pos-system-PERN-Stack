import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import SalesList from "./SalesList";

vi.mock("@/shared/lib/apiClient", () => ({
  apiClient: { get: vi.fn() },
}));

const sale = (id: number, overrides = {}) => ({
  id,
  status: "PAID",
  subtotal: 100,
  taxTotal: 0,
  total: 100,
  refundedTotal: 0,
  netTotal: 100,
  syncedLateAt: null,
  createdAt: "2026-12-28T09:00:00.000Z",
  updatedAt: "2026-12-28T09:00:00.000Z",
  user: null,
  ...overrides,
});

/** Answers the list; the detail of a sale keeps loading. */
const respondWith = (...sales: ReturnType<typeof sale>[]) =>
  vi.mocked(apiClient.get).mockImplementation((url) =>
    url === "/api/orders"
      ? Promise.resolve({
          data: {
            data: sales,
            meta: { page: 1, pageSize: 20, pageCount: 1, total: sales.length },
          },
        })
      : new Promise(() => {}),
  );

/** Three pages of one sale, whose id is its page. */
const respondWithPages = () =>
  vi.mocked(apiClient.get).mockImplementation(async (_url, config) => {
    const { page } = config?.params as { page: number };
    return {
      data: {
        data: page <= 3 ? [sale(page)] : [],
        meta: { page, pageSize: 1, pageCount: 3, total: 3 },
      },
    };
  });

const renderList = (search = "") => {
  const router = createMemoryRouter(
    [{ path: "/sales", element: <SalesList params={{ status: "PAID" }} /> }],
    { initialEntries: [`/sales${search}`] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
};

const findSale = (id: number) =>
  screen.findByRole("button", { name: new RegExp(`^Sale #${id},`) });

const rowOf = async (id: number) => {
  const row = (await findSale(id)).closest("tr");
  if (!row) throw new Error(`Sale ${id} is not in a row`);
  return within(row);
};

describe("SalesList", () => {
  beforeEach(() => vi.clearAllMocks());

  it("heads every column", async () => {
    respondWith(sale(1));

    renderList();

    const headers = await screen.findAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Date",
      "Sold by",
      "Status",
      "Total",
    ]);
  });

  it("marks only the sales that reached the server after their register closed", async () => {
    respondWith(sale(1, { syncedLateAt: "2026-12-28T12:00:00.000Z" }), sale(2));

    renderList();

    expect((await rowOf(1)).getByText(/synced late/i)).toBeVisible();
    expect(
      (await rowOf(2)).queryByText(/synced late/i),
    ).not.toBeInTheDocument();
  });

  it("shows what was refunded and kept", async () => {
    respondWith(sale(1, { refundedTotal: 40, netTotal: 60 }));

    renderList();

    expect(
      (await rowOf(1)).getByText(/refunded .*0\.40.*0\.60/i),
    ).toBeVisible();
  });

  it("opens directly on the page of the URL", async () => {
    respondWithPages();

    renderList("?page=2");

    expect(await findSale(2)).toBeVisible();
    expect(apiClient.get).toHaveBeenCalledExactlyOnceWith("/api/orders", {
      params: { status: "PAID", populate: "user", page: 2 },
    });
  });

  it("follows the pagination to another page", async () => {
    respondWithPages();
    const { router, user } = renderList();

    await user.click(await screen.findByRole("link", { name: "Next page" }));

    expect(await findSale(2)).toBeVisible();
    expect(router.state.location.search).toBe("?page=2");
  });

  it("falls back to the last page when the URL asks for one past it", async () => {
    respondWithPages();

    const { router } = renderList("?page=9");

    expect(await findSale(3)).toBeVisible();
    expect(router.state.location.search).toBe("?page=3");
  });

  it("opens the detail of a sale from anywhere in its row", async () => {
    respondWith(sale(1));
    const { user } = renderList();

    await user.click((await rowOf(1)).getByText("Paid"));

    expect(await screen.findByRole("dialog")).toBeVisible();
  });

  it("opens the detail of a sale with the keyboard", async () => {
    respondWith(sale(1));
    const { user } = renderList();

    (await findSale(1)).focus();
    await user.keyboard("{Enter}");

    expect(await screen.findByRole("dialog")).toBeVisible();
  });
});
