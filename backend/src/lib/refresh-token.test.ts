import { describe, expect, it } from "vitest";
import { generateRefreshToken, hashRefreshToken } from "./refresh-token.js";

describe("refresh tokens", () => {
  it("generates an unpredictable, cookie-safe token every time", () => {
    const token = generateRefreshToken();

    // 32 random bytes in base64url.
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(generateRefreshToken()).not.toBe(token);
  });

  it("hashes a token the same way every time, so it can be looked up", () => {
    const token = generateRefreshToken();

    expect(hashRefreshToken(token)).toBe(hashRefreshToken(token));
    expect(hashRefreshToken(token)).toMatch(/^[0-9a-f]{64}$/);
  });

  it("never stores the token itself", () => {
    const token = generateRefreshToken();

    expect(hashRefreshToken(token)).not.toContain(token);
    expect(hashRefreshToken(generateRefreshToken())).not.toBe(
      hashRefreshToken(token),
    );
  });
});
