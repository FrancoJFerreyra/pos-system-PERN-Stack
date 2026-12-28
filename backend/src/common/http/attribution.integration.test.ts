import { randomUUID } from "node:crypto";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";
import { paidCard } from "../../../tests/fake-stripe.js";

vi.mock(
  "@/lib/stripe.js",
  async () => (await import("../../../tests/fake-stripe.js")).fakeStripeModule,
);

const ACTOR_KEYS = ["id", "lastname", "name", "username"];

const agentOf = async (username: string) => {
  const user = await createUser(username, { role: "ADMIN", name: username });
  return {
    id: user.id,
    api: request.agent(app).set("Authorization", await logIn(username)),
  };
};

describe("who made a sale and who opened or closed a register", () => {
  let ana: Awaited<ReturnType<typeof agentOf>>;
  let ben: Awaited<ReturnType<typeof agentOf>>;
  let productId: number;

  beforeEach(async () => {
    await resetDatabase();
    ana = await agentOf("ana");
    ben = await agentOf("ben");
    productId = (
      await prisma.product.create({
        data: { name: "Coffee", sku: "COF-1", price: 250, taxRate: 0 },
      })
    ).id;
  });

  const sell = (api: typeof ana.api) =>
    api.post("/api/orders").send({
      clientId: randomUUID(),
      lines: [{ productId, quantity: 1 }],
      payments: [paidCard(250)],
    });

  describe("orders", () => {
    it("records the user that made the sale", async () => {
      await ana.api.post("/api/cash-sessions").send({ openingFloat: 0 });

      const created = await sell(ben.api);

      expect(created.status).toBe(200);
      const stored = await prisma.order.findUniqueOrThrow({
        where: { id: created.body.data.id },
      });
      expect(stored.userId).toBe(ben.id);
    });

    it("exposes the seller only through populate, without secrets", async () => {
      await ana.api.post("/api/cash-sessions").send({ openingFloat: 0 });
      await sell(ben.api);

      const plain = await ana.api.get("/api/orders");
      const populated = await ana.api.get("/api/orders?populate=user");

      expect(plain.body.data[0].user).toBeUndefined();
      expect(Object.keys(populated.body.data[0].user).sort()).toEqual(
        ACTOR_KEYS,
      );
      expect(populated.body.data[0].user).toMatchObject({
        id: ben.id,
        username: "ben",
      });
    });

    it("shows no user for an order stored before sellers were recorded", async () => {
      await prisma.order.create({
        data: { status: "PAID", subtotal: 1, taxTotal: 0, total: 1 },
      });

      const response = await ana.api.get("/api/orders?populate=user");

      expect(response.body.data[0].userId).toBeNull();
      expect(response.body.data[0].user).toBeNull();
    });
  });

  describe("cash sessions", () => {
    it("records who opened it and leaves the closer empty while open", async () => {
      const opened = await ana.api
        .post("/api/cash-sessions")
        .send({ openingFloat: 100 });

      expect(opened.body.data).toMatchObject({
        openedById: ana.id,
        closedById: null,
      });
    });

    it("records who closed it, apart from who opened it", async () => {
      const { body } = await ana.api
        .post("/api/cash-sessions")
        .send({ openingFloat: 100 });

      const closed = await ben.api
        .post(`/api/cash-sessions/${body.data.id}/close`)
        .send({ countedCash: 100 });

      expect(closed.body.data).toMatchObject({
        openedById: ana.id,
        closedById: ben.id,
      });
    });

    it("keeps the closer empty when closing is refused", async () => {
      const { body } = await ana.api
        .post("/api/cash-sessions")
        .send({ openingFloat: 100 });
      await ana.api
        .post(`/api/cash-sessions/${body.data.id}/close`)
        .send({ countedCash: 100 });

      await ben.api
        .post(`/api/cash-sessions/${body.data.id}/close`)
        .send({ countedCash: 5 })
        .expect(409);

      const stored = await prisma.cashSession.findUniqueOrThrow({
        where: { id: body.data.id },
      });
      expect(stored.closedById).toBe(ana.id);
    });

    it("exposes both users only through populate, without secrets", async () => {
      const { body } = await ana.api
        .post("/api/cash-sessions")
        .send({ openingFloat: 100 });
      await ben.api
        .post(`/api/cash-sessions/${body.data.id}/close`)
        .send({ countedCash: 100 });

      const plain = await ana.api.get("/api/cash-sessions");
      const populated = await ana.api.get(
        "/api/cash-sessions?populate=openedBy,closedBy",
      );

      expect(plain.body.data[0].openedBy).toBeUndefined();
      const [session] = populated.body.data;
      expect(Object.keys(session.openedBy).sort()).toEqual(ACTOR_KEYS);
      expect(Object.keys(session.closedBy).sort()).toEqual(ACTOR_KEYS);
      expect(session.openedBy.username).toBe("ana");
      expect(session.closedBy.username).toBe("ben");
    });

    it("shows no users for sessions stored before they were recorded", async () => {
      await prisma.cashSession.create({ data: { openingFloat: 0 } });

      const response = await ana.api.get(
        "/api/cash-sessions?populate=openedBy,closedBy",
      );

      expect(response.body.data[0]).toMatchObject({
        openedBy: null,
        closedBy: null,
      });
    });

    it("rejects an unknown populate name with 400", async () => {
      await ana.api.get("/api/cash-sessions?populate=payments").expect(400);
    });
  });

  it("refuses to hard delete a user that history points at", async () => {
    await ana.api.post("/api/cash-sessions").send({ openingFloat: 0 });

    await expect(
      prisma.user.delete({ where: { id: ana.id } }),
    ).rejects.toThrow();
  });
});
