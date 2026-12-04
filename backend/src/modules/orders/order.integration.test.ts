import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const coffee = { name: "Coffee", sku: "COF-1", price: 250, taxRate: 21 };
const bread = { name: "Bread", sku: "BRD-1", price: 100, taxRate: 0 };

describe("/api/orders", () => {
  let coffeeId: number;
  let breadId: number;

  beforeEach(async () => {
    await resetDatabase();
    coffeeId = (await prisma.product.create({ data: coffee })).id;
    breadId = (await prisma.product.create({ data: bread })).id;
  });

  describe("POST /", () => {
    it("creates an order with snapshot lines and tax added on top", async () => {
      const response = await request(app)
        .post("/api/orders")
        .send({
          lines: [
            { productId: coffeeId, quantity: 2 },
            { productId: breadId, quantity: 1 },
          ],
        });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        status: "PENDING",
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
      const created = await request(app)
        .post("/api/orders")
        .send({ lines: [{ productId: coffeeId, quantity: 1 }] });
      await prisma.product.update({
        where: { id: coffeeId },
        data: { price: 999 },
      });

      const response = await request(app).get(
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

        const response = await request(app)
          .post("/api/orders")
          .send({ lines: [{ productId: coffeeId, quantity }] });

        expect(response.status).toBe(400);
        expect(await prisma.order.count()).toBe(0);
      },
    );

    it("accepts the largest quantity", async () => {
      const response = await request(app)
        .post("/api/orders")
        .send({ lines: [{ productId: breadId, quantity: 10000 }] });

      expect(response.status).toBe(200);
      expect(response.body.data.total).toBe(1000000);
    });

    it("rejects an empty order with 400 and persists nothing", async () => {
      const response = await request(app)
        .post("/api/orders")
        .send({ lines: [] });

      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects a non-existent product with 404 and persists nothing", async () => {
      const response = await request(app)
        .post("/api/orders")
        .send({ lines: [{ productId: 9999, quantity: 1 }] });

      expect(response.status).toBe(404);
      expect(await prisma.order.count()).toBe(0);
    });

    it("rejects an inactive product with 400 and persists nothing", async () => {
      await prisma.product.update({
        where: { id: coffeeId },
        data: { isActive: false },
      });

      const response = await request(app)
        .post("/api/orders")
        .send({ lines: [{ productId: coffeeId, quantity: 1 }] });

      expect(response.status).toBe(400);
      expect(await prisma.order.count()).toBe(0);
    });
  });

  describe("GET /", () => {
    beforeEach(async () => {
      await request(app)
        .post("/api/orders")
        .send({ lines: [{ productId: coffeeId, quantity: 1 }] });
      const paid = await request(app)
        .post("/api/orders")
        .send({ lines: [{ productId: breadId, quantity: 1 }] });
      await prisma.order.update({
        where: { id: paid.body.data.id },
        data: { status: "PAID" },
      });
    });

    it("lists orders without lines unless populated", async () => {
      const response = await request(app).get("/api/orders");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(2);
      expect(response.body.data[0].lines).toBeUndefined();
    });

    it("filters by status", async () => {
      const response = await request(app).get("/api/orders?status=PAID");

      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].status).toBe("PAID");
    });

    it("rejects an unknown populate entity with 400", async () => {
      const response = await request(app).get("/api/orders?populate=nope");

      expect(response.status).toBe(400);
    });
  });

  describe("GET /:id", () => {
    it("returns 404 for a missing order", async () => {
      const response = await request(app).get("/api/orders/9999");

      expect(response.status).toBe(404);
    });
  });
});
