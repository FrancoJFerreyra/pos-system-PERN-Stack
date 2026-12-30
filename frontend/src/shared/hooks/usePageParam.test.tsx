import { renderHook } from "@testing-library/react";
import type { ReactNode } from "react";
import { MemoryRouter } from "react-router";
import { describe, expect, it } from "vitest";
import { usePageParam } from "./usePageParam";

const readPage = (search: string) =>
  renderHook(() => usePageParam(), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={[`/sales${search}`]}>
        {children}
      </MemoryRouter>
    ),
  }).result.current;

describe("usePageParam", () => {
  it("reads the page from the URL", () => {
    expect(readPage("?page=3").page).toBe(3);
  });

  it.each(["", "?page=", "?page=0", "?page=-2", "?page=1.5", "?page=two"])(
    "takes %j as the first page",
    (search) => {
      expect(readPage(search).page).toBe(1);
    },
  );

  it("changes the page and keeps the other params", () => {
    const { toPage } = readPage("?status=PAID&page=3");

    expect(toPage(4)).toEqual({ search: "?status=PAID&page=4" });
  });

  it("leaves the first page out of the URL", () => {
    expect(readPage("?status=PAID&page=3").toPage(1)).toEqual({
      search: "?status=PAID",
    });
    expect(readPage("?page=3").toPage(1)).toEqual({ search: "" });
  });
});
