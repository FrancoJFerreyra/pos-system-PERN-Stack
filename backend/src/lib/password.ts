import { randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const derive = promisify<string, Buffer, number, Buffer>(scrypt);

const SALT_BYTES = 16;
const KEY_BYTES = 64;

/** Stored as `salt:key`, both hex. The salt makes equal passwords differ. */
export async function hashPassword(password: string) {
  const salt = randomBytes(SALT_BYTES);
  const key = await derive(password, salt, KEY_BYTES);
  return `${salt.toString("hex")}:${key.toString("hex")}`;
}

export async function verifyPassword(password: string, storedHash: string) {
  const [salt, key] = storedHash.split(":");
  if (!salt || !key) return false;

  const expected = Buffer.from(key, "hex");
  if (expected.length !== KEY_BYTES) return false;

  const actual = await derive(password, Buffer.from(salt, "hex"), KEY_BYTES);
  // Constant-time comparison: response time must not hint at the right key.
  return timingSafeEqual(actual, expected);
}
