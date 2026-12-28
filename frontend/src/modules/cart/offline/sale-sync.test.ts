import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { enqueueSale, listQueuedSales } from "./sale-queue";
import type { QueuedSale } from "./sale-queue.types";
import { syncQueuedSales } from "./sale-sync";

const CASHIER = 7;

const buildSale = (overrides: Partial<QueuedSale> = {}): QueuedSale => ({
  clientId: "sale-1",
  userId: CASHIER,
  cashSessionId: 3,
  chargedAt: "2026-12-21T10:00:00.000Z",
  lines: [{ productId: 1, quantity: 1 }],
  payments: [{ method: "CARD", amount: 250, paymentIntentId: "pi_1" }],
  ...overrides,
});

/** What the API client throws when the server answered with an error. */
const answered = (status: number, name: string) => ({
  response: { status, data: { name, message: name } },
});
const unreachable = () => new Error("Network Error");

const clientIds = async () =>
  (await listQueuedSales()).map(({ clientId }) => clientId);

describe("syncQueuedSales", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it("sends the cashier's sales oldest charge first and drops the ones sent", async () => {
    await enqueueSale(
      buildSale({ clientId: "newer", chargedAt: "2026-12-21T11:00:00.000Z" }),
    );
    await enqueueSale(
      buildSale({ clientId: "older", chargedAt: "2026-12-21T09:00:00.000Z" }),
    );
    const send = vi.fn().mockResolvedValue(undefined);

    const result = await syncQueuedSales(CASHIER, send);

    expect(send.mock.calls.map(([sale]) => sale.clientId)).toEqual([
      "older",
      "newer",
    ]);
    expect(await clientIds()).toEqual([]);
    expect(result).toEqual({ sent: 2, rejected: 0, interrupted: false });
  });

  it("leaves the sales of other cashiers alone", async () => {
    await enqueueSale(buildSale({ clientId: "mine" }));
    await enqueueSale(buildSale({ clientId: "theirs", userId: 99 }));
    const send = vi.fn().mockResolvedValue(undefined);

    await syncQueuedSales(CASHIER, send);

    expect(send).toHaveBeenCalledTimes(1);
    expect(await clientIds()).toEqual(["theirs"]);
  });

  it("stops at the first sale with no answer and keeps it and the rest queued", async () => {
    await enqueueSale(
      buildSale({ clientId: "first", chargedAt: "2026-12-21T09:00:00.000Z" }),
    );
    await enqueueSale(
      buildSale({ clientId: "second", chargedAt: "2026-12-21T10:00:00.000Z" }),
    );
    const send = vi.fn().mockRejectedValue(unreachable());

    const result = await syncQueuedSales(CASHIER, send);

    expect(send).toHaveBeenCalledTimes(1);
    expect(await clientIds()).toEqual(["first", "second"]);
    expect(result).toEqual({ sent: 0, rejected: 0, interrupted: true });
  });

  it.each([503, 429])(
    "treats a %s as a pause, not as a refusal of the sale",
    async (status) => {
      await enqueueSale(buildSale());
      const send = vi.fn().mockRejectedValue(answered(status, "Unavailable"));

      const result = await syncQueuedSales(CASHIER, send);

      expect(result).toEqual({ sent: 0, rejected: 0, interrupted: true });
      expect(await listQueuedSales()).toEqual([buildSale()]);
    },
  );

  it("keeps a refused sale marked with the reason and goes on with the next", async () => {
    await enqueueSale(
      buildSale({ clientId: "refused", chargedAt: "2026-12-21T09:00:00.000Z" }),
    );
    await enqueueSale(
      buildSale({ clientId: "fine", chargedAt: "2026-12-21T10:00:00.000Z" }),
    );
    const send = vi
      .fn()
      .mockRejectedValueOnce(answered(409, "DuplicateSaleError"))
      .mockResolvedValueOnce(undefined);

    const result = await syncQueuedSales(CASHIER, send);

    expect(result).toEqual({ sent: 1, rejected: 1, interrupted: false });
    expect(await listQueuedSales()).toEqual([
      expect.objectContaining({
        clientId: "refused",
        rejection: "DuplicateSaleError",
      }),
    ]);
  });

  it("does not send a refused sale again", async () => {
    await enqueueSale(buildSale());
    await syncQueuedSales(
      CASHIER,
      vi.fn().mockRejectedValue(answered(400, "ValidationError")),
    );
    const send = vi.fn().mockResolvedValue(undefined);

    const result = await syncQueuedSales(CASHIER, send);

    expect(send).not.toHaveBeenCalled();
    expect(result).toEqual({ sent: 0, rejected: 0, interrupted: false });
  });

  it("runs once when asked again while it is already running", async () => {
    await enqueueSale(buildSale());
    const send = vi.fn().mockResolvedValue(undefined);

    const [first, second] = await Promise.all([
      syncQueuedSales(CASHIER, send),
      syncQueuedSales(CASHIER, send),
    ]);

    expect(send).toHaveBeenCalledTimes(1);
    expect(second).toBe(first);
  });
});
