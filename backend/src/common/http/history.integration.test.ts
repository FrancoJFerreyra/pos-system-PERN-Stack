import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";

const agentOf = async (
  username: string,
  role: "ADMIN" | "MANAGER" | "CASHIER",
) => {
  const user = await createUser(username, { role });
  return request.agent(app).set("Authorization", await logIn(username));
};

const iso = (value: string) => new Date(value).toISOString();

describe("sales and cash history", () => {
  let admin: Awaited<ReturnType<typeof agentOf>>;
  let manager: Awaited<ReturnType<typeof agentOf>>;
  let cashier: Awaited<ReturnType<typeof agentOf>>;
  let closedId: number;
  let openId: number;

  const sale = (
    cashSessionId: number,
    createdAt: string,
    payment = { method: "CASH" as const, amount: 100, tendered: 100 },
    status: "PAID" | "CANCELLED" = "PAID",
  ) =>
    prisma.order.create({
      data: {
        status,
        subtotal: payment.amount,
        taxTotal: 0,
        total: payment.amount,
        createdAt,
        payments: { create: { ...payment, cashSessionId } },
      },
    });

  beforeEach(async () => {
    await resetDatabase();
    admin = await agentOf("root", "ADMIN");
    manager = await agentOf("mia", "MANAGER");
    cashier = await agentOf("cal", "CASHIER");
    closedId = (
      await prisma.cashSession.create({
        data: {
          status: "CLOSED",
          openingFloat: 0,
          openedAt: "2026-01-01T08:00:00Z",
          closedAt: "2026-01-01T20:00:00Z",
          countedCash: 100,
          expectedCash: 100,
          difference: 0,
        },
      })
    ).id;
    openId = (
      await prisma.cashSession.create({
        data: { openingFloat: 50, openedAt: "2026-01-03T08:00:00Z" },
      })
    ).id;
    await sale(closedId, "2026-01-01T10:00:00Z");
    await sale(
      closedId,
      "2026-01-02T10:00:00Z",
      { method: "CASH", amount: 200, tendered: 200 },
      "CANCELLED",
    );
    await sale(openId, "2026-01-03T10:00:00Z", {
      method: "CASH",
      amount: 300,
      tendered: 500,
    });
  });

  describe("GET /api/orders filters", () => {
    it("keeps orders from `from` on and before `to`", async () => {
      const response = await admin.get(
        `/api/orders?from=${iso("2026-01-02T00:00:00Z")}&to=${iso("2026-01-03T00:00:00Z")}`,
      );

      expect(response.body.data.map((o: { total: number }) => o.total)).toEqual(
        [200],
      );
      expect(response.body.meta.total).toBe(1);
    });

    it("treats `to` as exclusive and `from` as inclusive", async () => {
      const exact = iso("2026-01-02T10:00:00Z");

      const fromIt = await admin.get(`/api/orders?from=${exact}`);
      const toIt = await admin.get(`/api/orders?to=${exact}`);

      expect(fromIt.body.meta.total).toBe(2);
      expect(toIt.body.meta.total).toBe(1);
    });

    it("accepts a UTC offset in the instant", async () => {
      const response = await admin.get(
        `/api/orders?from=${encodeURIComponent("2026-01-03T11:00:00+01:00")}`,
      );
      expect(response.body.meta.total).toBe(1);
    });

    it.each([
      ["a date without time", "from=2026-01-02"],
      ["text", "to=yesterday"],
      [
        "a range that ends before it starts",
        `from=${iso("2026-01-03T00:00:00Z")}&to=${iso("2026-01-02T00:00:00Z")}`,
      ],
    ])("rejects %s with 400", async (_name, query) => {
      await admin.get(`/api/orders?${query}`).expect(400);
    });

    it("combines status with dates", async () => {
      const response = await admin.get(
        `/api/orders?status=CANCELLED&from=${iso("2026-01-01T00:00:00Z")}`,
      );
      expect(response.body.meta.total).toBe(1);
    });

    it("lists only the orders of one cash session", async () => {
      const response = await admin.get(`/api/orders?cashSessionId=${closedId}`);
      expect(response.body.meta.total).toBe(2);
    });

    it("rejects a bad cash session id with 400", async () => {
      await admin.get("/api/orders?cashSessionId=abc").expect(400);
    });
  });

  describe("blind count of the open session", () => {
    const paymentsOf = async (api: typeof admin, sessionId: number) => {
      const response = await api.get(
        `/api/orders?cashSessionId=${sessionId}&populate=payments`,
      );
      return response.body.data as { payments?: unknown[]; total: number }[];
    };

    it.each([
      ["cashier", () => cashier],
      ["manager", () => manager],
    ])("hides payments of the open session from the %s", async (_role, who) => {
      const [order] = await paymentsOf(who(), openId);

      expect(order.total).toBe(300);
      expect(order).not.toHaveProperty("payments");
    });

    it("shows the admin the payments of the open session", async () => {
      const [order] = await paymentsOf(admin, openId);
      expect(order.payments).toEqual([
        expect.objectContaining({ method: "CASH", amount: 300, tendered: 500 }),
      ]);
    });

    it("shows everyone the payments once the session is closed", async () => {
      for (const who of [cashier, manager, admin]) {
        const orders = await paymentsOf(who, closedId);
        expect(orders.every((o) => o.payments?.length === 1)).toBe(true);
      }
    });

    it("applies to the order detail too", async () => {
      const order = await prisma.order.findFirstOrThrow({
        where: { total: 300 },
      });

      const hidden = await cashier.get(
        `/api/orders/${order.id}?populate=payments`,
      );
      const shown = await admin.get(
        `/api/orders/${order.id}?populate=payments`,
      );

      expect(hidden.body.data).not.toHaveProperty("payments");
      expect(shown.body.data.payments).toHaveLength(1);
    });

    it("does not leak the helper session data to anyone", async () => {
      const [order] = await paymentsOf(admin, openId);
      expect(Object.keys((order.payments as object[])[0])).not.toContain(
        "cashSession",
      );
    });

    it("reveals payments after the session closes", async () => {
      await manager
        .post(`/api/cash-sessions/${openId}/close`)
        .send({ countedCash: 350 })
        .expect(200);

      const [order] = await paymentsOf(cashier, openId);

      expect(order.payments).toHaveLength(1);
    });

    it("never exposes payments when they are not asked for", async () => {
      const response = await cashier.get(`/api/orders?cashSessionId=${openId}`);
      expect(response.body.data[0]).not.toHaveProperty("payments");
    });
  });

  describe("GET /api/cash-sessions", () => {
    it("filters by the instant the session was opened", async () => {
      const response = await admin.get(
        `/api/cash-sessions?from=${iso("2026-01-02T00:00:00Z")}`,
      );
      expect(response.body.data.map((s: { id: number }) => s.id)).toEqual([
        openId,
      ]);
    });

    it("rejects a range that ends before it starts", async () => {
      await admin
        .get(
          `/api/cash-sessions?from=${iso("2026-01-03T00:00:00Z")}&to=${iso("2026-01-02T00:00:00Z")}`,
        )
        .expect(400);
    });
  });

  describe("GET /api/cash-sessions/:id", () => {
    it("returns the closed session with its count", async () => {
      const response = await manager.get(`/api/cash-sessions/${closedId}`);

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        id: closedId,
        status: "CLOSED",
        countedCash: 100,
        expectedCash: 100,
        difference: 0,
      });
    });

    it("keeps expected cash and difference empty while open", async () => {
      const response = await manager.get(`/api/cash-sessions/${openId}`);
      expect(response.body.data).toMatchObject({
        status: "OPEN",
        expectedCash: null,
        difference: null,
        countedCash: null,
      });
    });

    it("adds the users with populate", async () => {
      const response = await manager.get(
        `/api/cash-sessions/${closedId}?populate=openedBy`,
      );
      expect(response.body.data).toHaveProperty("openedBy", null);
    });

    it("answers 404 for an unknown session and 400 for a bad id", async () => {
      await manager.get("/api/cash-sessions/9999").expect(404);
      await manager.get("/api/cash-sessions/abc").expect(400);
    });

    it("needs cash:view: a cashier gets 403", async () => {
      await cashier.get(`/api/cash-sessions/${closedId}`).expect(403);
    });

    it("answers 401 without a token", async () => {
      await request(app).get(`/api/cash-sessions/${closedId}`).expect(401);
    });
  });
});
