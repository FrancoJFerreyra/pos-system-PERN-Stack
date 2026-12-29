import type { Prisma } from "@/generated/prisma/client.js";
import { isDemoMode } from "@/lib/demo-mode.js";
import { hashPassword } from "@/lib/password.js";
import { runInTransaction } from "@/lib/prisma.js";
import { hashOrderRequest } from "../orders/order.request-hash.js";
import { userRepository } from "../users/user.repository.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";
import { buildDemoData, type DemoData, type DemoSale } from "./demo-data.js";

/** Arbitrary number naming the advisory lock of demo resets. */
const DEMO_RESET_LOCK = 1_002;

/** Generous: the whole reset is one transaction, on what may be a slow host. */
const RESET_TIMEOUT_MS = 60_000;

class DemoResetRefusedError extends Error {
  constructor(reason: string) {
    super(`Refusing to reset the demo data: ${reason}`);
    this.name = this.constructor.name;
  }
}

/**
 * One at a time, and nothing else writes meanwhile; reading goes on and sees the
 * old data until the commit. The user changes lock comes before any user row, in
 * the same order a user change takes them. Sales and refunds start at the cash
 * session, so that table is locked first.
 */
const lockDatabase = async (tx: Prisma.TransactionClient) => {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${DEMO_RESET_LOCK})`;
  await userRepository.queueUserChange(tx);
  await tx.$executeRaw`LOCK TABLE cash_sessions, orders, order_lines, payments,
    refunds, refund_lines, refund_payments, cash_movements, products, categories,
    users, refresh_tokens, role_permissions IN EXCLUSIVE MODE`;
};

/**
 * A demo database is a blank one, or one still holding every demo account as
 * the seed made it. An owner who starts using it for real deletes or blocks
 * those accounts, and from then on nothing here may be wiped.
 */
const assertIsDemoDatabase = async (tx: Prisma.TransactionClient) => {
  const demoAccounts = await tx.user.count({
    where: {
      blocked: false,
      deletedAt: null,
      OR: DEMO_ACCOUNTS.map(({ username, email, role }) => ({
        username,
        email,
        role,
      })),
    },
  });
  if (demoAccounts === DEMO_ACCOUNTS.length) return;

  const rows = [
    await tx.user.count({ where: { role: { not: "ADMIN" } } }),
    await tx.category.count(),
    await tx.product.count(),
    await tx.order.count(),
    await tx.cashSession.count(),
  ];
  if (rows.some((count) => count > 0)) {
    throw new DemoResetRefusedError(
      "the database holds data but not the demo accounts, so it may be real.",
    );
  }
};

/** Children go before the rows they point at. Admins and their logins stay. */
const deleteData = async (tx: Prisma.TransactionClient) => {
  await tx.refund.deleteMany();
  await tx.order.deleteMany();
  await tx.cashMovement.deleteMany();
  await tx.cashSession.deleteMany();
  await tx.product.deleteMany();
  await tx.category.deleteMany();
  await tx.rolePermission.deleteMany();
  // Their refresh tokens go with them.
  await tx.user.deleteMany({ where: { role: { not: "ADMIN" } } });
};

/** Looks up the id of a row inserted in this run. */
const idsBy = <T extends { id: number }>(
  rows: T[],
  key: (row: T) => string,
) => {
  const ids = new Map(rows.map((row) => [key(row), row.id]));
  return (name: string) => ids.get(name)!;
};

const insertUsers = async (
  tx: Prisma.TransactionClient,
  accounts: Prisma.UserCreateManyInput[],
) =>
  idsBy(
    await tx.user.createManyAndReturn({ data: accounts }),
    ({ username }) => username,
  );

const insertCatalog = async (
  tx: Prisma.TransactionClient,
  { categories, products }: DemoData,
  createdAt: Date,
) => {
  const categoryId = idsBy(
    await tx.category.createManyAndReturn({
      data: categories.map((name) => ({ name, createdAt })),
    }),
    ({ name }) => name,
  );
  return idsBy(
    await tx.product.createManyAndReturn({
      data: products.map(({ name, sku, price, taxRate, category }) => ({
        name,
        sku,
        price,
        taxRate,
        categoryId: categoryId(category),
        createdAt,
      })),
    }),
    ({ sku }) => sku,
  );
};

type Ids = {
  userId: (username: string) => number;
  productId: (sku: string) => number;
};

/** Returns the ids in the order of `data.sessions`. */
const insertSessions = async (
  tx: Prisma.TransactionClient,
  { sessions }: DemoData,
  { userId }: Ids,
) => {
  const rows = await tx.cashSession.createManyAndReturn({
    data: sessions.map(
      ({ openedAt, closedAt, openedBy, openingFloat, closing }) => ({
        status: closing ? ("CLOSED" as const) : ("OPEN" as const),
        openingFloat,
        openedAt,
        closedAt,
        openedById: userId(openedBy),
        closedById: closing ? userId(openedBy) : null,
        ...closing,
      }),
    ),
  });
  const idOpenedAt = idsBy(rows, ({ openedAt }) => openedAt.toISOString());
  const ids = sessions.map(({ openedAt }) =>
    idOpenedAt(openedAt.toISOString()),
  );

  await tx.cashMovement.createMany({
    data: sessions.flatMap(({ movements }, index) =>
      movements.map(({ type, amount, reason, at, by }) => ({
        type,
        amount,
        reason,
        createdAt: at,
        cashSessionId: ids[index]!,
        userId: userId(by),
      })),
    ),
  });
  return ids;
};

/** The fingerprint the app would have stored for this sale sent online. */
const hashSale = ({ lines, payment }: DemoSale, { productId }: Ids) =>
  hashOrderRequest({
    lines: lines.map(({ sku, quantity }) => ({
      productId: productId(sku),
      quantity,
    })),
    // A seeded card sale has no Stripe charge, so it carries no intent.
    payments: [
      payment as Parameters<typeof hashOrderRequest>[0]["payments"][0],
    ],
  });

const insertSales = async (
  tx: Prisma.TransactionClient,
  { sales }: DemoData,
  sessionIds: number[],
  ids: Ids,
) => {
  const orderId = idsBy(
    (
      await tx.order.createManyAndReturn({
        data: sales.map((sale) => ({
          status: "PAID" as const,
          subtotal: sale.subtotal,
          taxTotal: sale.taxTotal,
          total: sale.total,
          refundedTotal: sale.refund?.total ?? 0,
          clientId: sale.clientId,
          requestHash: hashSale(sale, ids),
          userId: ids.userId(sale.seller),
          createdAt: sale.at,
          updatedAt: sale.refund?.at ?? sale.at,
        })),
        select: { id: true, clientId: true },
      })
    ).map(({ id, clientId }) => ({ id, clientId: clientId! })),
    ({ clientId }) => clientId,
  );

  const lineRows = await tx.orderLine.createManyAndReturn({
    data: sales.flatMap(({ clientId, lines }) =>
      lines.map(({ sku, name, ...line }) => ({
        ...line,
        productName: name,
        productSku: sku,
        productId: ids.productId(sku),
        orderId: orderId(clientId),
      })),
    ),
    select: { id: true, orderId: true, productSku: true },
  });
  const lineId = idsBy(
    lineRows,
    ({ orderId, productSku }) => `${orderId}:${productSku}`,
  );

  await tx.payment.createMany({
    data: sales.map(({ clientId, at, sessionIndex, payment }) => ({
      ...payment,
      createdAt: at,
      orderId: orderId(clientId),
      cashSessionId: sessionIds[sessionIndex]!,
    })),
  });

  return { orderId, lineId };
};

const insertRefunds = async (
  tx: Prisma.TransactionClient,
  { sales }: DemoData,
  sessionIds: number[],
  { userId }: Ids,
  { orderId, lineId }: Awaited<ReturnType<typeof insertSales>>,
) => {
  const refunded = sales.flatMap((sale) =>
    sale.refund ? [{ ...sale, refund: sale.refund }] : [],
  );
  const refundId = idsBy(
    await tx.refund.createManyAndReturn({
      data: refunded.map(({ clientId, refund }) => ({
        total: refund.total,
        reason: refund.reason,
        createdAt: refund.at,
        orderId: orderId(clientId),
        cashSessionId: sessionIds[refund.sessionIndex]!,
        userId: userId(refund.by),
      })),
    }),
    // A seeded sale is refunded once at most.
    ({ orderId }) => String(orderId),
  );
  const refundOf = (clientId: string) => refundId(String(orderId(clientId)));

  await tx.refundLine.createMany({
    data: refunded.flatMap(({ clientId, lines, refund }) =>
      refund.lines.map(({ lineIndex, ...line }) => ({
        ...line,
        refundId: refundOf(clientId),
        orderLineId: lineId(`${orderId(clientId)}:${lines[lineIndex]!.sku}`),
      })),
    ),
  });
  await tx.refundPayment.createMany({
    data: refunded.map(({ clientId, payment, refund }) => ({
      method: payment.method,
      amount: refund.total,
      refundId: refundOf(clientId),
    })),
  });
};

/**
 * Replaces the business data with a fresh demo data set, all or nothing. Only
 * in demo mode, and never on a database that looks like a real one.
 */
export const resetDemoData = async (now = new Date()): Promise<void> => {
  if (!isDemoMode()) {
    throw new DemoResetRefusedError("DEMO_MODE is not 'true'.");
  }
  const data = buildDemoData(now);
  // Hashing is slow on purpose, so it happens before anything is locked.
  const accounts = await Promise.all(
    DEMO_ACCOUNTS.map(async ({ password, ...account }) => ({
      ...account,
      passwordHash: await hashPassword(password),
      // Tells when the demo was last reset.
      createdAt: now,
    })),
  );

  await runInTransaction(
    async (tx) => {
      await lockDatabase(tx);
      await assertIsDemoDatabase(tx);
      await deleteData(tx);

      const userId = await insertUsers(tx, accounts);
      // The catalogue predates the first sale.
      const beforeOpening = new Date(data.sessions[0]!.openedAt.getTime() - 1);
      const productId = await insertCatalog(tx, data, beforeOpening);
      const ids = { userId, productId };
      const sessionIds = await insertSessions(tx, data, ids);
      const saleIds = await insertSales(tx, data, sessionIds, ids);
      await insertRefunds(tx, data, sessionIds, ids, saleIds);
    },
    { timeout: RESET_TIMEOUT_MS },
  );
};
