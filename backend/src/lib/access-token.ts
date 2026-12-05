import { SignJWT } from "jose";
import { ACCESS_TOKEN_TTL_SECONDS, getJwtSecret } from "./auth-config.js";

/**
 * Carries only identifiers: the user and their role are re-read on each
 * request, so a change applies without waiting for the token to expire.
 */
export function signAccessToken(userId: number, sessionId: string) {
  const issuedAt = Math.floor(Date.now() / 1000);
  return new SignJWT({ sid: sessionId })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(String(userId))
    .setIssuedAt(issuedAt)
    .setExpirationTime(issuedAt + ACCESS_TOKEN_TTL_SECONDS)
    .sign(getJwtSecret());
}
