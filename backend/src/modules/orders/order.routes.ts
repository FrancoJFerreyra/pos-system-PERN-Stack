import { Router } from "express";
import { validateBody } from "@/middlewares/validate-body.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import { createOrder, getAllOrders, getOrderById } from "./order.controller.js";
import {
  createOrderSchema,
  getAllOrderQuerySchema,
  getByIdOrderQuerySchema,
} from "./order.schemas.js";

const router = Router();

router.get("/:id", validateQuery(getByIdOrderQuerySchema), getOrderById);
router.get("/", validateQuery(getAllOrderQuerySchema), getAllOrders);
router.post("/", validateBody(createOrderSchema), createOrder);

export default router;
