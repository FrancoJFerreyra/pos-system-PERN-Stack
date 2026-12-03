import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

describe("/api/categories", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  describe("POST /", () => {
    it("creates a category and wraps it in the { data } envelope", async () => {
      const response = await request(app)
        .post("/api/categories")
        .send({ name: "Drinks" });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({ name: "Drinks" });
      expect(await prisma.category.count()).toBe(1);
    });

    it("rejects an empty name with 400 and persists nothing", async () => {
      const response = await request(app)
        .post("/api/categories")
        .send({ name: "" });

      expect(response.status).toBe(400);
      expect(await prisma.category.count()).toBe(0);
    });

    it("rejects a duplicated name with 409", async () => {
      await prisma.category.create({ data: { name: "Drinks" } });

      const response = await request(app)
        .post("/api/categories")
        .send({ name: "Drinks" });

      expect(response.status).toBe(409);
    });
  });

  describe("GET /", () => {
    it("lists categories filtering by name case-insensitively", async () => {
      await prisma.category.createMany({
        data: [{ name: "Drinks" }, { name: "Food" }],
      });

      const response = await request(app).get("/api/categories?name=drin");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].name).toBe("Drinks");
    });

    it("populates products when requested", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });
      await prisma.product.create({
        data: {
          name: "Coffee",
          sku: "COF-1",
          price: 250,
          categoryId: category.id,
        },
      });

      const response = await request(app).get(
        "/api/categories?populate=products",
      );

      expect(response.status).toBe(200);
      expect(response.body.data[0].products).toHaveLength(1);
    });

    it("rejects an unknown populate entity with 400", async () => {
      const response = await request(app).get("/api/categories?populate=nope");

      expect(response.status).toBe(400);
    });
  });

  describe("GET /:id", () => {
    it("returns the category", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });

      const response = await request(app).get(`/api/categories/${category.id}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({ id: category.id });
    });

    it("returns 404 when it does not exist", async () => {
      const response = await request(app).get("/api/categories/9999");

      expect(response.status).toBe(404);
    });

    it("populates products when requested", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });

      const response = await request(app).get(
        `/api/categories/${category.id}?populate=products`,
      );

      expect(response.status).toBe(200);
      expect(response.body.data.products).toEqual([]);
    });
  });

  describe("PUT /:id", () => {
    it("updates the category and answers 201", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });

      const response = await request(app)
        .put(`/api/categories/${category.id}`)
        .send({ name: "Beverages" });

      expect(response.status).toBe(201);
      expect(response.body.data.name).toBe("Beverages");
      const stored = await prisma.category.findUnique({
        where: { id: category.id },
      });
      expect(stored?.name).toBe("Beverages");
    });

    it("returns 404 when it does not exist", async () => {
      const response = await request(app)
        .put("/api/categories/9999")
        .send({ name: "Beverages" });

      expect(response.status).toBe(404);
    });
  });

  describe("DELETE /:id", () => {
    it("deletes the category", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });

      const response = await request(app).delete(
        `/api/categories/${category.id}`,
      );

      expect(response.status).toBe(200);
      expect(await prisma.category.count()).toBe(0);
    });

    it("keeps its products and unlinks them (onDelete: SetNull)", async () => {
      const category = await prisma.category.create({
        data: { name: "Drinks" },
      });
      const product = await prisma.product.create({
        data: {
          name: "Coffee",
          sku: "COF-1",
          price: 250,
          categoryId: category.id,
        },
      });

      await request(app).delete(`/api/categories/${category.id}`);

      const stored = await prisma.product.findUnique({
        where: { id: product.id },
      });
      expect(stored?.categoryId).toBeNull();
    });

    it("returns 404 when it does not exist", async () => {
      const response = await request(app).delete("/api/categories/9999");

      expect(response.status).toBe(404);
    });
  });
});
