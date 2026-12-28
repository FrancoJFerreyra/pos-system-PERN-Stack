import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma, runInTransaction } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { adminAgent } from "../../../tests/users.js";
import { cashSessionService } from "./cash-session.service.js";
import { paidCard } from "../../../tests/fake-stripe.js";

vi.mock(
  "@/lib/stripe.js",
  async () => (await import("../../../tests/fake-stripe.js")).fakeStripeModule,
);

type SeedPayment = {
  method: "CASH" | "CARD";
  amount: number;
  tendered?: number;
};

const openSession = (openingFloat = 10000) =>
  prisma.cashSession.create({ data: { openingFloat } });

const addSale = (cashSessionId: number, ...payments: SeedPayment[]) => {
  const total = payments.reduce((sum, payment) => sum + payment.amount, 0);
  return prisma.order.create({
    data: {
      status: "PAID",
      subtotal: total,
      taxTotal: 0,
      total,
      payments: {
        create: payments.map((payment) => ({ ...payment, cashSessionId })),
      },
    },
  });
};

const close = (id: number | string, body: object) =>
  api.post(`/api/cash-sessions/${id}/close`).send(body);

const findSession = (id: number) =>
  prisma.cashSession.findUniqueOrThrow({ where: { id } });

let api: Awaited<ReturnType<typeof adminAgent>>;

describe("/api/cash-sessions", () => {
  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
  });

  describe("POST /", () => {
    it("opens a session with the given float", async () => {
      const response = await api
        .post("/api/cash-sessions")
        .send({ openingFloat: 10000 });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        status: "OPEN",
        openingFloat: 10000,
        closedAt: null,
      });
      expect(response.body.data.openedAt).toEqual(expect.any(String));
      expect(await prisma.cashSession.count()).toBe(1);
    });

    it("accepts an empty drawer", async () => {
      const response = await api
        .post("/api/cash-sessions")
        .send({ openingFloat: 0 });

      expect(response.status).toBe(200);
    });

    it.each([{}, { openingFloat: -1 }, { openingFloat: 10.5 }])(
      "rejects %j with 400 and persists nothing",
      async (body) => {
        const response = await api.post("/api/cash-sessions").send(body);

        expect(response.status).toBe(400);
        expect(await prisma.cashSession.count()).toBe(0);
      },
    );

    it("accepts the largest storable float and rejects one cent more", async () => {
      const tooLarge = await api
        .post("/api/cash-sessions")
        .send({ openingFloat: 2147483648 });
      const largest = await api
        .post("/api/cash-sessions")
        .send({ openingFloat: 2147483647 });

      expect(tooLarge.status).toBe(400);
      expect(largest.status).toBe(200);
      expect(await prisma.cashSession.count()).toBe(1);
    });

    it("rejects a second open session with 409", async () => {
      await api.post("/api/cash-sessions").send({ openingFloat: 100 });

      const response = await api
        .post("/api/cash-sessions")
        .send({ openingFloat: 200 });

      expect(response.status).toBe(409);
      expect(await prisma.cashSession.count()).toBe(1);
    });

    it("keeps a single open session under concurrent requests", async () => {
      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          api.post("/api/cash-sessions").send({ openingFloat: 100 }),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409, 409, 409, 409,
      ]);
      expect(await prisma.cashSession.count()).toBe(1);
    });
  });

  describe("database constraint", () => {
    it("refuses a second OPEN row but allows many CLOSED ones", async () => {
      const closed = { status: "CLOSED" as const, openingFloat: 0 };
      await prisma.cashSession.createMany({ data: [closed, closed] });
      await prisma.cashSession.create({ data: { openingFloat: 0 } });

      await expect(
        prisma.cashSession.create({ data: { openingFloat: 0 } }),
      ).rejects.toMatchObject({ code: "P2002" });
    });
  });

  describe("POST /:id/close", () => {
    it.each([
      ["exact", 13000, 0],
      ["shortage", 12500, -500],
      ["surplus", 13200, 200],
    ])("records a %s count", async (_, countedCash, difference) => {
      const session = await openSession();
      await addSale(session.id, { method: "CASH", amount: 3000 });

      const response = await close(session.id, { countedCash });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        id: session.id,
        status: "CLOSED",
        countedCash,
        expectedCash: 13000,
        difference,
      });
      expect(response.body.data.closedAt).toEqual(expect.any(String));
      expect(await findSession(session.id)).toMatchObject({
        status: "CLOSED",
        countedCash,
        expectedCash: 13000n,
        difference: BigInt(difference),
      });
    });

    it("counts only the cash kept from this session", async () => {
      const previous = await prisma.cashSession.create({
        data: { status: "CLOSED", openingFloat: 0 },
      });
      await addSale(previous.id, { method: "CASH", amount: 900 });
      const session = await openSession(1000);
      await addSale(
        session.id,
        { method: "CARD", amount: 400 },
        { method: "CASH", amount: 300, tendered: 500 },
      );
      await addSale(session.id, { method: "CASH", amount: 200 });

      const response = await close(session.id, { countedCash: 1500 });

      expect(response.body.data).toMatchObject({
        expectedCash: 1500,
        difference: 0,
      });
    });

    it("closes an untouched empty drawer", async () => {
      const session = await openSession(0);

      const response = await close(session.id, { countedCash: 0 });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        expectedCash: 0,
        difference: 0,
      });
    });

    it("closes a drawer whose expected cash exceeds a 32-bit column", async () => {
      const session = await openSession(2147483647);
      await addSale(session.id, { method: "CASH", amount: 2147483647 });
      await addSale(session.id, { method: "CASH", amount: 2147483647 });

      const response = await close(session.id, { countedCash: 0 });
      const list = await api.get("/api/cash-sessions");

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        expectedCash: 6442450941,
        difference: -6442450941,
      });
      expect(list.body.data[0].expectedCash).toBe(6442450941);
    });

    it.each([
      {},
      { countedCash: -1 },
      { countedCash: 10.5 },
      { countedCash: "100" },
      { countedCash: 2147483648 },
    ])("rejects %j with 400 and leaves the session open", async (body) => {
      const session = await openSession();

      const response = await close(session.id, body);

      expect(response.status).toBe(400);
      expect(await findSession(session.id)).toMatchObject({
        status: "OPEN",
        closedAt: null,
        countedCash: null,
      });
    });

    it.each(["abc", "0", "1.5", "2147483648"])(
      "rejects the id %s with 400",
      async (id) => {
        const response = await close(id, { countedCash: 0 });

        expect(response.status).toBe(400);
      },
    );

    it("answers 404 for an unknown session", async () => {
      const response = await close(999, { countedCash: 0 });

      expect(response.status).toBe(404);
    });

    it("refuses to close twice and keeps the first count", async () => {
      const session = await openSession(100);
      await close(session.id, { countedCash: 100 });
      const first = await findSession(session.id);

      const response = await close(session.id, { countedCash: 999 });

      expect(response.status).toBe(409);
      expect(await findSession(session.id)).toEqual(first);
    });

    it("closes only once under concurrent requests", async () => {
      const session = await openSession();

      const responses = await Promise.all(
        Array.from({ length: 4 }, () =>
          close(session.id, { countedCash: 10000 }),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409, 409, 409,
      ]);
    });

    it("waits for a sale in progress and counts it", async () => {
      const session = await openSession(100);
      let closing: Promise<request.Response> | undefined;

      await runInTransaction(async (tx) => {
        await cashSessionService.lockOpenSession(tx);
        closing = close(session.id, { countedCash: 350 }).then((res) => res);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await tx.order.create({
          data: {
            status: "PAID",
            subtotal: 250,
            taxTotal: 0,
            total: 250,
            payments: {
              create: {
                method: "CASH",
                amount: 250,
                cashSessionId: session.id,
              },
            },
          },
        });
      });
      const response = await closing!;

      expect(response.body.data).toMatchObject({
        expectedCash: 350,
        difference: 0,
      });
    });

    it("rejects sales afterwards and allows opening a new session", async () => {
      const session = await openSession(0);
      const product = await prisma.product.create({
        data: { name: "Bread", sku: "BRD-1", price: 100 },
      });
      await close(session.id, { countedCash: 0 });

      const sale = await api.post("/api/orders").send({
        clientId: randomUUID(),
        lines: [{ productId: product.id, quantity: 1 }],
        payments: [paidCard(100)],
      });
      const reopened = await api
        .post("/api/cash-sessions")
        .send({ openingFloat: 0 });

      expect(sale.status).toBe(409);
      expect(await prisma.order.count()).toBe(0);
      expect(reopened.status).toBe(200);
    });
  });

  describe("GET /", () => {
    it("reveals no expected cash while the session is open", async () => {
      const session = await openSession();
      await addSale(session.id, { method: "CASH", amount: 500 });

      const response = await api.get("/api/cash-sessions?status=OPEN");

      expect(response.body.data[0]).toMatchObject({
        countedCash: null,
        expectedCash: null,
        difference: null,
      });
    });

    it("returns only the open session when filtering by status", async () => {
      await prisma.cashSession.create({
        data: { status: "CLOSED", openingFloat: 1 },
      });
      await prisma.cashSession.create({ data: { openingFloat: 2 } });

      const response = await api.get("/api/cash-sessions?status=OPEN");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].openingFloat).toBe(2);
    });

    it("rejects an unknown status with 400", async () => {
      const response = await api.get("/api/cash-sessions?status=NOPE");

      expect(response.status).toBe(400);
    });
  });
});
