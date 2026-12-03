import { ResourceNotFoundError, ValidationError } from "@/lib/errors.js";
import { productService } from "../products/product.service.js";
import { calculateLinePricing, calculateOrderTotals } from "./order.pricing.js";
import { orderRepository } from "./order.repository.js";
import {
  CreateOrderData,
  GetAllOrderQuery,
  GetByIdOrderQuery,
  NewOrderLineData,
} from "./order.types.js";

export const orderService = {
  async getAll(query: GetAllOrderQuery) {
    return orderRepository.findMany(query);
  },

  async getById(id: number, query: GetByIdOrderQuery) {
    const order = await orderRepository.findById(id, query);
    if (!order) {
      throw new ResourceNotFoundError("Order", { id });
    }
    return order;
  },

  /** Prices each line from the current product data and stores it as a snapshot. */
  async create({ lines }: CreateOrderData) {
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

    return orderRepository.create({
      ...calculateOrderTotals(orderLines),
      lines: orderLines,
    });
  },
};
