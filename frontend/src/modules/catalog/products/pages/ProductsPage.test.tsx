import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router";
import Swal from "sweetalert2";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import ProductsPage from "./ProductsPage";

const product = {
  id: 7,
  name: "<b>Bread</b>",
  description: "Sourdough",
  price: 250,
  sku: "BR-1",
};

let deleted: (string | undefined)[];

beforeEach(() => {
  deleted = [];
  useAuthStore.setState({
    status: "authenticated",
    user: {
      id: 1,
      username: "ana",
      email: "ana@example.com",
      name: "Ana",
      lastname: "Diaz",
      role: "MANAGER",
      permissions: ["products:view", "products:manage"],
    },
  });
  apiClient.defaults.adapter = async (config) => {
    if (config.method === "delete") deleted.push(config.url);
    return {
      config,
      status: 200,
      statusText: "OK",
      headers: {},
      data: {
        data: [product],
        meta: { page: 1, pageSize: 20, pageCount: 1, total: 1 },
      },
    };
  };
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <ProductsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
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
