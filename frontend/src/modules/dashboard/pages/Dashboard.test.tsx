import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import type { Permission } from "@/shared/types/auth";
import type { RevenueReport, SalesReport } from "../types/report";
import Dashboard from "./Dashboard";

// jsdom has no layout to draw a chart in; the tables carry the same figures.
vi.mock("@/shared/components/bar-chart/BarChart", () => ({
  default: () => null,
}));

const sales: SalesReport = {
  topProducts: [
    { name: "Bread", quantity: 7 },
    { name: "Milk", quantity: 3 },
  ],
  byDay: [
    { day: 1, count: 4 },
    { day: 2, count: 2 },
  ],
  byHour: [
    { hour: 9, count: 5 },
    { hour: 10, count: 1 },
  ],
};
const revenue: RevenueReport = {
  today: { total: -500, byHour: [{ hour: 9, amount: -500 }] },
  month: { total: 12345, byDay: [{ day: 1, amount: 12345 }] },
};

let requests: { url?: string; params: unknown }[];
let reports: Record<string, unknown>;

const renderFor = (permissions: Permission[]) => {
  useAuthStore.setState({
    status: "authenticated",
    user: {
      id: 1,
      username: "ana",
      email: "ana@example.com",
      name: "Ana",
      lastname: "Diaz",
      role: "CASHIER",
      permissions,
    },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Dashboard />
    </QueryClientProvider>,
  );
};

const rowsOf = async (title: string) =>
  within(await screen.findByRole("table", { name: title }))
    .getAllByRole("row")
    .slice(1)
    .map((row) => row.textContent);

beforeEach(() => {
  requests = [];
  reports = { "/api/reports/sales": sales, "/api/reports/revenue": revenue };
  apiClient.defaults.adapter = async (config) => {
    requests.push({ url: config.url, params: config.params });
    const data = reports[config.url ?? ""];
    if (!data) throw new Error("Network Error");
    return {
      config,
      status: 200,
      statusText: "OK",
      headers: {},
      data: { data },
    };
  };
});

describe("Dashboard", () => {
  it("charts units and counts with orders:view, without asking for money", async () => {
    renderFor(["orders:view"]);

    expect(await rowsOf("Top 5 products this month")).toEqual([
      "Bread7",
      "Milk3",
    ]);
    expect(await rowsOf("Sales this month")).toEqual(["014", "022"]);
    expect(await rowsOf("Sales by hour of the day this month")).toEqual([
      "09:005",
      "10:001",
    ]);
    expect(screen.getByText("6")).toBeInTheDocument();
    expect(requests).toEqual([
      {
        url: "/api/reports/sales",
        params: { timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone },
      },
    ]);
  });

  it("adds the money with reports:view, a day of refunds included", async () => {
    renderFor(["orders:view", "reports:view"]);

    expect(await rowsOf("Money taken today")).toEqual(["09:00€ -5.00"]);
    expect(await rowsOf("Money taken this month")).toEqual(["01€ 123.45"]);
  });

  it("asks for nothing without either permission", () => {
    renderFor([]);

    expect(
      screen.getByRole("heading", { name: "Dashboard" }),
    ).toBeInTheDocument();
    expect(requests).toEqual([]);
  });

  it("says when there are no sales yet", async () => {
    reports["/api/reports/sales"] = {
      topProducts: [],
      byDay: [{ day: 1, count: 0 }],
      byHour: [{ hour: 0, count: 0 }],
    };
    renderFor(["orders:view"]);

    expect(await screen.findAllByText("No sales yet")).toHaveLength(3);
  });

  it("says when the charts could not be loaded", async () => {
    reports = {};
    renderFor(["orders:view"]);

    expect(
      await screen.findByText("Could not load the charts"),
    ).toBeInTheDocument();
  });
});
