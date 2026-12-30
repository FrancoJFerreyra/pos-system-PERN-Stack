import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { verifyPassword } from "@/lib/password.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";
import { cashMovementRepository } from "../cash-sessions/cash-movement.repository.js";
import { paymentService } from "../orders/payment.service.js";
import { hashOrderRequest } from "../orders/order.request-hash.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";
import { resetDemoData } from "./demo-seed.js";

const [MANAGER, CASHIER] = DEMO_ACCOUNTS;

const snapshot = async () => ({
  users: await prisma.user.findMany({ orderBy: { id: "asc" } }),
  categories: await prisma.category.findMany({ orderBy: { id: "asc" } }),
  products: await prisma.product.findMany({ orderBy: { id: "asc" } }),
  orders: await prisma.order.findMany({ orderBy: { id: "asc" } }),
  sessions: await prisma.cashSession.findMany({ orderBy: { id: "asc" } }),
  permissions: await prisma.rolePermission.findMany(),
});

const logInAs = ({ username, password }: (typeof DEMO_ACCOUNTS)[number]) =>
  logIn(username, password);

describe("resetDemoData", () => {
  beforeEach(async () => {
    vi.stubEnv("DEMO_MODE", "true");
    await resetDatabase();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await prisma.$disconnect();
  });

  describe("refuses, changing nothing", () => {
    const expectRefusal = async (reason: RegExp) => {
      const before = await snapshot();
      await expect(resetDemoData()).rejects.toThrow(reason);
      expect(await snapshot()).toEqual(before);
    };

    it("outside demo mode", async () => {
      vi.stubEnv("DEMO_MODE", "false");
      await expectRefusal(/DEMO_MODE/);
    });

    it.each([
      ["a category", () => prisma.category.create({ data: { name: "Real" } })],
      [
        "a product",
        () =>
          prisma.product.create({
            data: { name: "Real", sku: "REAL", price: 100 },
          }),
      ],
      [
        "a cash session",
        () => prisma.cashSession.create({ data: { openingFloat: 0 } }),
      ],
      [
        "an order",
        () =>
          prisma.order.create({
            data: { subtotal: 1, taxTotal: 0, total: 1 },
          }),
      ],
      ["a non-admin user", () => createUser("ana")],
      [
        "a deleted non-admin user",
        () => createUser("ana", { deletedAt: new Date() }),
      ],
    ])("on a database with %s and no demo accounts", async (_, createData) => {
      await createData();
      await expectRefusal(/demo accounts/);
    });

    it.each([
      ["only one demo account", { username: CASHIER.username }],
      [
        "a demo account that was deleted",
        { username: CASHIER.username, deletedAt: new Date() },
      ],
    ])("with %s", async (_, change) => {
      await resetDemoData();
      if ("deletedAt" in change) {
        await prisma.user.update({
          where: { username: change.username },
          data: { deletedAt: change.deletedAt },
        });
      } else {
        await prisma.user.update({
          where: { username: change.username },
          data: { username: "renamed", email: "renamed@example.com" },
        });
      }
      await expectRefusal(/demo accounts/);
    });
  });

  it("seeds a database that only has an admin, keeping their login", async () => {
    await createUser("root", { role: "ADMIN" });
    const admin = await logIn("root");

    await resetDemoData();

    await request(app)
      .get("/api/users")
      .set("Authorization", admin)
      .expect(200);
    expect(await prisma.refreshToken.count()).toBe(1);
  });

  it("recreates the demo accounts, dated at the reset", async () => {
    const now = new Date();

    await resetDemoData(now);

    for (const account of DEMO_ACCOUNTS) {
      const user = await prisma.user.findUniqueOrThrow({
        where: { username: account.username },
      });
      expect(user).toMatchObject({ role: account.role, createdAt: now });
      expect(await verifyPassword(account.password, user.passwordHash)).toBe(
        true,
      );
    }
  });

  it("replaces whatever a previous demo accumulated", async () => {
    await createUser("root", { role: "ADMIN" });
    await resetDemoData();
    const visitor = await createUser("visitor");
    await prisma.category.create({ data: { name: "Graffiti" } });
    await prisma.rolePermission.create({
      data: { role: "CASHIER", permissions: [] },
    });
    await logInAs(CASHIER);

    await resetDemoData();

    expect(await prisma.user.findUnique({ where: { id: visitor.id } })).toBe(
      null,
    );
    expect(await prisma.category.count()).toBe(6);
    expect(await prisma.product.count()).toBe(30);
    expect(await prisma.rolePermission.count()).toBe(0);
    expect(await prisma.refreshToken.count()).toBe(0);
    expect(await prisma.user.count()).toBe(DEMO_ACCOUNTS.length + 1);
  });

  it("keeps the previous data when it fails halfway", async () => {
    await resetDemoData();
    // Rejects the new products, after the old data is already deleted.
    await prisma.$executeRawUnsafe(
      `ALTER TABLE products ADD CONSTRAINT demo_test_failure CHECK (price < 0) NOT VALID`,
    );
    try {
      const before = await snapshot();
      await expect(resetDemoData()).rejects.toThrow();
      expect(await snapshot()).toEqual(before);
    } finally {
      await prisma.$executeRawUnsafe(
        "ALTER TABLE products DROP CONSTRAINT demo_test_failure",
      );
    }
  });

  it("survives two resets at once", async () => {
    await Promise.all([resetDemoData(), resetDemoData()]);

    expect(await prisma.product.count()).toBe(30);
    expect(await prisma.cashSession.count({ where: { status: "OPEN" } })).toBe(
      1,
    );
  });

  it("stores sales the app could have made", async () => {
    await resetDemoData();

    const orders = await prisma.order.findMany({
      include: {
        lines: true,
        payments: true,
        refunds: { include: { payments: true } },
      },
    });
    expect(orders.length).toBeGreaterThan(300);
    for (const order of orders) {
      const [payment] = order.payments;
      expect(payment!.amount).toBe(order.total);
      expect(order.refundedTotal).toBe(
        order.refunds.reduce((total, refund) => total + refund.total, 0),
      );
      for (const refund of order.refunds) {
        expect(refund.payments).toMatchObject([
          { method: payment!.method, amount: refund.total },
        ]);
      }
      expect(order.requestHash).toBe(
        hashOrderRequest({
          lines: order.lines.map(({ productId, quantity }) => ({
            productId: productId!,
            quantity,
          })),
          payments: [
            payment!.method === "CASH"
              ? {
                  method: "CASH",
                  amount: payment!.amount,
                  tendered: payment!.tendered!,
                }
              : ({ method: "CARD", amount: payment!.amount } as never),
          ],
        }),
      );
    }

    const closed = await prisma.cashSession.findMany({
      where: { status: "CLOSED" },
    });
    for (const session of closed) {
      const expected = await prisma.$transaction(
        async (tx) =>
          session.openingFloat +
          (await paymentService.getCashTotal(session.id, tx)) +
          (await cashMovementRepository.sumNet(session.id, tx)),
      );
      expect(Number(session.expectedCash)).toBe(expected);
      expect(Number(session.difference)).toBe(session.countedCash! - expected);
    }
  });

  it("feeds the reports and lets visitors sell and refund at once", async () => {
    await resetDemoData();
    const manager = await logInAs(MANAGER);
    const cashier = await logInAs(CASHIER);
    const get = (url: string) =>
      request(app).get(url).set("Authorization", manager).expect(200);

    const sales = await get("/api/reports/sales?timeZone=Europe/Madrid");
    const revenue = await get("/api/reports/revenue?timeZone=Europe/Madrid");
    expect(sales.body.data.topProducts).toHaveLength(5);
    expect(revenue.body.data.month.total).toBeGreaterThan(0);

    const sessions = await get("/api/cash-sessions?pageSize=100");
    expect(sessions.body.meta.total).toBe(35);
    const orders = await get(
      "/api/orders?populate=lines,payments,refunds,user&pageSize=100",
    );
    expect(orders.body.meta.total).toBeGreaterThan(300);

    const product = await prisma.product.findFirstOrThrow();
    const lineTotal =
      product.price + Math.round((product.price * product.taxRate!) / 100);
    const sale = await request(app)
      .post("/api/orders")
      .set("Authorization", cashier)
      .send({
        clientId: "0b9a1c52-8f3e-4f0a-9c1d-2e5b7a6d4c31",
        lines: [{ productId: product.id, quantity: 1 }],
        payments: [{ method: "CASH", amount: lineTotal, tendered: lineTotal }],
      })
      .expect(200);

    const cardOrder = await prisma.order.findFirstOrThrow({
      where: { refundedTotal: 0, payments: { some: { method: "CARD" } } },
      include: { lines: true },
    });
    for (const order of [sale.body.data, cardOrder]) {
      const line = order.lines[0]!;
      const amount =
        Math.floor(
          (2 * line.lineSubtotal + line.quantity) / (2 * line.quantity),
        ) +
        Math.floor((2 * line.lineTax + line.quantity) / (2 * line.quantity));
      await request(app)
        .post(`/api/orders/${order.id}/refunds`)
        .set("Authorization", manager)
        .send({
          lines: [{ orderLineId: line.id, quantity: 1 }],
          payments: [{ method: order === cardOrder ? "CARD" : "CASH", amount }],
          reason: "Changed their mind",
        })
        .expect(200);
    }
  });
});
