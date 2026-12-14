import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requirePermission } from "@/middlewares/require-permission.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import { createOrder, getAllOrders, getOrderById } from "./order.controller.js";
import { createRefund, getRefundable } from "./refund.controller.js";
import { createRefundSchema } from "./refund.schemas.js";
import {
  createOrderSchema,
  getAllOrderQuerySchema,
  getByIdOrderQuerySchema,
} from "./order.schemas.js";

const router = Router();

router.use(authenticate);

router.get(
  "/:id",
  requirePermission("orders:view"),
  validateQuery(getByIdOrderQuerySchema),
  getOrderById,
);
router.get(
  "/",
  requirePermission("orders:view"),
  validateQuery(getAllOrderQuerySchema),
  getAllOrders,
);
router.post(
  "/",
  requirePermission("orders:manage"),
  validateBody(createOrderSchema),
  createOrder,
);

router.get(
  "/:id/refundable",
  requirePermission("refunds:manage"),
  getRefundable,
);
router.post(
  "/:id/refunds",
  requirePermission("refunds:manage"),
  validateBody(createRefundSchema),
  createRefund,
);

export default router;
