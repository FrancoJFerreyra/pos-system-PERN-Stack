const MIN_SECRET_LENGTH = 32;

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** A work shift: refreshing never extends a session beyond this. */
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

export function getJwtSecret() {
  const secret = process.env.JWT_SECRET ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `JWT_SECRET must have at least ${MIN_SECRET_LENGTH} characters.`,
    );
  }
  return new TextEncoder().encode(secret);
}

/** Secure unless explicitly disabled, for development over plain HTTP. */
export const isCookieSecure = () => process.env.COOKIE_SECURE !== "false";
