import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceNotFoundError, ValidationError } from "@/lib/errors.js";
import { cashSessionService } from "../cash-sessions/cash-session.service.js";
import { productService } from "../products/product.service.js";
import { cardPaymentService } from "../card-payments/card-payment.service.js";
import { orderRepository } from "./order.repository.js";
import { orderService } from "./order.service.js";

vi.mock("./order.repository.js", () => ({
  orderRepository: {
    findMany: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    findByClientId: vi.fn(),
  },
}));
vi.mock("./payment.repository.js", () => ({
  paymentRepository: { findUsedIntents: async () => new Set() },
}));
vi.mock("@/lib/prisma.js", () => ({
  runInTransaction: (work: (tx: object) => unknown) => work(transaction),
}));
vi.mock("../cash-sessions/cash-session.service.js", () => ({
  cashSessionService: { lockOpenSession: vi.fn() },
}));
vi.mock("../card-payments/card-payment.service.js", () => ({
  cardPaymentService: { assertPaid: vi.fn(), release: vi.fn() },
}));
vi.mock("../products/product.service.js", () => ({
  productService: { getByIds: vi.fn() },
}));

const transaction = vi.hoisted(() => ({}));
const repository = vi.mocked(orderRepository);
const sessions = vi.mocked(cashSessionService);
const products = vi.mocked(productService);
const cards = vi.mocked(cardPaymentService);

const coffee = {
  id: 1,
  name: "Coffee",
  sku: "COF-1",
  price: 250,
  taxRate: 21,
  isActive: true,
};

describe("orderService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    sessions.lockOpenSession.mockResolvedValue({ id: 7 });
    repository.create.mockResolvedValue({
      total: 0,
      refundedTotal: 0,
    } as never);
  });

  describe("getById", () => {
    it("throws ResourceNotFoundError when the order does not exist", async () => {
      repository.findById.mockResolvedValue(null);

      await expect(
        orderService.getById(99, { populate: [] }),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
    });
  });

  describe("create", () => {
    it("checks a card payment with Stripe and stores its intent", async () => {
      products.getByIds.mockResolvedValue([coffee] as never);

      await orderService.create({
        clientId: "c-card",
        lines: [{ productId: 1, quantity: 1 }],
        payments: [{ method: "CARD", amount: 303, paymentIntentId: "pi_1" }],
      });

      expect(cards.assertPaid).toHaveBeenCalledWith("pi_1", 303);
      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({
          payments: [
            {
              method: "CARD",
              amount: 303,
              stripePaymentIntentId: "pi_1",
              cashSessionId: 7,
            },
          ],
        }),
        transaction,
      );
    });

    it("stores nothing when Stripe does not confirm the card payment", async () => {
      products.getByIds.mockResolvedValue([coffee] as never);
      cards.assertPaid.mockRejectedValue(new ValidationError("not paid"));

      await expect(
        orderService.create({
          clientId: "c-unpaid",
          lines: [{ productId: 1, quantity: 1 }],
          payments: [{ method: "CARD", amount: 303, paymentIntentId: "pi_1" }],
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it("keeps the card money when the failure is ours, so a retry can use it", async () => {
      products.getByIds.mockResolvedValue([coffee] as never);
      repository.create.mockRejectedValue(new Error("connection lost"));

      await expect(
        orderService.create({
          clientId: "c-down",
          lines: [{ productId: 1, quantity: 1 }],
          payments: [{ method: "CARD", amount: 303, paymentIntentId: "pi_1" }],
        }),
      ).rejects.toThrow("connection lost");
      expect(cards.release).not.toHaveBeenCalled();
    });

    it("snapshots product data and persists priced lines with totals", async () => {
      products.getByIds.mockResolvedValue([coffee] as never);

      await orderService.create({
        clientId: "c-1",
        lines: [{ productId: 1, quantity: 2 }],
        payments: [{ method: "CARD", amount: 605 }],
      });

      expect(products.getByIds).toHaveBeenCalledWith([1]);
      expect(sessions.lockOpenSession).toHaveBeenCalledWith(transaction);
      expect(repository.create).toHaveBeenCalledWith(
        {
          payments: [{ method: "CARD", amount: 605, cashSessionId: 7 }],
          clientId: "c-1",
          requestHash: expect.any(String),
          subtotal: 500,
          taxTotal: 105,
          total: 605,
          lines: [
            {
              productId: 1,
              quantity: 2,
              productName: "Coffee",
              productSku: "COF-1",
              unitPrice: 250,
              taxRate: 21,
              lineSubtotal: 500,
              lineTax: 105,
            },
          ],
        },
        transaction,
      );
    });

    it("treats a null taxRate as 0%", async () => {
      products.getByIds.mockResolvedValue([
        { ...coffee, taxRate: null },
      ] as never);

      await orderService.create({
        clientId: "c-1",
        lines: [{ productId: 1, quantity: 1 }],
        payments: [{ method: "CARD", amount: 250 }],
      });

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ taxTotal: 0, total: 250 }),
        transaction,
      );
    });

    it("throws ValidationError when payments do not add up", async () => {
      products.getByIds.mockResolvedValue([coffee] as never);

      await expect(
        orderService.create({
          clientId: "c-1",
          lines: [{ productId: 1, quantity: 1 }],
          payments: [{ method: "CARD", amount: 1 }],
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it("throws ResourceNotFoundError when a product does not exist", async () => {
      products.getByIds.mockResolvedValue([]);

      await expect(
        orderService.create({
          clientId: "c-1",
          lines: [{ productId: 1, quantity: 1 }],
          payments: [{ method: "CARD", amount: 303 }],
        }),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it("throws ValidationError when a product is inactive", async () => {
      products.getByIds.mockResolvedValue([
        { ...coffee, isActive: false },
      ] as never);

      await expect(
        orderService.create({
          clientId: "c-1",
          lines: [{ productId: 1, quantity: 1 }],
          payments: [{ method: "CARD", amount: 303 }],
        }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });
});
