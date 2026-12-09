const MIN_SECRET_LENGTH = 32;

export const ACCESS_TOKEN_TTL_SECONDS = 15 * 60;

/** A work shift: refreshing never extends a session beyond this. */
export const SESSION_TTL_MS = 8 * 60 * 60 * 1000;

function requireSecret(name: "JWT_SECRET" | "CARD_REF_SECRET") {
  const secret = process.env[name] ?? "";
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(
      `${name} must have at least ${MIN_SECRET_LENGTH} characters.`,
    );
  }
  return secret;
}

export const getJwtSecret = () =>
  new TextEncoder().encode(requireSecret("JWT_SECRET"));

export const getCardRefSecret = () => requireSecret("CARD_REF_SECRET");

/** Secure unless explicitly disabled, for development over plain HTTP. */
export const isCookieSecure = () => process.env.COOKIE_SECURE !== "false";

/**
 * Origins allowed to call the API with credentials, from the comma-separated
 * `CORS_ORIGINS`. Empty when unset: only same-origin callers get through.
 */
export const getAllowedOrigins = () =>
  (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
