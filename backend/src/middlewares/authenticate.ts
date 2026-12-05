import type { RequestHandler } from "express";
import { authService } from "@/modules/auth/auth.service.js";
import type { AuthContext } from "@/modules/auth/auth.types.js";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

const BEARER_PREFIX = "Bearer ";

/** Lets the request through only with a valid access token of a live session. */
export const authenticate: RequestHandler = async (req, _res, next) => {
  const header = req.headers.authorization ?? "";
  const token = header.startsWith(BEARER_PREFIX)
    ? header.slice(BEARER_PREFIX.length)
    : "";

  req.auth = await authService.authenticate(token);
  next();
};
