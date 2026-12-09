import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requirePermission } from "@/middlewares/require-permission.js";
import {
  createCategory,
  deleteCategory,
  getAllCategories,
  getCategoryById,
  updateCategory,
} from "./category.controller.js";
import { validateBody } from "@/middlewares/validate-body.js";
import {
  createCategorySchema,
  getByIdCategoryQuerySchema,
  getAllCategoriesQuerySchema,
  updateCategorySchema,
} from "./category.schemas.js";
import { validateQuery } from "@/middlewares/validate-query.js";

const router = Router();

router.use(authenticate);

router.get(
  "/:id",
  requirePermission("categories:view"),
  validateQuery(getByIdCategoryQuerySchema),
  getCategoryById,
);
router.get(
  "/",
  requirePermission("categories:view"),
  validateQuery(getAllCategoriesQuerySchema),
  getAllCategories,
);
router.post(
  "/",
  requirePermission("categories:manage"),
  validateBody(createCategorySchema),
  createCategory,
);
router.put(
  "/:id",
  requirePermission("categories:manage"),
  validateBody(updateCategorySchema),
  updateCategory,
);
router.delete("/:id", requirePermission("categories:manage"), deleteCategory);

export default router;
