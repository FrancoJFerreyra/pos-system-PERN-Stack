import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requirePermission } from "@/middlewares/require-permission.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import { getRevenueReport, getSalesReport } from "./report.controller.js";
import { reportQuerySchema } from "./report.schemas.js";

const router = Router();

router.use(authenticate);

router.get(
  "/sales",
  requirePermission("orders:view"),
  validateQuery(reportQuerySchema),
  getSalesReport,
);
router.get(
  "/revenue",
  requirePermission("reports:view"),
  validateQuery(reportQuerySchema),
  getRevenueReport,
);

export default router;
