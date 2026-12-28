import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import request from "supertest";
import { app } from "@/app.js";
import { adminAgent, createUser, logIn } from "../../../tests/users.js";
import {
  paidCard,
  refundedAmounts,
  setRefundsDown,
} from "../../../tests/fake-stripe.js";

vi.mock(
  "@/lib/stripe.js",
  async () => (await import("../../../tests/fake-stripe.js")).fakeStripeModule,
);

const coffee = { name: "Coffee", sku: "COF-1", price: 250, taxRate: 21 };
const bread = { name: "Bread", sku: "BRD-1", price: 100, taxRate: 0 };

const card = paidCard;
const cash = (amount: number, tendered = amount) => ({
  method: "CASH",
  amount,
  tendered,
});

const sell = (lines: object[], payments: object[]) =>
  api.post("/api/orders").send({ clientId: randomUUID(), lines, payments });

let api: Awaited<ReturnType<typeof adminAgent>>;

describe("/api/orders", () => {
  let coffeeId: number;
  let breadId: number;
  let sessionId: number;

  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
    coffeeId = (await prisma.product.create({ data: coffee })).id;
    breadId = (await prisma.product.create({ data: bread })).id;
    sessionId = (await prisma.cashSession.create({ data: { openingFloat: 0 } }))
      .id;
  });

  describe("POST / with a card payment", () => {
    const oneCoffee = () => [{ productId: coffeeId, quantity: 1 }];

    it("stores the Stripe intent that paid it", async () => {
      const payment = card(303);

      const response = await sell(oneCoffee(), [payment]).expect(200);

      expect(response.body.data.payments).toEqual([
        expect.objectContaining({
          method: "CARD",
          stripePaymentIntentId: payment.paymentIntentId,
        }),
      ]);
    });

    it.each([
      ["an intent Stripe never saw paid", { paymentIntentId: "pi_unpaid" }],
      ["an intent paid for another amount", card(200)],
    ])("rejects %s and stores nothing", async (_name, change) => {
      const response = await sell(oneCoffee(), [{ ...card(303), ...change }]);

      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects a card payment without an intent", async () => {
      const response = await sell(oneCoffee(), [
        { method: "CARD", amount: 303 },
      ]);

      expect(response.status).toBe(400);
    });

    it("does not let one intent pay two sales", async () => {
      const payment = card(303);
      await sell(oneCoffee(), [payment]).expect(200);

      const second = await sell(oneCoffee(), [payment]);

      expect(second.status).toBe(409);
      expect(await prisma.order.count()).toBe(1);
      expect(refundedAmounts(payment.paymentIntentId)).toEqual([]);
    });

    describe("when the sale is refused after the card was charged", () => {
      const closeRegister = () =>
        prisma.cashSession.update({
          where: { id: sessionId },
          data: { status: "CLOSED", closedAt: new Date() },
        });

      it("returns the money and does not accept that intent again", async () => {
        const payment = card(303);
        await closeRegister();

        const refused = await sell(oneCoffee(), [payment]);

        expect(refused.status).toBe(409);
        expect(refundedAmounts(payment.paymentIntentId)).toEqual([303]);

        await prisma.cashSession.create({ data: { openingFloat: 0 } });
        const again = await sell(oneCoffee(), [payment]);
        expect(again.status).toBe(400);
        expect(refundedAmounts(payment.paymentIntentId)).toEqual([303]);
        expect(await prisma.order.count()).toBe(0);
      });

      it("returns the money when the price moved before the sale arrived", async () => {
        const payment = card(303);
        await prisma.product.update({
          where: { id: coffeeId },
          data: { price: 300 },
        });

        const refused = await sell(oneCoffee(), [payment]);

        expect(refused.status).toBe(400);
        expect(refundedAmounts(payment.paymentIntentId)).toEqual([303]);
      });

      it("answers 503 when the money could not be returned", async () => {
        const payment = card(303);
        await closeRegister();
        setRefundsDown(true);

        const refused = await sell(oneCoffee(), [payment]);
        setRefundsDown(false);

        expect(refused.status).toBe(503);
        expect(refundedAmounts(payment.paymentIntentId)).toEqual([]);
      });

      it("keeps the money of a queued sale, whose customer already left", async () => {
        const payment = card(303);

        const refused = await api.post("/api/orders").send({
          clientId: randomUUID(),
          cashSessionId: sessionId,
          chargedAt: new Date(0).toISOString(),
          lines: oneCoffee(),
          payments: [payment],
        });

        expect(refused.status).toBe(409);
        expect(refundedAmounts(payment.paymentIntentId)).toEqual([]);
      });
    });
  });

  describe("POST / sent again", () => {
    const sale = () => ({
      clientId: randomUUID(),
      lines: [{ productId: coffeeId, quantity: 1 }],
      payments: [card(303)],
    });
    const send = (body: object) => api.post("/api/orders").send(body);

    it("returns the stored sale, even once the register is closed", async () => {
      const body = sale();
      const first = await send(body);
      await prisma.cashSession.update({
        where: { id: sessionId },
        data: { status: "CLOSED" },
      });

      const second = await send(body);

      expect(second.status).toBe(200);
      expect(second.body.data.id).toBe(first.body.data.id);
      expect(await prisma.order.count()).toBe(1);
    });

    it("stores one sale when both copies arrive at once", async () => {
      const body = sale();

      const responses = await Promise.all([send(body), send(body)]);

      expect(responses.map((response) => response.status)).toEqual([200, 200]);
      expect(responses[0].body.data.id).toBe(responses[1].body.data.id);
      expect(await prisma.order.count()).toBe(1);
      expect(await prisma.payment.count()).toBe(1);
    });

    it("rejects another sale under the same clientId", async () => {
      const body = sale();
      await send(body);

      const response = await send({
        ...body,
        lines: [{ productId: coffeeId, quantity: 2 }],
        payments: [card(605)],
      });

      expect(response.status).toBe(409);
      expect(response.body.name).toBe("DuplicateSaleError");
      expect(await prisma.order.count()).toBe(1);
    });

    // Sending another user's clientId again would reveal their payments.
    it("rejects a clientId stored for another user without revealing the sale", async () => {
      const body = sale();
      await send(body);
      await createUser("other", { role: "ADMIN" });
      const other = request
        .agent(app)
        .set("Authorization", await logIn("other"));

      const response = await other.post("/api/orders").send(body);

      expect(response.status).toBe(409);
      expect(response.body.name).toBe("DuplicateSaleError");
      expect(JSON.stringify(response.body)).not.toContain("payments");
      expect(await prisma.order.count()).toBe(1);
    });

    // With another sale's clientId, sending it again reveals its payments.
    it("never exposes the clientId or the request hash", async () => {
      const body = sale();
      const created = await send(body);
      const replayed = await send(body);
      const read = await api.get(`/api/orders/${created.body.data.id}`);
      const list = await api.get("/api/orders");

      for (const order of [
        created.body.data,
        replayed.body.data,
        read.body.data,
        list.body.data[0],
      ]) {
        expect(order).not.toHaveProperty("requestHash");
        expect(order).not.toHaveProperty("clientId");
      }
    });
  });

  describe("POST /", () => {
    it("creates an order with snapshot lines and tax added on top", async () => {
      const response = await sell(
        [
          { productId: coffeeId, quantity: 2 },
          { productId: breadId, quantity: 1 },
        ],
        [card(705)],
      );

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        status: "PAID",
        subtotal: 600,
        taxTotal: 105,
        total: 705,
      });
      expect(response.body.data.lines).toHaveLength(2);
      expect(response.body.data.lines[0]).toMatchObject({
        productName: "Coffee",
        productSku: "COF-1",
        unitPrice: 250,
        taxRate: 21,
        quantity: 2,
        lineSubtotal: 500,
        lineTax: 105,
      });
      expect(await prisma.orderLine.count()).toBe(2);
    });

    it("keeps the snapshot when the product price changes later", async () => {
      const created = await sell(
        [{ productId: coffeeId, quantity: 1 }],
        [card(303)],
      );
      await prisma.product.update({
        where: { id: coffeeId },
        data: { price: 999 },
      });

      const response = await api.get(
        `/api/orders/${created.body.data.id}?populate=lines`,
      );

      expect(response.body.data.lines[0].unitPrice).toBe(250);
    });

    it.each([
      ["a quantity above the cap", 250, 10001],
      ["a total above the storable range", 2000000000, 2],
    ])(
      "rejects %s with 400 and persists nothing",
      async (_, price, quantity) => {
        await prisma.product.update({
          where: { id: coffeeId },
          data: { price },
        });

        const response = await api.post("/api/orders").send({
          clientId: randomUUID(),
          lines: [{ productId: coffeeId, quantity }],
        });

        expect(response.status).toBe(400);
        expect(await prisma.order.count()).toBe(0);
      },
    );

    it("accepts the largest quantity", async () => {
      const response = await sell(
        [{ productId: breadId, quantity: 10000 }],
        [card(1000000)],
      );

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(1000000);
    });

    it("rejects an empty order with 400 and persists nothing", async () => {
      const response = await api
        .post("/api/orders")
        .send({ clientId: randomUUID(), lines: [], payments: [card(100)] });

      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects a non-existent product with 404 and persists nothing", async () => {
      const response = await sell(
        [{ productId: 9999, quantity: 1 }],
        [card(303)],
      );

      expect(response.status).toBe(404);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects an inactive product with 400 and persists nothing", async () => {
      await prisma.product.update({
        where: { id: coffeeId },
        data: { isActive: false },
      });

      const response = await sell(
        [{ productId: coffeeId, quantity: 1 }],
        [card(303)],
      );

      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });
  });

  describe("POST / payments", () => {
    const oneCoffee = () => [{ productId: coffeeId, quantity: 1 }];
    const expectNothingStored = async () => {
      expect(await prisma.order.count()).toBe(0);
      expect(await prisma.orderLine.count()).toBe(0);
      expect(await prisma.payment.count()).toBe(0);
    };

    it("stores a mixed payment against the open cash session", async () => {
      const response = await sell(oneCoffee(), [card(200), cash(103, 500)]);

      expect(response.status).toBe(200);
      expect(response.body.data.status).toBe("PAID");
      expect(response.body.data.payments).toMatchObject([
        { method: "CARD", amount: 200, tendered: null },
        { method: "CASH", amount: 103, tendered: 500 },
      ]);
      expect(
        await prisma.payment.count({ where: { cashSessionId: sessionId } }),
      ).toBe(2);
    });

    it.each([
      ["payments below the total", [card(302)]],
      ["payments above the total", [card(200), cash(104)]],
      ["no payments", []],
      ["cash tendered below its amount", [cash(303, 302)]],
      ["cash without a tendered amount", [{ method: "CASH", amount: 303 }]],
      ["a tendered amount on a card", [{ ...card(303), tendered: 500 }]],
      ["a zero amount", [card(303), cash(0)]],
      ["an unknown method", [{ method: "IOU", amount: 303 }]],
    ])("rejects %s with 400 and persists nothing", async (_, payments) => {
      const response = await sell(oneCoffee(), payments);

      expect(response.status).toBe(400);
      await expectNothingStored();
    });

    it("rejects a sale without an open cash session with 409", async () => {
      await prisma.cashSession.update({
        where: { id: sessionId },
        data: { status: "CLOSED" },
      });

      const response = await sell(oneCoffee(), [card(303)]);

      expect(response.status).toBe(409);
      await expectNothingStored();
    });

    it("waits for a session being closed and then rejects the sale", async () => {
      let sale: Promise<{ status: number }> | undefined;

      await prisma.$transaction(async (tx) => {
        await tx.cashSession.update({
          where: { id: sessionId },
          data: { status: "CLOSED" },
        });
        sale = sell(oneCoffee(), [card(303)]).then((response) => response);
        await new Promise((resolve) => setTimeout(resolve, 300));
      });

      expect((await sale)?.status).toBe(409);
      await expectNothingStored();
    });

    it("includes payments only when populated", async () => {
      const created = await sell(oneCoffee(), [card(303)]);
      const url = `/api/orders/${created.body.data.id}`;

      const plain = await api.get(url);
      const populated = await api.get(`${url}?populate=payments`);

      expect(plain.body.data.payments).toBeUndefined();
      expect(populated.body.data.payments).toHaveLength(1);
    });
  });

  describe("POST / charged offline", () => {
    const hoursAgo = (hours: number) =>
      new Date(Date.now() - hours * 3_600_000);

    // The register opened two hours ago and closed an hour ago, counting 1000
    // against 900 expected: a difference of 100.
    const closeSession = () =>
      prisma.cashSession.update({
        where: { id: sessionId },
        data: {
          status: "CLOSED",
          openedAt: hoursAgo(2),
          closedAt: hoursAgo(1),
          countedCash: 1000,
          expectedCash: 900,
          difference: 100,
        },
      });

    const offlineSale = (overrides: object = {}) => ({
      clientId: randomUUID(),
      cashSessionId: sessionId,
      chargedAt: hoursAgo(1.5).toISOString(),
      lines: [{ productId: breadId, quantity: 1, unitPrice: 80 }],
      payments: [cash(80)],
      ...overrides,
    });
    const send = (body: object) => api.post("/api/orders").send(body);

    it("keeps the time and the price it was charged with", async () => {
      await prisma.cashSession.update({
        where: { id: sessionId },
        data: { openedAt: hoursAgo(2) },
      });
      const body = offlineSale();

      const response = await send(body);

      expect(response.status).toBe(200);
      const order = await prisma.order.findFirstOrThrow({
        include: { lines: true },
      });
      expect(order.createdAt.toISOString()).toBe(body.chargedAt);
      expect(order.syncedLateAt).toBeNull();
      expect(order.total).toBe(80);
      expect(order.lines[0].unitPrice).toBe(80);
    });

    it("joins a closed session, moving its expected cash and difference", async () => {
      await closeSession();

      const response = await send(offlineSale());

      expect(response.status).toBe(200);
      const order = await prisma.order.findFirstOrThrow();
      expect(order.syncedLateAt).not.toBeNull();
      const session = await prisma.cashSession.findUniqueOrThrow({
        where: { id: sessionId },
      });
      expect(session.expectedCash).toBe(980n);
      expect(session.difference).toBe(20n);
    });

    it("leaves the cash figures alone for a card sale, but still marks it", async () => {
      await closeSession();

      await send(offlineSale({ payments: [card(80)] }));

      const session = await prisma.cashSession.findUniqueOrThrow({
        where: { id: sessionId },
      });
      expect(session.expectedCash).toBe(900n);
      expect(session.difference).toBe(100n);
      expect(
        (await prisma.order.findFirstOrThrow()).syncedLateAt,
      ).not.toBeNull();
    });

    it("counts a late sale once when it is sent again", async () => {
      await closeSession();
      const body = offlineSale();

      const first = await send(body);
      const second = await send(body);

      expect(second.body.data.id).toBe(first.body.data.id);
      const session = await prisma.cashSession.findUniqueOrThrow({
        where: { id: sessionId },
      });
      expect(session.expectedCash).toBe(980n);
    });

    it("rejects a sale charged outside the life of the session", async () => {
      await closeSession();

      const response = await send(
        offlineSale({ chargedAt: hoursAgo(0.5).toISOString() }),
      );

      expect(response.status).toBe(409);
      expect(await prisma.order.count()).toBe(0);
      const session = await prisma.cashSession.findUniqueOrThrow({
        where: { id: sessionId },
      });
      expect(session.expectedCash).toBe(900n);
    });

    it("rejects a session that does not exist with 404", async () => {
      const response = await send(
        offlineSale({ cashSessionId: sessionId + 99 }),
      );

      expect(response.status).toBe(404);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects a price sent without the session it was charged in", async () => {
      const response = await send({
        clientId: randomUUID(),
        lines: [{ productId: breadId, quantity: 1, unitPrice: 1 }],
        payments: [cash(1)],
      });

      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects a session without the time, and the time without the session", async () => {
      const { chargedAt, ...withoutTime } = offlineSale();
      const { cashSessionId, ...withoutSession } = offlineSale();

      const responses = await Promise.all([
        send(withoutTime),
        send(withoutSession),
      ]);

      expect(responses.map((response) => response.status)).toEqual([400, 400]);
    });
  });

  describe("GET /", () => {
    beforeEach(async () => {
      await sell([{ productId: coffeeId, quantity: 1 }], [card(303)]);
      const pending = await sell(
        [{ productId: breadId, quantity: 1 }],
        [card(100)],
      );
      await prisma.order.update({
        where: { id: pending.body.data.id },
        data: { status: "PENDING" },
      });
    });

    it("lists orders without lines unless populated", async () => {
      const response = await api.get("/api/orders");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].lines).toBeUndefined();
    });

    it("filters by status", async () => {
      const response = await api.get("/api/orders?status=PAID");

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe("PAID");
    });

    it("rejects an unknown populate entity with 400", async () => {
      const response = await api.get("/api/orders?populate=nope");

      expect(response.status).toBe(400);
    });
  });

  describe("GET /:id", () => {
    it("returns 404 for a missing order", async () => {
      const response = await api.get("/api/orders/9999");

      expect(response.status).toBe(404);
    });
  });
});
