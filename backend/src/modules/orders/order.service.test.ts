import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceNotFoundError, ValidationError } from "@/lib/errors.js";
import { productService } from "../products/product.service.js";
import { orderRepository } from "./order.repository.js";
import { orderService } from "./order.service.js";

vi.mock("./order.repository.js", () => ({
  orderRepository: {
    findMany: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
  },
}));
vi.mock("../products/product.service.js", () => ({
  productService: { getByIds: vi.fn() },
}));

const repository = vi.mocked(orderRepository);
const products = vi.mocked(productService);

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
    it("snapshots product data and persists priced lines with totals", async () => {
      products.getByIds.mockResolvedValue([coffee] as never);

      await orderService.create({ lines: [{ productId: 1, quantity: 2 }] });

      expect(products.getByIds).toHaveBeenCalledWith([1]);
      expect(repository.create).toHaveBeenCalledWith({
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
      });
    });

    it("treats a null taxRate as 0%", async () => {
      products.getByIds.mockResolvedValue([
        { ...coffee, taxRate: null },
      ] as never);

      await orderService.create({ lines: [{ productId: 1, quantity: 1 }] });

      expect(repository.create).toHaveBeenCalledWith(
        expect.objectContaining({ taxTotal: 0, total: 250 }),
      );
    });

    it("throws ResourceNotFoundError when a product does not exist", async () => {
      products.getByIds.mockResolvedValue([]);

      await expect(
        orderService.create({ lines: [{ productId: 1, quantity: 1 }] }),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
      expect(repository.create).not.toHaveBeenCalled();
    });

    it("throws ValidationError when a product is inactive", async () => {
      products.getByIds.mockResolvedValue([
        { ...coffee, isActive: false },
      ] as never);

      await expect(
        orderService.create({ lines: [{ productId: 1, quantity: 1 }] }),
      ).rejects.toBeInstanceOf(ValidationError);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });
});
