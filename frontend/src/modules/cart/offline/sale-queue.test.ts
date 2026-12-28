import "fake-indexeddb/auto";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import {
  enqueueSale,
  listQueuedSales,
  rejectQueuedSale,
  removeQueuedSale,
} from "./sale-queue";
import type { QueuedSale } from "./sale-queue.types";

const buildSale = (overrides: Partial<QueuedSale> = {}): QueuedSale => ({
  clientId: "sale-1",
  userId: 7,
  cashSessionId: 3,
  chargedAt: "2026-12-21T10:00:00.000Z",
  lines: [{ productId: 1, quantity: 2 }],
  payments: [{ method: "CARD", amount: 2000, paymentIntentId: "pi_1" }],
  ...overrides,
});

describe("sale queue", () => {
  // Each test starts from an empty browser database.
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it("starts empty", async () => {
    expect(await listQueuedSales()).toEqual([]);
  });

  it("keeps a queued sale with everything needed to send it later", async () => {
    const sale = buildSale();

    await enqueueSale(sale);

    expect(await listQueuedSales()).toEqual([sale]);
  });

  it("lists the sales oldest charge first, whatever order they were queued", async () => {
    const newer = buildSale({
      clientId: "newer",
      chargedAt: "2026-12-21T11:00:00.000Z",
    });
    const older = buildSale({
      clientId: "older",
      chargedAt: "2026-12-21T09:00:00.000Z",
    });

    await enqueueSale(newer);
    await enqueueSale(older);

    const queued = await listQueuedSales();
    expect(queued.map(({ clientId }) => clientId)).toEqual(["older", "newer"]);
  });

  it("stores a sale once however many times it is queued", async () => {
    await enqueueSale(buildSale());
    await enqueueSale(buildSale());

    expect(await listQueuedSales()).toHaveLength(1);
  });

  it("removes only the sale that was sent", async () => {
    await enqueueSale(buildSale({ clientId: "sent" }));
    await enqueueSale(buildSale({ clientId: "waiting" }));

    await removeQueuedSale("sent");

    const queued = await listQueuedSales();
    expect(queued.map(({ clientId }) => clientId)).toEqual(["waiting"]);
  });

  it("ignores removing a sale that is not queued", async () => {
    await enqueueSale(buildSale());

    await removeQueuedSale("unknown");

    expect(await listQueuedSales()).toHaveLength(1);
  });

  it("marks a sale as rejected and keeps everything else in it", async () => {
    const sale = buildSale();
    await enqueueSale(sale);

    await rejectQueuedSale(sale.clientId, "DuplicateSaleError");

    expect(await listQueuedSales()).toEqual([
      { ...sale, rejection: "DuplicateSaleError" },
    ]);
  });

  it("ignores rejecting a sale that is not queued", async () => {
    await rejectQueuedSale("unknown", "ValidationError");

    expect(await listQueuedSales()).toEqual([]);
  });
});
