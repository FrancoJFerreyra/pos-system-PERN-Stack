import { act, renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter, useLocation } from "react-router";
import { describe, expect, it } from "vitest";
import { useHistoryFilters } from "./useHistoryFilters";

const STATUSES = ["PAID", "VOIDED"] as const;

const renderFilters = (search = "") =>
  renderHook(
    () => ({
      filters: useHistoryFilters(STATUSES),
      search: useLocation().search,
    }),
    {
      wrapper: ({ children }: { children: ReactNode }) => (
        <MemoryRouter initialEntries={[`/sales${search}`]}>
          {children}
        </MemoryRouter>
      ),
    },
  );

describe("useHistoryFilters", () => {
  it("reads the filters from the URL and turns them into API params", () => {
    const { result } = renderFilters(
      "?status=PAID&from=2026-01-10&to=2026-01-10",
    );

    expect(result.current.filters.values).toEqual({
      status: "PAID",
      from: "2026-01-10",
      to: "2026-01-10",
    });
    expect(result.current.filters.params).toEqual({
      status: "PAID",
      from: "2026-01-09T23:00:00.000Z",
      to: "2026-01-10T23:00:00.000Z",
    });
    expect(result.current.filters.isRangeReversed).toBe(false);
  });

  it("ignores a status it does not know", () => {
    const { result } = renderFilters("?status=LOST");

    expect(result.current.filters.values.status).toBe("");
    expect(result.current.filters.params).toEqual({});
  });

  it("writes a filter to the URL, keeping the others", () => {
    const { result } = renderFilters("?status=PAID");

    act(() => result.current.filters.setFilter("from", "2026-01-10"));

    expect(result.current.search).toBe("?status=PAID&from=2026-01-10");
  });

  it("removes an emptied filter from the URL", () => {
    const { result } = renderFilters("?status=PAID&from=2026-01-10");

    act(() => result.current.filters.setFilter("status", ""));

    expect(result.current.search).toBe("?from=2026-01-10");
  });

  it("goes back to the first page when a filter changes", () => {
    const { result } = renderFilters("?status=PAID&page=3");

    act(() => result.current.filters.setFilter("status", "VOIDED"));

    expect(result.current.search).toBe("?status=VOIDED");
  });

  it("flags a range that ends before it starts", () => {
    const { result } = renderFilters("?from=2026-01-11&to=2026-01-10");

    expect(result.current.filters.isRangeReversed).toBe(true);
  });
});
