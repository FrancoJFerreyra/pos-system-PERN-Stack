import { Router } from "express";
import { isDemoMode } from "@/lib/demo-mode.js";
import { SUCCESS_STATUS_CODES } from "@/utils/http.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";

const router = Router();

// Public: the login page asks before anyone has a session.
router.get("/", (_req, res) => {
  const enabled = isDemoMode();
  const accounts = enabled
    ? DEMO_ACCOUNTS.map(({ username, password, role }) => ({
        username,
        password,
        role,
      }))
    : [];
  res.status(SUCCESS_STATUS_CODES.GET).json({ data: { enabled, accounts } });
});

export default router;
