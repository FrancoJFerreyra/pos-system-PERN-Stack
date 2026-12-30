import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, type InternalAxiosRequestConfig } from "axios";
import { createMemoryRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { toast } from "sonner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "@/shared/lib/apiClient";
import { useAuthStore } from "../store/auth.store";
import LoginPage from "./LoginPage";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

const accounts = [
  { username: "demo-manager", password: "manager-pass", role: "MANAGER" },
  { username: "demo-cashier", password: "cashier-pass", role: "CASHIER" },
];

const login = vi.fn<(credentials: object) => Promise<void>>();
const loginWithCard = vi.fn<(cardRef: string) => Promise<void>>();
const defaultAdapter = apiClient.defaults.adapter;

const answer =
  (data: unknown) => async (config: InternalAxiosRequestConfig) => ({
    config,
    status: 200,
    statusText: "OK",
    headers: {},
    data: { data },
  });

const demoEnabled = answer({ enabled: true, accounts });

const visit = (adapter: typeof apiClient.defaults.adapter) => {
  const requests = vi.fn(adapter as (c: InternalAxiosRequestConfig) => never);
  apiClient.defaults.adapter = requests;
  const router = createMemoryRouter([
    { path: "/", element: <p>Home</p> },
    { path: "/login", element: <LoginPage /> },
  ]);
  void router.navigate("/login");
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return { requests, router };
};

const managerButton = () =>
  screen.findByRole("button", { name: /Sign in as Manager/ });
const submitButton = () => screen.getByRole("button", { name: "Sign in" });

beforeEach(() => {
  login.mockReset().mockResolvedValue(undefined);
  loginWithCard.mockReset().mockResolvedValue(undefined);
  vi.mocked(toast.error).mockReset();
  useAuthStore.setState({ status: "anonymous", login, loginWithCard });
});

afterEach(() => {
  apiClient.defaults.adapter = defaultAdapter;
});

describe("demo panel on the login page", () => {
  it("shows every account with its credentials and the test card", async () => {
    const { requests } = visit(demoEnabled);

    const manager = await managerButton();
    expect(manager).toHaveTextContent("demo-manager");
    expect(manager).toHaveTextContent("manager-pass");
    const cashier = screen.getByRole("button", { name: /Sign in as Cashier/ });
    expect(cashier).toHaveTextContent("demo-cashier");
    expect(cashier).toHaveTextContent("cashier-pass");
    expect(screen.getByText(/resets every day/)).toBeInTheDocument();
    expect(screen.getByText(/4242 4242 4242 4242/)).toBeInTheDocument();
    expect(requests.mock.calls[0]![0].url).toBe("/api/demo");
  });

  it("signs in with one click and leaves the login page", async () => {
    const { router } = visit(demoEnabled);

    await userEvent.click(await managerButton());

    expect(login).toHaveBeenCalledWith({
      username: "demo-manager",
      password: "manager-pass",
    });
    await waitFor(() => expect(router.state.location.pathname).toBe("/"));
  });

  it("locks the other ways to sign in while a demo login runs", async () => {
    login.mockReturnValue(new Promise(() => {}));
    visit(demoEnabled);

    await userEvent.click(await managerButton());

    expect(await managerButton()).toBeDisabled();
    expect(
      screen.getByRole("button", { name: /Sign in as Cashier/ }),
    ).toBeDisabled();
    expect(screen.getByRole("button", { busy: true })).toBeDisabled();
    await userEvent.keyboard("12345678{Enter}");
    expect(loginWithCard).not.toHaveBeenCalled();
  });

  it("is locked while a card login runs", async () => {
    loginWithCard.mockReturnValue(new Promise(() => {}));
    visit(demoEnabled);
    await managerButton();

    await userEvent.keyboard("12345678{Enter}");

    expect(await managerButton()).toBeDisabled();
  });

  it("reports a refused demo login like the form does", async () => {
    login.mockRejectedValue(
      new AxiosError("no", "ERR", undefined, undefined, {
        status: 429,
      } as never),
    );
    visit(demoEnabled);

    await userEvent.click(await managerButton());

    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(
        "Too many attempts. Try again later.",
      ),
    );
    expect(await managerButton()).toBeEnabled();
  });

  it.each([
    ["the demo is off", answer({ enabled: false, accounts: [] })],
    [
      "the request fails",
      async () => {
        throw new AxiosError("down");
      },
    ],
    ["the answer is still loading", () => new Promise<never>(() => {})],
    ["the answer is not the expected one", answer([])],
  ])("leaves the page as it was when %s", async (_case, adapter) => {
    const { requests } = visit(adapter);

    await waitFor(() => expect(requests).toHaveBeenCalled());

    expect(screen.queryByText(/4242/)).not.toBeInTheDocument();
    expect(screen.getAllByRole("button")).toEqual([submitButton()]);
    expect(submitButton()).toBeEnabled();
    expect(toast.error).not.toHaveBeenCalled();
  });
});
