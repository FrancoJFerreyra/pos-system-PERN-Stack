import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import Swal from "sweetalert2";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import { useViewModeStore } from "../../store/viewMode.store";
import ProductsPage from "./ProductsPage";

const product = {
  id: 7,
  name: "<b>Bread</b>",
  description: "Sourdough",
  price: 250,
  sku: "BR-1",
  taxRate: 21,
  category: { id: 1, name: "Bakery" },
};

let deleted: (string | undefined)[];
let requestedPages: unknown[];

const signIn = (id: number) =>
  useAuthStore.setState({
    status: "authenticated",
    user: {
      id,
      username: "ana",
      email: "ana@example.com",
      name: "Ana",
      lastname: "Diaz",
      role: "MANAGER",
      permissions: ["products:view", "products:manage"],
    },
  });

const renderPage = (search = "") =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter initialEntries={[`/products${search}`]}>
        <ProductsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );

beforeEach(() => {
  deleted = [];
  requestedPages = [];
  useViewModeStore.setState({ modes: {} });
  signIn(1);
  apiClient.defaults.adapter = async (config) => {
    if (config.method === "delete") deleted.push(config.url);
    else requestedPages.push(config.params.page);
    return {
      config,
      status: 200,
      statusText: "OK",
      headers: {},
      data: {
        data: [product],
        meta: {
          page: config.params?.page,
          pageSize: 20,
          pageCount: 3,
          total: 41,
        },
      },
    };
  };
});

afterEach(() => Swal.close());

const askToDelete = async () => {
  const user = userEvent.setup();
  await user.click(await screen.findByRole("button", { name: "Delete" }));
  const alert = await screen.findByRole("dialog", { name: "Are you sure?" });
  // Names are typed by users, so they are shown as text, never as HTML.
  expect(alert).toHaveTextContent(
    'The product "<b>Bread</b>" will be deleted.',
  );
  return user;
};

describe("deleting a product", () => {
  beforeEach(() => void renderPage());

  it("does nothing when the alert is cancelled", async () => {
    const user = await askToDelete();
    await user.click(screen.getByRole("button", { name: "Cancel" }));

    await waitFor(() => expect(Swal.isVisible()).toBe(false));
    expect(deleted).toEqual([]);
  });

  it("deletes it once the alert is confirmed", async () => {
    const user = await askToDelete();
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(deleted).toEqual(["/api/products/7"]));
  });
});

describe("choosing how to see the products", () => {
  const showTable = () =>
    userEvent.click(screen.getByRole("radio", { name: "Table view" }));

  it("starts as a grid and changes to a table on the same page", async () => {
    renderPage("?page=2");

    expect(
      await screen.findByRole("heading", { name: product.name }),
    ).toBeVisible();
    expect(screen.getByRole("radio", { name: "Grid view" })).toBeChecked();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    await showTable();

    expect(screen.getByRole("table", { name: "Products" })).toBeVisible();
    expect(
      screen.getAllByRole("columnheader").map((header) => header.textContent),
    ).toEqual(["Name", "SKU", "Category", "Price", "Tax rate", "Actions"]);
    expect(screen.getByRole("link", { name: "Page 2" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    // Both views draw the same data: changing asks the server for nothing.
    expect(requestedPages).toEqual([2]);
  });

  it("deletes from the table too, after asking", async () => {
    renderPage();
    await showTable();
    const user = await askToDelete();
    await user.click(screen.getByRole("button", { name: "Confirm" }));

    await waitFor(() => expect(deleted).toEqual(["/api/products/7"]));
  });

  it("remembers the choice of each user", async () => {
    const { unmount } = renderPage();
    await showTable();
    unmount();

    signIn(2);
    const other = renderPage();
    expect(screen.getByRole("radio", { name: "Grid view" })).toBeChecked();
    other.unmount();

    signIn(1);
    renderPage();
    expect(screen.getByRole("radio", { name: "Table view" })).toBeChecked();
    expect(localStorage.getItem("view-mode")).toContain("table");
  });
});
