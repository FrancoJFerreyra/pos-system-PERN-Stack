import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requirePermission } from "@/middlewares/require-permission.js";
import {
  createProduct,
  deleteProduct,
  getAllProducts,
  getProductById,
  updateProduct,
} from "./product.controller.js";
import { validateBody } from "@/middlewares/validate-body.js";
import {
  createProductSchema,
  getAllProductQuerySchema,
  getByIdProductQuerySchema,
  updateProductSchema,
} from "./product.schemas.js";
import { validateQuery } from "@/middlewares/validate-query.js";

const router = Router();

router.use(authenticate);

router.get(
  "/:id",
  requirePermission("products:view"),
  validateQuery(getByIdProductQuerySchema),
  getProductById,
);
router.get(
  "/",
  requirePermission("products:view"),
  validateQuery(getAllProductQuerySchema),
  getAllProducts,
);
router.post(
  "/",
  requirePermission("products:manage"),
  validateBody(createProductSchema),
  createProduct,
);
router.put(
  "/:id",
  requirePermission("products:manage"),
  validateBody(updateProductSchema),
  updateProduct,
);
router.delete("/:id", requirePermission("products:manage"), deleteProduct);

export default router;
