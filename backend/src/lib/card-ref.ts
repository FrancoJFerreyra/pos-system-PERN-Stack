import { createHmac } from "node:crypto";
import { getCardRefSecret } from "./auth-config.js";

/**
 * Card numbers are guessable digits, so a plain hash could be brute forced
 * from a leaked table; the key kept outside the database prevents that. Being
 * deterministic, the result can still be looked up.
 */
export function hashCardRef(cardRef: string) {
  return createHmac("sha256", getCardRefSecret()).update(cardRef).digest("hex");
}
