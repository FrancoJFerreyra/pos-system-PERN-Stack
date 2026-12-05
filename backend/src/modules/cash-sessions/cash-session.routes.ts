import { Router } from "express";
import { validateBody } from "@/middlewares/validate-body.js";
import { validateQuery } from "@/middlewares/validate-query.js";
import {
  closeCashSession,
  getAllCashSessions,
  openCashSession,
} from "./cash-session.controller.js";
import {
  closeCashSessionSchema,
  getAllCashSessionQuerySchema,
  openCashSessionSchema,
} from "./cash-session.schemas.js";

const router = Router();

router.get(
  "/",
  validateQuery(getAllCashSessionQuerySchema),
  getAllCashSessions,
);
router.post("/", validateBody(openCashSessionSchema), openCashSession);

router.post(
  "/:id/close",
  validateBody(closeCashSessionSchema),
  closeCashSession,
);

export default router;
