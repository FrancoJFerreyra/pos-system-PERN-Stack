import { paginate } from "@/common/http/pagination.js";
import type { Prisma } from "@/generated/prisma/client.js";
import type { Role } from "@/generated/prisma/enums.js";
import { MAX_AMOUNT_IN_CENTS } from "@/common/validations/limits.js";
import {
  DomainError,
  DuplicateSaleError,
  ResourceNotFoundError,
  ValidationError,
} from "@/lib/errors.js";
import { mapPrismaError } from "@/lib/prisma-errors.js";
import { runInTransaction } from "@/lib/prisma.js";
import { ERROR_STATUS_CODES } from "@/utils/http.js";
import { cardPaymentService } from "../card-payments/card-payment.service.js";
import { cashSessionService } from "../cash-sessions/cash-session.service.js";
import { productService } from "../products/product.service.js";
import { calculateLinePricing, calculateOrderTotals } from "./order.pricing.js";
import { orderRepository } from "./order.repository.js";
import { hashOrderRequest } from "./order.request-hash.js";
import { applyBlindCount } from "./order.visibility.js";
import { paymentRepository } from "./payment.repository.js";
import {
  CreateOrderData,
  GetAllOrderQuery,
  GetByIdOrderQuery,
  NewOrderLineData,
} from "./order.types.js";

/** What the sale still amounts to after its refunds. */
const withNetTotal = <T extends { total: number; refundedTotal: number }>(
  order: T,
) => ({ ...order, netTotal: order.total - order.refundedTotal });

/**
 * The sale already stored under this `clientId`, if any. Asking for something
 * else under the same id is a client bug, never a retry. A sale of another user
 * answers the same way, so the id never reveals whose it is or what it holds.
 */
const findReplay = async (
  clientId: string,
  requestHash: string,
  userId: number,
) => {
  const existing = await orderRepository.findByClientId(clientId);
  if (!existing) {
    return null;
  }
  const { clientId: _, requestHash: storedHash, ...order } = existing;
  if (existing.userId !== userId || storedHash !== requestHash) {
    throw new DuplicateSaleError();
  }
  return withNetTotal(order);
};

/** The session a sale settles against: the one it was charged in, or the open one. */
const lockSession = async (
  {
    cashSessionId,
    chargedAt,
  }: Pick<CreateOrderData, "cashSessionId" | "chargedAt">,
  tx: Prisma.TransactionClient,
) => {
  if (cashSessionId === undefined || chargedAt === undefined) {
    return {
      session: await cashSessionService.lockOpenSession(tx),
      isLate: false,
    };
  }
  const { isLate, ...session } = await cashSessionService.lockSessionForSale(
    cashSessionId,
    chargedAt,
    tx,
  );
  return { session, isLate };
};

/**
 * Whether the sale itself was refused, for good. A failure on our side is not
 * that: the client sends the sale again, and its card has to be still paid.
 */
const isRefusal = (error: unknown) => {
  const mapped = mapPrismaError(error);
  return (
    mapped instanceof DomainError &&
    mapped.code < ERROR_STATUS_CODES.INTERNAL_SERVER_ERROR
  );
};

/** Returns the money of the cards charged for a sale that was not stored. */
const releaseCards = async (payments: CreateOrderData["payments"]) => {
  const intents = payments.flatMap(({ paymentIntentId }) =>
    paymentIntentId ? [paymentIntentId] : [],
  );
  if (intents.length === 0) return;
  const used = await paymentRepository.findUsedIntents(intents);
  await Promise.all(
    intents
      .filter((intent) => !used.has(intent))
      .map((intent) => cardPaymentService.release(intent)),
  );
};

/**
 * Prices each line from the current product data, stores it as a snapshot and
 * settles the order against the open cash session, all or nothing.
 */
const register = async (
  { clientId, cashSessionId, chargedAt, lines, payments }: CreateOrderData,
  userId: number,
) => {
  // Before pricing: a retry must succeed even if prices or the register changed.
  const requestHash = hashOrderRequest({
    cashSessionId,
    chargedAt,
    lines,
    payments,
  });
  const replay = await findReplay(clientId, requestHash, userId);
  if (replay) {
    return replay;
  }

  const products = await productService.getByIds(
    lines.map((line) => line.productId),
  );
  const productsById = new Map(
    products.map((product) => [product.id, product]),
  );

  const orderLines = lines.map(
    ({ productId, quantity, unitPrice: chargedPrice }): NewOrderLineData => {
      const product = productsById.get(productId);
      if (!product) {
        throw new ResourceNotFoundError("Product", { id: productId });
      }
      if (!product.isActive) {
        throw new ValidationError(`Product '${product.sku}' is not active.`);
      }

      const taxRate = product.taxRate ?? 0;
      // A sale charged offline keeps the price the customer saw.
      const unitPrice = chargedPrice ?? product.price;

      return {
        productId,
        quantity,
        productName: product.name,
        productSku: product.sku,
        unitPrice,
        taxRate,
        ...calculateLinePricing({
          unitPrice,
          quantity,
          taxRate,
        }),
      };
    },
  );

  const totals = calculateOrderTotals(orderLines);
  // The total bounds every other amount, so checking it covers them all.
  if (totals.total > MAX_AMOUNT_IN_CENTS) {
    throw new ValidationError("The order total exceeds the maximum amount.");
  }

  const paid = payments.reduce((sum, payment) => sum + payment.amount, 0);
  if (paid !== totals.total) {
    throw new ValidationError(
      `Payments add up to ${paid} but the order total is ${totals.total}.`,
    );
  }

  // Stripe is asked outside the transaction: no lock is held during the call.
  await Promise.all(
    payments.map(({ paymentIntentId, amount }) =>
      paymentIntentId
        ? cardPaymentService.assertPaid(paymentIntentId, amount)
        : undefined,
    ),
  );

  try {
    return await runInTransaction(async (tx) => {
      const { session, isLate } = await lockSession(
        { cashSessionId, chargedAt },
        tx,
      );
      const order = await orderRepository.create(
        {
          ...totals,
          userId,
          clientId,
          requestHash,
          createdAt: chargedAt,
          syncedLateAt: isLate ? new Date() : undefined,
          lines: orderLines,
          payments: payments.map(({ paymentIntentId, ...payment }) => ({
            ...payment,
            stripePaymentIntentId: paymentIntentId,
            cashSessionId: session.id,
          })),
        },
        tx,
      );
      if (isLate) {
        const cash = payments
          .filter(({ method }) => method === "CASH")
          .reduce((sum, { amount }) => sum + amount, 0);
        await cashSessionService.addLateCash(session.id, cash, tx);
      }
      return withNetTotal(order);
    });
  } catch (error) {
    // Two retries at once: the unique index let only one of them insert.
    const winner = await findReplay(clientId, requestHash, userId);
    if (winner) {
      return winner;
    }
    throw error;
  }
};

export const orderService = {
  async getAll(query: GetAllOrderQuery, role: Role) {
    const { items, total } = await orderRepository.findMany(query);
    return paginate(query, {
      items: items.map((order) => applyBlindCount(withNetTotal(order), role)),
      total,
    });
  },

  async getById(id: number, query: GetByIdOrderQuery, role: Role) {
    const order = await orderRepository.findById(id, query);
    if (!order) {
      throw new ResourceNotFoundError("Order", { id });
    }
    return applyBlindCount(withNetTotal(order), role);
  },

  /**
   * Stores a sale already charged. If it is refused, the cards are given their
   * money back before answering; when that fails the answer is the failure, not
   * the refusal, so the client keeps the sale and tries again. A sale charged
   * offline is left as it is: its customer already left with the products.
   */
  async create(data: CreateOrderData, userId: number) {
    try {
      return await register(data, userId);
    } catch (error) {
      if (data.chargedAt === undefined && isRefusal(error)) {
        await releaseCards(data.payments);
      }
      throw error;
    }
  },
};
