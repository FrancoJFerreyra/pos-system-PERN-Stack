import { describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "./password.js";

describe("password hashing", () => {
  it("verifies the password it hashed", async () => {
    const hash = await hashPassword("correct horse");

    expect(hash).not.toContain("correct horse");
    await expect(verifyPassword("correct horse", hash)).resolves.toBe(true);
  });

  it("rejects a different password", async () => {
    const hash = await hashPassword("correct horse");

    await expect(verifyPassword("wrong horse", hash)).resolves.toBe(false);
  });

  it("salts every hash", async () => {
    await expect(hashPassword("same-password")).resolves.not.toBe(
      await hashPassword("same-password"),
    );
  });

  it("rejects a malformed stored hash", async () => {
    await expect(verifyPassword("anything", "plain-text")).resolves.toBe(false);
  });
});
