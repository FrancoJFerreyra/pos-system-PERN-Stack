import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import type { ListMeta } from "@/shared/types/api";
import Pagination from "./Pagination";

const metaOf = (page: number, pageCount: number): ListMeta => ({
  page,
  pageSize: 20,
  pageCount,
  total: pageCount * 20,
});

const renderPagination = (search: string, meta: ListMeta, replace = false) => {
  const router = createMemoryRouter(
    [
      { path: "/", element: null },
      {
        path: "/sales",
        element: <Pagination meta={meta} replace={replace} />,
      },
    ],
    { initialEntries: ["/", `/sales${search}`] },
  );
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
};

describe("Pagination", () => {
  it("links to the other pages, keeping the filters", () => {
    renderPagination("?status=PAID&page=2", metaOf(2, 3));

    expect(
      screen.getByRole("navigation", { name: "Pagination" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Previous page" })).toHaveAttribute(
      "href",
      "/sales?status=PAID",
    );
    expect(screen.getByRole("link", { name: "Next page" })).toHaveAttribute(
      "href",
      "/sales?status=PAID&page=3",
    );
  });

  it("moves in the URL, so going back returns to the previous page", async () => {
    const { router, user } = renderPagination("", metaOf(1, 3));

    await user.click(screen.getByRole("link", { name: "Page 3" }));
    expect(router.state.location.search).toBe("?page=3");
    expect(screen.getByRole("link", { name: "Page 3" })).toHaveAttribute(
      "aria-current",
      "page",
    );

    await router.navigate(-1);
    expect(router.state.location.search).toBe("");
  });

  it("can replace the history entry, so going back leaves the screen", async () => {
    const { router, user } = renderPagination("", metaOf(1, 3), true);

    await user.click(screen.getByRole("link", { name: "Page 3" }));
    await router.navigate(-1);

    expect(router.state.location.pathname).toBe("/");
  });

  it("offers no previous page on the first one", () => {
    renderPagination("", metaOf(1, 2));
    expect(
      screen.getByRole("button", { name: "Previous page" }),
    ).toBeDisabled();
    expect(screen.getByRole("link", { name: "Next page" })).toBeVisible();
  });

  it("offers no next page on the last one", () => {
    renderPagination("?page=2", metaOf(2, 2));
    expect(screen.getByRole("button", { name: "Next page" })).toBeDisabled();
  });

  it("is hidden when everything fits in one page", () => {
    renderPagination("", metaOf(1, 1));

    expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  });

  it("goes to the last page when the URL asks for one past it", () => {
    const { router } = renderPagination("?status=PAID&page=9", metaOf(9, 3));

    expect(router.state.location.search).toBe("?status=PAID&page=3");
  });

  it("goes to the only page when the URL asks for one past it", () => {
    const { router } = renderPagination("?page=9", metaOf(9, 1));

    expect(router.state.location.search).toBe("");
  });

  it("waits for the asked page before calling it out of range", () => {
    const { router } = renderPagination("?page=9", metaOf(1, 3));

    expect(router.state.location.search).toBe("?page=9");
  });
});
