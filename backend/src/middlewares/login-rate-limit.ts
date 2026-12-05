import { rateLimit } from "express-rate-limit";
import {
  FAILED_LOGIN_WINDOW_MS,
  MAX_FAILED_LOGINS,
} from "@/common/validations/limits.js";
import { TooManyRequestsError } from "@/lib/errors.js";

/**
 * Slows down guessing. Only failures count, so a busy shared terminal that
 * logs in correctly is never blocked. Counters are in memory, per process.
 */
export const loginRateLimit = rateLimit({
  windowMs: FAILED_LOGIN_WINDOW_MS,
  limit: MAX_FAILED_LOGINS,
  skipSuccessfulRequests: true,
  handler: (_req, _res, next) => {
    next(
      new TooManyRequestsError("Too many failed attempts. Try again later."),
    );
  },
});
