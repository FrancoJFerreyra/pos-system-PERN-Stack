import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import {
  requireAccess,
  requirePermission,
} from "@/middlewares/require-permission.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import {
  createCashMovement,
  getCashMovements,
} from "./cash-movement.controller.js";
import {
  createCashMovementSchema,
  getAllCashMovementQuerySchema,
} from "./cash-movement.schemas.js";
import {
  closeCashSession,
  getAllCashSessions,
  getCashSessionById,
  openCashSession,
} from "./cash-session.controller.js";
import {
  closeCashSessionSchema,
  getAllCashSessionQuerySchema,
  getByIdCashSessionQuerySchema,
  openCashSessionSchema,
} from "./cash-session.schemas.js";

const router = Router();

router.use(authenticate);

/** `orders:manage` may only look for the open session, to sell against it. */
const canListSessions = requireAccess((permissions, req) => {
  const { status } = req.validatedQuery as { status?: string };
  return (
    permissions.includes("cash:view") ||
    (permissions.includes("orders:manage") && status === "OPEN")
  );
});

router.get(
  "/",
  validateQuery(getAllCashSessionQuerySchema),
  canListSessions,
  getAllCashSessions,
);
router.get(
  "/:id",
  requirePermission("cash:view"),
  validateQuery(getByIdCashSessionQuerySchema),
  getCashSessionById,
);
router.post(
  "/",
  requirePermission("cash:manage"),
  validateBody(openCashSessionSchema),
  openCashSession,
);

router.post(
  "/:id/close",
  requirePermission("cash:manage"),
  validateBody(closeCashSessionSchema),
  closeCashSession,
);

router.get(
  "/:id/movements",
  requirePermission("cash:view"),
  validateQuery(getAllCashMovementQuerySchema),
  getCashMovements,
);
router.post(
  "/:id/movements",
  requirePermission("cash:manage"),
  validateBody(createCashMovementSchema),
  createCashMovement,
);

export default router;
