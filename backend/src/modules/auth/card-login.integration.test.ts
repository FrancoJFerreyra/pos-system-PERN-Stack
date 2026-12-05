import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { hashCardRef } from "@/lib/card-ref.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const CARD = "00123456789012345678";

const createUser = (overrides: object = {}) =>
  prisma.user.create({
    data: {
      username: "ana",
      email: "ana@example.com",
      passwordHash: "unused",
      name: "Ana",
      lastname: "Perez",
      cardRefHash: hashCardRef(CARD),
      ...overrides,
    },
  });

const cardLogin = (body: object = { cardRef: CARD }) =>
  request(app).post("/api/auth/login/card").send(body);

describe("POST /api/auth/login/card", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it.each(["CASHIER", "MANAGER"])("opens a session for a %s", async (role) => {
    await createUser({ role });

    const response = await cardLogin();

    expect(response.status).toBe(200);
    expect(response.body.data.user).toMatchObject({ username: "ana", role });
    expect(response.body.data.user).not.toHaveProperty("cardRefHash");
    expect(response.body.data.accessToken).toEqual(expect.any(String));
    expect(String(response.headers["set-cookie"])).toContain("refresh_token=");
    await expect(prisma.refreshToken.count()).resolves.toBe(1);
  });

  it("never stores the card number itself", async () => {
    const user = await createUser();

    expect(user.cardRefHash).toMatch(/^[0-9a-f]{64}$/);
    expect(user.cardRefHash).not.toContain(CARD);
  });

  it.each([
    ["an admin", { role: "ADMIN" }, CARD],
    ["a blocked user", { blocked: true }, CARD],
    ["a deleted user", { deletedAt: new Date() }, CARD],
    ["an unknown card", {}, "99999999999999999999"],
  ])("answers the same 401 for %s", async (_case, overrides, cardRef) => {
    await createUser(overrides);

    const response = await cardLogin({ cardRef });

    expect(response.status).toBe(401);
    expect(response.body.message).toBe("Invalid credentials.");
    await expect(prisma.refreshToken.count()).resolves.toBe(0);
  });

  it.each(["1234567", "1".repeat(65), "12345abc90", ""])(
    "answers 400 for the card number '%s'",
    async (cardRef) => {
      await expect(cardLogin({ cardRef })).resolves.toMatchObject({
        status: 400,
      });
    },
  );
});
