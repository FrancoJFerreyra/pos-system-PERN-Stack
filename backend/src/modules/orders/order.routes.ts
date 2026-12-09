import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requirePermission } from "@/middlewares/require-permission.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import { createOrder, getAllOrders, getOrderById } from "./order.controller.js";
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

export default router;
