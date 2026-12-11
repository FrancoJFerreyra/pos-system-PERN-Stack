import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { adminAgent, createUser } from "../../../tests/users.js";

const TOTAL = 5;
const range = () => Array.from({ length: TOTAL }, (_, index) => index + 1);

// Every list answers `{ data, meta }`. Each seed leaves exactly TOTAL rows.
const lists = [
  {
    path: "/api/products",
    seed: () =>
      prisma.product.createMany({
        data: range().map((n) => ({
          name: `Product ${n}`,
          sku: `SKU-${n}`,
          price: 100,
          taxRate: 21,
        })),
      }),
  },
  {
    path: "/api/categories",
    seed: () =>
      prisma.category.createMany({
        data: range().map((n) => ({ name: `Category ${n}` })),
      }),
  },
  {
    path: "/api/users",
    // The admin that makes the requests is the first one.
    seed: async () => {
      for (const n of range().slice(1)) await createUser(`user${n}`);
    },
  },
  {
    path: "/api/orders",
    seed: () =>
      prisma.order.createMany({
        data: range().map(() => ({
          status: "PAID" as const,
          subtotal: 100,
          taxTotal: 0,
          total: 100,
        })),
      }),
  },
  {
    path: "/api/cash-sessions",
    seed: () =>
      prisma.cashSession.createMany({
        data: range().map(() => ({
          status: "CLOSED" as const,
          openingFloat: 0,
          closedAt: new Date(),
        })),
      }),
  },
];

let api: Awaited<ReturnType<typeof adminAgent>>;

describe.each(lists)("GET $path pagination", ({ path, seed }) => {
  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
    await seed();
  });

  it("answers the first page of 20 by default", async () => {
    const response = await api.get(path);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(TOTAL);
    expect(response.body.meta).toEqual({
      page: 1,
      pageSize: 20,
      pageCount: 1,
      total: TOTAL,
    });
  });

  it("answers the requested page and its meta", async () => {
    const response = await api.get(`${path}?page=2&pageSize=2`);

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toEqual({
      page: 2,
      pageSize: 2,
      pageCount: 3,
      total: TOTAL,
    });
  });

  it("holds what is left on the last page", async () => {
    const response = await api.get(`${path}?page=3&pageSize=2`);

    expect(response.body.data).toHaveLength(1);
  });

  it("answers an empty page, with the totals, past the last one", async () => {
    const response = await api.get(`${path}?page=4&pageSize=2`);

    expect(response.status).toBe(200);
    expect(response.body.data).toEqual([]);
    expect(response.body.meta).toMatchObject({ page: 4, total: TOTAL });
  });

  it("walks every row once, in a stable order", async () => {
    const ids: number[] = [];
    for (const page of [1, 2, 3]) {
      const response = await api.get(`${path}?page=${page}&pageSize=2`);
      ids.push(...response.body.data.map((row: { id: number }) => row.id));
    }

    expect(new Set(ids).size).toBe(TOTAL);
    expect(ids).toHaveLength(TOTAL);
  });

  it.each(["page=0", "page=abc", "pageSize=0", "pageSize=101"])(
    "rejects %s with 400",
    async (query) => {
      const response = await api.get(`${path}?${query}`);

      expect(response.status).toBe(400);
    },
  );
});

describe("pagination with filters", () => {
  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
    await prisma.product.createMany({
      data: range().map((n) => ({
        name: `Product ${n}`,
        sku: `SKU-${n}`,
        price: 100,
        taxRate: 21,
        isActive: n <= 3,
      })),
    });
  });

  it("counts only the rows that match", async () => {
    const response = await api.get("/api/products?isActive=true&pageSize=2");

    expect(response.body.data).toHaveLength(2);
    expect(response.body.meta).toMatchObject({ total: 3, pageCount: 2 });
  });
});
