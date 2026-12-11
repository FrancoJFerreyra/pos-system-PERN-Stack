import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { adminAgent } from "../../../tests/users.js";

const coffee = { name: "Coffee", sku: "COF-1", price: 250, taxRate: 21 };

let api: Awaited<ReturnType<typeof adminAgent>>;

describe("/api/products", () => {
  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
  });

  describe("POST /", () => {
    it("creates a product storing the price as integer cents", async () => {
      const response = await api.post("/api/products").send(coffee);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        name: "Coffee",
        sku: "COF-1",
        price: 250,
        taxRate: 21,
        isActive: true,
      });
      expect(await prisma.product.count()).toBe(1);
    });

    it("rejects an invalid body with 400 and persists nothing", async () => {
      const response = await api
        .post("/api/products")
        .send({ ...coffee, price: 0 });

      expect(response.status).toBe(400);
      expect(await prisma.product.count()).toBe(0);
    });

    it("rejects a price above the storable range with 400", async () => {
      const response = await api
        .post("/api/products")
        .send({ name: "Gold", sku: "GLD-1", price: 2147483648, taxRate: 0 });

      expect(response.status).toBe(400);
      expect(await prisma.product.count()).toBe(0);
    });

    it("rejects a duplicated sku with 409", async () => {
      await prisma.product.create({ data: { ...coffee } });

      const response = await api.post("/api/products").send(coffee);

      expect(response.status).toBe(409);
    });

    it("rejects a non-existent categoryId with 400", async () => {
      const response = await api
        .post("/api/products")
        .send({ ...coffee, categoryId: 9999 });

      expect(response.status).toBe(400);
    });
  });

  describe("GET /", () => {
    beforeEach(async () => {
      const drinks = await prisma.category.create({ data: { name: "Drinks" } });
      await prisma.product.createMany({
        data: [
          { ...coffee, categoryId: drinks.id },
          { name: "Cake", sku: "CAK-1", price: 450, isActive: false },
          { name: "Tea", sku: "TEA-1", price: 200, categoryId: drinks.id },
        ],
      });
    });

    it("lists every product without filters", async () => {
      const response = await api.get("/api/products");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(3);
    });

    it("filters by name case-insensitively", async () => {
      const response = await api.get("/api/products?name=COF");

      expect(response.body.data.map((p: { sku: string }) => p.sku)).toEqual([
        "COF-1",
      ]);
    });

    it("filters by price range", async () => {
      const response = await api.get("/api/products?minPrice=210&maxPrice=300");

      expect(response.body.data.map((p: { sku: string }) => p.sku)).toEqual([
        "COF-1",
      ]);
    });

    it("filters by isActive", async () => {
      const response = await api.get("/api/products?isActive=false");

      expect(response.body.data.map((p: { sku: string }) => p.sku)).toEqual([
        "CAK-1",
      ]);
    });

    it("filters by categoryId", async () => {
      const drinks = await prisma.category.findFirstOrThrow();

      const response = await api.get(`/api/products?categoryId=${drinks.id}`);

      expect(response.body.data).toHaveLength(2);
    });

    it("filters by ids, keeping inactive products and skipping unknown ones", async () => {
      const products = await prisma.product.findMany({
        orderBy: { id: "asc" },
      });
      const [coffeeRow, cakeRow] = products;

      const response = await api.get(
        `/api/products?ids=${coffeeRow.id},${cakeRow.id},9999`,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.map((p: { sku: string }) => p.sku)).toEqual([
        "COF-1",
        "CAK-1",
      ]);
      expect(response.body.meta.total).toBe(2);
    });

    it.each(["abc", "0", "1,,2", "1,x", ""])(
      "rejects ids=%j with 400",
      async (ids) => {
        const response = await api.get(`/api/products?ids=${ids}`);

        expect(response.status).toBe(400);
      },
    );

    it("rejects more than 100 ids with 400", async () => {
      const ids = Array.from({ length: 101 }, (_, i) => i + 1).join(",");

      const response = await api.get(`/api/products?ids=${ids}`);

      expect(response.status).toBe(400);
    });

    it("populates the category when requested", async () => {
      const response = await api.get(
        "/api/products?sku=COF-1&populate=category",
      );

      expect(response.body.data[0].category).toMatchObject({ name: "Drinks" });
    });

    it("rejects maxPrice lower than minPrice with 400", async () => {
      const response = await api.get("/api/products?minPrice=500&maxPrice=100");

      expect(response.status).toBe(400);
    });
  });

  describe("GET /:id", () => {
    it("returns the product", async () => {
      const product = await prisma.product.create({ data: coffee });

      const response = await api.get(`/api/products/${product.id}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({ id: product.id });
    });

    it("returns 404 when it does not exist", async () => {
      const response = await api.get("/api/products/9999");

      expect(response.status).toBe(404);
    });

    it("populates the category when requested", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });
      const product = await prisma.product.create({
        data: { ...coffee, categoryId: category.id },
      });

      const response = await api.get(
        `/api/products/${product.id}?populate=category`,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.category).toMatchObject({ name: "Drinks" });
    });
  });

  describe("PUT /:id", () => {
    it("updates only the given fields and answers 201", async () => {
      const product = await prisma.product.create({ data: coffee });

      const response = await api
        .put(`/api/products/${product.id}`)
        .send({ price: 300 });

      expect(response.status).toBe(201);
      expect(response.body.data).toMatchObject({ price: 300, name: "Coffee" });
    });

    it("returns 404 when it does not exist", async () => {
      const response = await api.put("/api/products/9999").send({ price: 300 });

      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /:id", () => {
    it("deletes the product", async () => {
      const product = await prisma.product.create({ data: coffee });

      const response = await api.delete(`/api/products/${product.id}`);

      expect(response.status).toBe(200);
      expect(await prisma.product.count()).toBe(0);
    });

    it("returns 404 when it does not exist", async () => {
      const response = await api.delete("/api/products/9999");

      expect(response.status).toBe(404);
    });
  });
});
