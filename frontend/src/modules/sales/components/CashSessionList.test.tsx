import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import CashSessionList from "./CashSessionList";

vi.mock("@/shared/lib/apiClient", () => ({
  apiClient: { get: vi.fn() },
}));

const ANA = { id: 1, username: "ana", name: "Ana", lastname: "Diaz" };

const CLOSED_SESSION = {
  id: 7,
  status: "CLOSED",
  openingFloat: 100,
  openedAt: "2026-12-28T09:00:00.000Z",
  closedAt: "2026-12-28T17:00:00.000Z",
  countedCash: 50,
  expectedCash: 100,
  difference: -50,
  openedBy: ANA,
  closedBy: null,
};

const renderList = () => {
  const router = createMemoryRouter(
    [
      { path: "/history", element: <CashSessionList params={{}} /> },
      { path: "/history/:id", element: null },
    ],
    { initialEntries: ["/history?status=CLOSED&page=2"] },
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { router, user: userEvent.setup() };
};

describe("CashSessionList", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(apiClient.get).mockResolvedValue({
      data: {
        data: [CLOSED_SESSION],
        meta: { page: 2, pageSize: 1, pageCount: 2, total: 2 },
      },
    });
  });

  it("shows who opened and closed each session and its difference", async () => {
    renderList();

    const headers = await screen.findAllByRole("columnheader");
    expect(headers.map((header) => header.textContent)).toEqual([
      "Opened",
      "Closed",
      "Status",
      "Difference",
    ]);
    expect(screen.getByRole("cell", { name: /ana/i })).toBeVisible();
    expect(screen.getByRole("cell", { name: /no user/i })).toBeVisible();
    expect(screen.getByRole("cell", { name: /0\.50/ })).toBeVisible();
  });

  it("links to a session, and going back keeps the page and the filters", async () => {
    const { router, user } = renderList();

    await user.click(
      await screen.findByRole("link", { name: /^cash session #7,/i }),
    );
    expect(router.state.location.pathname).toBe("/history/7");

    await router.navigate(-1);
    expect(router.state.location.search).toBe("?status=CLOSED&page=2");
  });

  it("opens a session from anywhere in its row", async () => {
    const { router, user } = renderList();

    await user.click(await screen.findByRole("cell", { name: /0\.50/ }));

    expect(router.state.location.pathname).toBe("/history/7");
  });
});
