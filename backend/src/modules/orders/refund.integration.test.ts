import { randomUUID } from "node:crypto";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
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

let api: Awaited<ReturnType<typeof adminAgent>>;

type Sale = {
  id: number;
  lineId: number;
  sessionId: number;
  paymentIntentId: string;
};

/** Three breads at 1.00 plus 21% tax: 3.63, paid 2.00 by card and 1.63 cash. */
const sell = async (): Promise<Sale> => {
  const open =
    (await prisma.cashSession.findFirst({ where: { status: "OPEN" } })) ??
    (await prisma.cashSession.create({ data: { openingFloat: 1000 } }));
  const product = await prisma.product.upsert({
    where: { sku: "BRD-1" },
    update: {},
    create: { name: "Bread", sku: "BRD-1", price: 100, taxRate: 21 },
  });
  const card = paidCard(200);
  const response = await api
    .post("/api/orders")
    .send({
      clientId: randomUUID(),
      lines: [{ productId: product.id, quantity: 3 }],
      payments: [card, { method: "CASH", amount: 163, tendered: 200 }],
    })
    .expect(200);
  return {
    id: response.body.data.id,
    lineId: response.body.data.lines[0].id,
    sessionId: open.id,
    paymentIntentId: card.paymentIntentId,
  };
};

/** One unit is 1.21, two are 2.42. */
const refundOf = (
  sale: Sale,
  quantity = 1,
  payments = [{ method: "CASH", amount: 121 * quantity }],
) => ({
  lines: [{ orderLineId: sale.lineId, quantity }],
  payments,
  reason: "Stale",
});

const refund = (orderId: number | string, body: object) =>
  api.post(`/api/orders/${orderId}/refunds`).send(body);

const close = (sessionId: number) =>
  api
    .post(`/api/cash-sessions/${sessionId}/close`)
    .send({ countedCash: 0 })
    .expect(200);

const readOrder = (id: number, authorization?: string) => {
  const request = api.get(`/api/orders/${id}?populate=payments,refunds`);
  return authorization ? request.set("Authorization", authorization) : request;
};

const findOrder = (id: number) =>
  prisma.order.findUniqueOrThrow({ where: { id } });

const logInAs = async (role: "CASHIER" | "MANAGER") => {
  const username = role.toLowerCase();
  await createUser(username, { role });
  return logIn(username);
};

describe("refunds", () => {
  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
  });

  describe("POST /api/orders/:id/refunds", () => {
    it("records what was returned and who returned it", async () => {
      const sale = await sell();
      const authorization = await logInAs("MANAGER");
      const manager = await prisma.user.findUniqueOrThrow({
        where: { username: "manager" },
      });

      const response = await refund(sale.id, {
        ...refundOf(sale),
        reason: "  Stale  ",
        userId: 999,
        total: 1,
      }).set("Authorization", authorization);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        orderId: sale.id,
        cashSessionId: sale.sessionId,
        userId: manager.id,
        total: 121,
        reason: "Stale",
        lines: [
          { orderLineId: sale.lineId, quantity: 1, subtotal: 100, tax: 21 },
        ],
        payments: [{ method: "CASH", amount: 121 }],
      });
      expect(await findOrder(sale.id)).toMatchObject({
        status: "PAID",
        total: 363,
        refundedTotal: 121,
      });
    });

    it("adds up partial refunds to exactly what was sold", async () => {
      const sale = await sell();

      // Two units are 2.42, more than the 1.63 paid in cash.
      await refund(sale.id, refundOf(sale, 2)).expect(400);
      await refund(
        sale.id,
        refundOf(sale, 2, [
          { method: "CARD", amount: 200 },
          { method: "CASH", amount: 42 },
        ]),
      ).expect(200);
      await refund(sale.id, refundOf(sale)).expect(200);

      expect((await findOrder(sale.id)).refundedTotal).toBe(363);
    });

    it.each([
      ["no lines", { lines: [] }],
      ["no reason", { reason: "  " }],
      ["more units than sold", { lines: 4 }],
      ["payments short of the total", { payments: 120 }],
      ["payments over the total", { payments: 122 }],
      ["a method twice", { payments: "twice" }],
      ["a line of another sale", { lines: "foreign" }],
    ])("rejects %s with 400 and records nothing", async (_, change) => {
      const sale = await sell();
      const other = await sell();
      const body = {
        ...refundOf(sale),
        ...("reason" in change && { reason: change.reason }),
        ...("lines" in change && {
          lines:
            change.lines === 4
              ? [{ orderLineId: sale.lineId, quantity: 4 }]
              : change.lines === "foreign"
                ? [{ orderLineId: other.lineId, quantity: 1 }]
                : change.lines,
        }),
        ...("payments" in change && {
          payments:
            change.payments === "twice"
              ? [
                  { method: "CASH", amount: 100 },
                  { method: "CASH", amount: 21 },
                ]
              : [{ method: "CASH", amount: change.payments }],
        }),
      };

      const response = await refund(sale.id, body);

      expect(response.status).toBe(400);
      expect(await prisma.refund.count()).toBe(0);
      expect((await findOrder(sale.id)).refundedTotal).toBe(0);
    });

    it("never gives back by one method more than it received", async () => {
      const sale = await sell();
      await refund(sale.id, refundOf(sale)).expect(200);

      // 163 came in cash and 121 already went out.
      const tooMuch = await refund(sale.id, refundOf(sale));
      const split = await refund(
        sale.id,
        refundOf(sale, 1, [
          { method: "CASH", amount: 42 },
          { method: "CARD", amount: 79 },
        ]),
      );

      expect(tooMuch.status).toBe(400);
      expect(split.status).toBe(200);
      expect(await prisma.refund.count()).toBe(2);
    });

    it("never refunds a unit twice under concurrent requests", async () => {
      const sale = await sell();
      const body = refundOf(sale, 2, [{ method: "CARD", amount: 200 }]);
      body.payments.push({ method: "CASH", amount: 42 });

      const responses = await Promise.all(
        Array.from({ length: 4 }, () => refund(sale.id, body)),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 400, 400, 400,
      ]);
      expect((await findOrder(sale.id)).refundedTotal).toBe(242);
    });

    it("answers 404 for an unknown sale and 400 for a bad id", async () => {
      const sale = await sell();

      await refund(999, refundOf(sale)).expect(404);
      await refund("abc", refundOf(sale)).expect(400);
    });

    it("needs an open session", async () => {
      const sale = await sell();
      await close(sale.sessionId);

      const response = await refund(sale.id, refundOf(sale));

      expect(response.status).toBe(409);
      expect(await prisma.refund.count()).toBe(0);
    });

    it("charges the cash to the session where it was handed back", async () => {
      const sale = await sell();
      await close(sale.sessionId);
      const next = await prisma.cashSession.create({
        data: { openingFloat: 1000 },
      });

      await refund(sale.id, refundOf(sale)).expect(200);
      const response = await close(next.id);

      expect(response.body.data.expectedCash).toBe(1000 - 121);
    });

    it("leaves card refunds out of the drawer", async () => {
      const sale = await sell();
      await refund(
        sale.id,
        refundOf(sale, 1, [{ method: "CARD", amount: 121 }]),
      ).expect(200);

      const response = await close(sale.sessionId);

      expect(response.body.data.expectedCash).toBe(1000 + 163);
    });

    describe("by card", () => {
      const byCard = (sale: Sale) =>
        refundOf(sale, 1, [{ method: "CARD", amount: 121 }]);

      it("gives the money back through Stripe and keeps its refund id", async () => {
        const sale = await sell();

        const response = await refund(sale.id, byCard(sale)).expect(200);

        expect(refundedAmounts(sale.paymentIntentId)).toEqual([121]);
        expect(response.body.data.payments).toEqual([
          expect.objectContaining({
            method: "CARD",
            amount: 121,
            stripePaymentIntentId: sale.paymentIntentId,
            stripeRefundId: expect.stringMatching(/^re_/),
          }),
        ]);
      });

      it("asks Stripe for each partial refund, even of the same amount", async () => {
        const sale = await sell();
        const half = [
          { method: "CARD", amount: 60 },
          { method: "CASH", amount: 61 },
        ];

        await refund(sale.id, refundOf(sale, 1, half)).expect(200);
        await refund(sale.id, refundOf(sale, 1, half)).expect(200);

        expect(refundedAmounts(sale.paymentIntentId)).toEqual([60, 60]);
      });

      it("does not call Stripe for the cash part", async () => {
        const sale = await sell();

        await refund(sale.id, refundOf(sale)).expect(200);

        expect(refundedAmounts(sale.paymentIntentId)).toEqual([]);
      });

      it("records nothing when Stripe does not answer", async () => {
        const sale = await sell();
        setRefundsDown(true);

        const response = await refund(sale.id, byCard(sale));
        setRefundsDown(false);

        expect(response.status).toBe(503);
        expect(await prisma.refund.count()).toBe(0);
        expect((await findOrder(sale.id)).refundedTotal).toBe(0);
      });

      it("only records it for a card sale from before Stripe", async () => {
        const sale = await sell();
        await prisma.payment.updateMany({
          where: { orderId: sale.id, method: "CARD" },
          data: { stripePaymentIntentId: null },
        });

        const response = await refund(sale.id, byCard(sale)).expect(200);

        expect(response.body.data.payments).toEqual([
          expect.objectContaining({ amount: 121, stripeRefundId: null }),
        ]);
        expect(refundedAmounts(sale.paymentIntentId)).toEqual([]);
      });
    });

    it("cannot push refundedTotal past the total in the database", async () => {
      const sale = await sell();

      await expect(
        prisma.order.update({
          where: { id: sale.id },
          data: { refundedTotal: 364 },
        }),
      ).rejects.toThrow();
    });
  });

  describe("GET /api/orders/:id/refundable", () => {
    it("tells what is left by line and by method", async () => {
      const sale = await sell();
      await refund(sale.id, refundOf(sale)).expect(200);

      const response = await api.get(`/api/orders/${sale.id}/refundable`);

      expect(response.status).toBe(200);
      expect(response.body.data).toEqual({
        lines: [
          {
            orderLineId: sale.lineId,
            productName: "Bread",
            quantity: 2,
            refundedQuantity: 1,
            lineSubtotal: 300,
            lineTax: 63,
          },
        ],
        available: { CASH: 42, CARD: 200 },
      });
    });

    it("answers 404 for an unknown sale", async () => {
      await api.get("/api/orders/999/refundable").expect(404);
    });
  });

  describe("reading a sale", () => {
    it("shows amounts and who refunded, with what was kept", async () => {
      const sale = await sell();
      await refund(sale.id, refundOf(sale)).expect(200);
      const cashier = await logInAs("CASHIER");

      const response = await readOrder(sale.id, cashier);
      const list = await api.get("/api/orders");

      expect(response.body.data).toMatchObject({
        total: 363,
        refundedTotal: 121,
        netTotal: 242,
        refunds: [
          {
            total: 121,
            reason: "Stale",
            user: { username: "root" },
            lines: [{ quantity: 1, orderLine: { productName: "Bread" } }],
          },
        ],
      });
      expect(response.body.data.refunds[0].user.passwordHash).toBeUndefined();
      expect(response.body.data.refunds[0].cashSession).toBeUndefined();
      expect(list.body.data[0]).toMatchObject({ netTotal: 242 });
    });

    it.each(["CASHIER", "MANAGER"] as const)(
      "hides the methods from a %s while the refund's session is open",
      async (role) => {
        const sale = await sell();
        await close(sale.sessionId);
        await prisma.cashSession.create({ data: { openingFloat: 0 } });
        await refund(sale.id, refundOf(sale)).expect(200);
        const authorization = await logInAs(role);

        const response = await readOrder(sale.id, authorization);

        // The sale's session is closed, so how it was paid is no secret.
        expect(response.body.data.payments).toHaveLength(2);
        expect(response.body.data.refunds[0].payments).toBeUndefined();
        expect(response.body.data.refunds[0].total).toBe(121);
      },
    );

    it("shows the methods to an admin, and to all once closed", async () => {
      const sale = await sell();
      await refund(sale.id, refundOf(sale)).expect(200);
      const cashier = await logInAs("CASHIER");
      const asAdmin = await readOrder(sale.id);
      await close(sale.sessionId);

      const afterClose = await readOrder(sale.id, cashier);

      const payments = [{ method: "CASH", amount: 121 }];
      expect(asAdmin.body.data.refunds[0].payments).toMatchObject(payments);
      expect(afterClose.body.data.refunds[0].payments).toMatchObject(payments);
    });
  });
});
