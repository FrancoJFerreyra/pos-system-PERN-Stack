import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import type { OrderStatus } from "@/generated/prisma/enums.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";
import { reportService } from "./report.service.js";

const MADRID = "Europe/Madrid";
/** 10 March 2026, 15:30 in Madrid (UTC+1). */
const NOW = new Date("2026-03-10T14:30:00Z");

let sessionId: number;
let userId: number;

type SaleOptions = {
  product?: string;
  quantity?: number;
  total?: number;
  status?: OrderStatus;
};

const sell = (
  at: string,
  {
    product = "Bread",
    quantity = 1,
    total = 1000,
    status = "PAID",
  }: SaleOptions = {},
) =>
  prisma.order.create({
    data: {
      status,
      subtotal: total,
      taxTotal: 0,
      total,
      createdAt: new Date(at),
      lines: {
        create: {
          quantity,
          productName: product,
          productSku: product,
          unitPrice: total,
          taxRate: 0,
          lineSubtotal: total,
          lineTax: 0,
        },
      },
    },
    include: { lines: true },
  });

const refund = (
  order: Awaited<ReturnType<typeof sell>>,
  at: string,
  { quantity = 1, total = 1000 } = {},
) =>
  prisma.refund.create({
    data: {
      total,
      reason: "Stale",
      createdAt: new Date(at),
      orderId: order.id,
      cashSessionId: sessionId,
      userId,
      lines: {
        create: {
          quantity,
          subtotal: total,
          tax: 0,
          orderLineId: order.lines[0]!.id,
        },
      },
    },
  });

const salesReport = () => reportService.getSales(MADRID, NOW);
const revenueReport = () => reportService.getRevenue(MADRID, NOW);

describe("reports", () => {
  beforeEach(async () => {
    await resetDatabase();
    const session = await prisma.cashSession.create({
      data: { openingFloat: 0 },
    });
    sessionId = session.id;
    userId = (await createUser("ana")).id;
  });
  afterAll(() => prisma.$disconnect());

  describe("revenue", () => {
    it("adds up today by hour and the month by day, up to now", async () => {
      await sell("2026-03-10T08:10:00Z", { total: 500 });
      await sell("2026-03-10T08:50:00Z", { total: 700 });
      await sell("2026-03-02T12:00:00Z", { total: 300 });

      const { today, month } = await revenueReport();

      expect(today.total).toBe(1200);
      expect(today.byHour).toHaveLength(16);
      expect(today.byHour[9]).toEqual({ hour: 9, amount: 1200 });
      expect(today.byHour[10]).toEqual({ hour: 10, amount: 0 });
      expect(month.total).toBe(1500);
      expect(month.byDay).toHaveLength(10);
      expect(month.byDay[1]).toEqual({ day: 2, amount: 300 });
    });

    it("takes a refund off the day it was made, not the day of the sale", async () => {
      const sale = await sell("2026-03-09T12:00:00Z", { total: 3000 });
      await refund(sale, "2026-03-10T09:00:00Z", { total: 1000 });

      const { today, month } = await revenueReport();

      expect(today.total).toBe(-1000);
      expect(month.byDay[8]).toEqual({ day: 9, amount: 3000 });
      expect(month.byDay[9]).toEqual({ day: 10, amount: -1000 });
      expect(month.total).toBe(2000);
    });

    it("cuts days and months at local midnight", async () => {
      // 23:30Z is already the next day in Madrid.
      await sell("2026-02-28T22:30:00Z", { total: 100 });
      await sell("2026-02-28T23:30:00Z", { total: 200 });
      await sell("2026-03-09T23:30:00Z", { total: 400 });

      const { today, month } = await revenueReport();

      expect(today.byHour[0]).toEqual({ hour: 0, amount: 400 });
      expect(month.total).toBe(600);
      expect(month.byDay[0]).toEqual({ day: 1, amount: 200 });
    });

    it("counts paid sales only", async () => {
      await sell("2026-03-10T09:00:00Z", { status: "CANCELLED" });
      await sell("2026-03-10T09:00:00Z", { status: "PENDING" });

      expect((await revenueReport()).month.total).toBe(0);
    });

    it("adds amounts beyond 32 bits", async () => {
      await sell("2026-03-10T09:00:00Z", { total: 2_000_000_000 });
      await sell("2026-03-10T09:00:00Z", { total: 2_000_000_000 });

      expect((await revenueReport()).today.total).toBe(4_000_000_000);
    });
  });

  describe("sales", () => {
    it("counts the month's sales by day and by hour of the day", async () => {
      await sell("2026-03-02T08:00:00Z");
      await sell("2026-03-10T08:30:00Z");
      await sell("2026-02-10T08:30:00Z");

      const { byDay, byHour } = await salesReport();

      expect(byDay).toHaveLength(10);
      expect(byDay[1]).toEqual({ day: 2, count: 1 });
      expect(byDay[2]).toEqual({ day: 3, count: 0 });
      expect(byHour).toHaveLength(24);
      expect(byHour[9]).toEqual({ hour: 9, count: 2 });
    });

    it("ranks the five products with most units, net of what came back", async () => {
      const returned = await sell("2026-03-01T12:00:00Z", {
        product: "Milk",
        quantity: 10,
      });
      await refund(returned, "2026-03-02T12:00:00Z", { quantity: 9 });
      for (const [product, quantity] of [
        ["Bread", 7],
        ["Eggs", 6],
        ["Rice", 5],
        ["Salt", 4],
        ["Tea", 3],
      ] as const) {
        await sell("2026-03-03T12:00:00Z", { product, quantity });
      }
      await sell("2026-03-04T12:00:00Z", { product: "Tea", quantity: 5 });

      const { topProducts } = await salesReport();

      expect(topProducts).toEqual([
        { name: "Tea", quantity: 8 },
        { name: "Bread", quantity: 7 },
        { name: "Eggs", quantity: 6 },
        { name: "Rice", quantity: 5 },
        { name: "Salt", quantity: 4 },
      ]);
    });

    it("leaves out a product that came back entirely", async () => {
      const sale = await sell("2026-03-01T12:00:00Z");
      await refund(sale, "2026-03-02T12:00:00Z");

      expect((await salesReport()).topProducts).toEqual([]);
    });

    it("joins the sales of a renamed product under its latest name", async () => {
      const product = await prisma.product.create({
        data: { name: "Loaf", sku: "BRD-1", price: 100, taxRate: 0 },
      });
      for (const name of ["Bread", "Loaf"]) {
        const sale = await sell("2026-03-01T12:00:00Z", { product: name });
        await prisma.orderLine.updateMany({
          where: { orderId: sale.id },
          data: { productId: product.id },
        });
      }

      expect((await salesReport()).topProducts).toEqual([
        { name: "Loaf", quantity: 2 },
      ]);
    });
  });

  describe("over HTTP", () => {
    const get = async (path: string, username = "ana") =>
      request(app)
        .get(`/api/reports/${path}`)
        .set("Authorization", await logIn(username));

    it("shows a cashier the counts but not the money", async () => {
      const sales = await get(`sales?timeZone=${MADRID}`);
      const revenue = await get(`revenue?timeZone=${MADRID}`);

      expect(sales.status).toBe(200);
      expect(Object.keys(sales.body.data).sort()).toEqual([
        "byDay",
        "byHour",
        "topProducts",
      ]);
      expect(revenue.status).toBe(403);
    });

    it("shows a manager the money", async () => {
      await createUser("luis", { role: "MANAGER" });

      const response = await get(`revenue?timeZone=${MADRID}`, "luis");

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        today: { total: 0 },
        month: { total: 0 },
      });
    });

    // Postgres reads the sign of "+02:00" the other way round.
    it.each(["", "?timeZone=Mars/Base", "?timeZone=%2B02:00"])(
      "rejects the time zone of sales%s",
      async (query) => {
        expect((await get(`sales${query}`)).status).toBe(400);
      },
    );
  });
});
