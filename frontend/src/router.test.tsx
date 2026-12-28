import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { RouterProvider } from "react-router/dom";
import { beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import type { Permission } from "@/shared/types/auth";
import router from "./router";

const signInWith = (permissions: Permission[]) =>
  useAuthStore.setState({
    status: "authenticated",
    user: {
      id: 1,
      username: "ana",
      email: "ana@example.com",
      name: "Ana",
      lastname: "Diaz",
      role: "MANAGER",
      permissions,
    },
  });

const visit = async (path: string) => {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  await act(() => router.navigate(path));
};

const cashHistoryButton = () =>
  screen.queryByRole("button", { name: "Cash history" });

// Every list comes back empty: these tests are about who gets where. The
// dashboard reports are not lists, so they fail and it shows no charts.
beforeEach(() => {
  apiClient.defaults.adapter = async (config) => {
    if (config.url?.startsWith("/api/reports/")) throw new Error("No reports");
    return {
      config,
      status: 200,
      statusText: "OK",
      headers: {},
      data: {
        data: [],
        meta: { page: 1, pageSize: 20, pageCount: 0, total: 0 },
      },
    };
  };
});

describe("cash history", () => {
  it("is not an entry of the sidebar", async () => {
    signInWith(["orders:view", "cash:view"]);

    await visit("/");

    expect(screen.getByRole("link", { name: "Sales" })).toBeInTheDocument();
    const targets = screen
      .getAllByRole("link")
      .map((link) => link.getAttribute("href"));
    expect(targets).not.toContain("/sales/cash-history");
  });

  it("is reached from the sales screen", async () => {
    signInWith(["orders:view", "cash:view"]);

    await visit("/sales");
    await userEvent.click(screen.getByRole("button", { name: "Cash history" }));

    expect(router.state.location.pathname).toBe("/sales/cash-history");
  });

  it("is not offered on the sales screen without the cash permission", async () => {
    signInWith(["orders:view"]);

    await visit("/sales");

    expect(cashHistoryButton()).not.toBeInTheDocument();
  });

  it.each<[Permission, string]>([
    ["cash:view", "/sales/cash-history"],
    ["cash:view", "/sales/cash-history/1"],
    ["orders:view", "/sales/cash-history"],
    ["orders:view", "/sales/cash-history/1"],
  ])("sends a role with only %s home from %s", async (permission, path) => {
    signInWith([permission]);

    await visit(path);

    expect(router.state.location.pathname).toBe("/");
  });

  it.each(["/sales/cash-history", "/sales/cash-history/1"])(
    "opens %s with both permissions",
    async (path) => {
      signInWith(["orders:view", "cash:view"]);

      await visit(path);

      expect(router.state.location.pathname).toBe(path);
    },
  );
});

describe("sidebar", () => {
  it("lists the cart right below the dashboard", async () => {
    signInWith(["orders:view", "orders:manage", "products:view", "cash:view"]);

    await visit("/");

    const links = screen.getAllByRole("link").map((link) => link.textContent);
    expect(links.slice(0, 4)).toEqual([
      "Dashboard",
      "Cart",
      "Cash register",
      "Sales",
    ]);
  });
});
