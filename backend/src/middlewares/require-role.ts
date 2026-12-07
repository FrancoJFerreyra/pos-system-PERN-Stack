import type { RequestHandler } from "express";
import type { Role } from "@/generated/prisma/enums.js";
import { ForbiddenError } from "@/lib/errors.js";

/** Goes after `authenticate`, which reads the role from the database. */
export const requireRole =
  (role: Role): RequestHandler =>
  (req, _res, next) => {
    if (req.auth?.user.role !== role) {
      throw new ForbiddenError("You are not allowed to do this.");
    }
    next();
  };
