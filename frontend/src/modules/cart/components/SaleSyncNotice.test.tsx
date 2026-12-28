import "fake-indexeddb/auto";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { apiClient } from "@/shared/lib/apiClient";
import type { AuthUser } from "@/shared/types/auth";
import { enqueueSale, listQueuedSales } from "../offline/sale-queue";
import type { QueuedSale } from "../offline/sale-queue.types";
import SaleSyncNotice from "./SaleSyncNotice";

vi.mock("@/shared/lib/apiClient", () => ({
  apiClient: { post: vi.fn() },
}));

const CASHIER = 7;

const buildSale = (overrides: Partial<QueuedSale> = {}): QueuedSale => ({
  clientId: "sale-1",
  userId: CASHIER,
  cashSessionId: 3,
  chargedAt: "2026-12-21T10:00:00.000Z",
  lines: [{ productId: 1, quantity: 1, unitPrice: 250 }],
  payments: [{ method: "CARD", amount: 250, paymentIntentId: "pi_1" }],
  ...overrides,
});

const answered = (status: number, name: string) => ({
  response: { status, data: { name, message: name } },
});

const renderNotice = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <SaleSyncNotice />
    </QueryClientProvider>,
  );

describe("SaleSyncNotice", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.indexedDB = new IDBFactory();
    useAuthStore.setState({
      status: "authenticated",
      user: { id: CASHIER } as AuthUser,
    });
  });

  it("shows nothing while no sale is queued", () => {
    renderNotice();

    expect(screen.queryByRole("status")).not.toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it("sends the cashier's queued sales on its own and then goes away", async () => {
    await enqueueSale(buildSale());
    vi.mocked(apiClient.post).mockResolvedValue({});

    renderNotice();

    await vi.waitFor(async () => expect(await listQueuedSales()).toEqual([]));
    expect(apiClient.post).toHaveBeenCalledWith("/api/orders", {
      clientId: "sale-1",
      cashSessionId: 3,
      chargedAt: "2026-12-21T10:00:00.000Z",
      lines: [{ productId: 1, quantity: 1, unitPrice: 250 }],
      payments: [{ method: "CARD", amount: 250, paymentIntentId: "pi_1" }],
    });
    await vi.waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
  });

  it("keeps saying a sale waits while the server cannot be reached, and sends it on demand", async () => {
    const user = userEvent.setup();
    await enqueueSale(buildSale());
    vi.mocked(apiClient.post).mockRejectedValue(new Error("Network Error"));

    renderNotice();

    expect(
      await screen.findByText("1 sale is waiting to be sent"),
    ).toBeInTheDocument();
    await vi.waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));

    vi.mocked(apiClient.post).mockResolvedValue({});
    await user.click(await screen.findByRole("button", { name: "Send now" }));

    await vi.waitFor(() =>
      expect(screen.queryByRole("status")).not.toBeInTheDocument(),
    );
    expect(await listQueuedSales()).toEqual([]);
  });

  it("sends again when the connection returns", async () => {
    await enqueueSale(buildSale());
    vi.mocked(apiClient.post).mockRejectedValue(new Error("Network Error"));
    renderNotice();
    await vi.waitFor(() => expect(apiClient.post).toHaveBeenCalledTimes(1));

    vi.mocked(apiClient.post).mockResolvedValue({});
    act(() => {
      window.dispatchEvent(new Event("online"));
    });

    await vi.waitFor(async () => expect(await listQueuedSales()).toEqual([]));
  });

  it("says a sale was refused and keeps it", async () => {
    await enqueueSale(buildSale());
    vi.mocked(apiClient.post).mockRejectedValue(
      answered(409, "DuplicateSaleError"),
    );

    renderNotice();

    expect(
      await screen.findByText(
        "1 sale was refused by the server and is kept on this device",
      ),
    ).toBeInTheDocument();
    expect(await listQueuedSales()).toEqual([
      expect.objectContaining({ rejection: "DuplicateSaleError" }),
    ]);
  });

  describe("a refused sale", () => {
    const refuse = async () => {
      await enqueueSale(buildSale({ rejection: "ConflictError" }));
      const user = userEvent.setup();
      renderNotice();
      await user.click(await screen.findByRole("button", { name: "Review" }));
      return user;
    };

    it("lists why it was refused", async () => {
      await refuse();

      expect(await screen.findByText("Refused: ConflictError")).toBeVisible();
    });

    it("is sent again, and goes away once the server takes it", async () => {
      vi.mocked(apiClient.post).mockResolvedValue({});
      const user = await refuse();

      await user.click(screen.getByRole("button", { name: "Send again" }));

      await vi.waitFor(async () => expect(await listQueuedSales()).toEqual([]));
      expect(apiClient.post).toHaveBeenCalledTimes(1);
    });

    it("is kept until the discard is confirmed", async () => {
      const user = await refuse();

      await user.click(screen.getByRole("button", { name: "Discard" }));
      expect(await listQueuedSales()).toHaveLength(1);

      await user.click(screen.getByRole("button", { name: "Confirm discard" }));

      await vi.waitFor(async () => expect(await listQueuedSales()).toEqual([]));
      expect(apiClient.post).not.toHaveBeenCalled();
    });
  });

  it("does not send another cashier's sale but says it waits", async () => {
    await enqueueSale(buildSale({ userId: 99 }));

    renderNotice();

    expect(
      await screen.findByText(
        "1 sale from another cashier is waiting for them to sign in",
      ),
    ).toBeInTheDocument();
    expect(apiClient.post).not.toHaveBeenCalled();
  });
});
