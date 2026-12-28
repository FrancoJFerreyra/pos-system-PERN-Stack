import { Router } from "express";
import { authenticate } from "@/middlewares/authenticate.js";
import { requirePermission } from "@/middlewares/require-permission.js";
import { validateBody } from "@/middlewares/validate-body.js";
import { createIntent } from "./card-payment.controller.js";
import { createIntentSchema } from "./card-payment.schemas.js";

const router = Router();

router.use(authenticate);

router.post(
  "/intents",
  requirePermission("orders:manage"),
  validateBody(createIntentSchema),
  createIntent,
);

export default router;
