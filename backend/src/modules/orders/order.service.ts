import { paginate } from "@/common/http/pagination.js";
import type { Role } from "@/generated/prisma/enums.js";
import { MAX_AMOUNT_IN_CENTS } from "@/common/validations/limits.js";
import {
  DuplicateSaleError,
  ResourceNotFoundError,
  ValidationError,
} from "@/lib/errors.js";
import { runInTransaction } from "@/lib/prisma.js";
import { cashSessionService } from "../cash-sessions/cash-session.service.js";
import { productService } from "../products/product.service.js";
import { calculateLinePricing, calculateOrderTotals } from "./order.pricing.js";
import { orderRepository } from "./order.repository.js";
import { hashOrderRequest } from "./order.request-hash.js";
import { applyBlindCount } from "./order.visibility.js";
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
   * Prices each line from the current product data, stores it as a snapshot and
   * settles the order against the open cash session, all or nothing.
   */
  async create({ clientId, lines, payments }: CreateOrderData, userId: number) {
    // Before pricing: a retry must succeed even if prices or the register changed.
    const requestHash = hashOrderRequest({ lines, payments });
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
      ({ productId, quantity }): NewOrderLineData => {
        const product = productsById.get(productId);
        if (!product) {
          throw new ResourceNotFoundError("Product", { id: productId });
        }
        if (!product.isActive) {
          throw new ValidationError(`Product '${product.sku}' is not active.`);
        }

        const taxRate = product.taxRate ?? 0;

        return {
          productId,
          quantity,
          productName: product.name,
          productSku: product.sku,
          unitPrice: product.price,
          taxRate,
          ...calculateLinePricing({
            unitPrice: product.price,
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

    try {
      return await runInTransaction(async (tx) => {
        const session = await cashSessionService.lockOpenSession(tx);
        const order = await orderRepository.create(
          {
            ...totals,
            userId,
            clientId,
            requestHash,
            lines: orderLines,
            payments: payments.map((payment) => ({
              ...payment,
              cashSessionId: session.id,
            })),
          },
          tx,
        );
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
  },
};
