import { createHash, randomBytes } from "node:crypto";

const TOKEN_BYTES = 32;

/** Opaque on purpose: it carries no data, it only points at a database row. */
export function generateRefreshToken() {
  return randomBytes(TOKEN_BYTES).toString("base64url");
}

/**
 * Only this hash is stored. A fast, unsalted hash is enough here, unlike for
 * passwords: 256 random bits cannot be guessed, and the same input must give
 * the same output to find the row.
 */
export function hashRefreshToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
