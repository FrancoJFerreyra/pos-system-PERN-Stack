import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { Prisma } from "@/generated/prisma/client.js";
import { hashCardRef } from "@/lib/card-ref.js";
import { hashPassword } from "@/lib/password.js";
import { prisma, runInTransaction } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

const credentials = { username: "ana", password: "old-password" };
const CARD = "12345678901234567890";

const createUser = async () =>
  prisma.user.create({
    data: {
      username: credentials.username,
      email: "ana@example.com",
      passwordHash: await hashPassword(credentials.password),
      cardRefHash: hashCardRef(CARD),
      name: "Ana",
      lastname: "Perez",
    },
  });

/** Long enough for a login to verify its credentials and reach the database. */
const pause = () => new Promise((resolve) => setTimeout(resolve, 400));

/** Runs `login` while `change` is written but not yet committed. */
async function loginDuring(
  change: Prisma.UserUpdateInput,
  login: () => request.Test,
) {
  const user = await createUser();
  let settled = false;
  let response!: Promise<request.Response>;

  await runInTransaction(async (tx) => {
    await tx.user.update({ where: { id: user.id }, data: change });
    response = login().then((result) => {
      settled = true;
      return result;
    });
    await pause();
    // It must be waiting for the change, or the test would prove nothing.
    expect(settled).toBe(false);
  });

  return response;
}

describe("login racing a change to the user", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  const passwordLogin = () =>
    request(app).post("/api/auth/login").send(credentials);
  const cardLogin = () =>
    request(app).post("/api/auth/login/card").send({ cardRef: CARD });

  it.each([
    ["the password is replaced", { passwordHash: "replaced" }, passwordLogin],
    ["the user is blocked", { blocked: true }, passwordLogin],
    ["the card is removed", { cardRefHash: null }, cardLogin],
  ])("opens no session when %s meanwhile", async (_case, change, login) => {
    const response = await loginDuring(change, login);

    expect(response.status).toBe(401);
    await expect(prisma.refreshToken.count()).resolves.toBe(0);
  });

  it("still lets two logins of one user run side by side", async () => {
    await createUser();

    const responses = await Promise.all([passwordLogin(), cardLogin()]);

    expect(responses.map((r) => r.status)).toEqual([200, 200]);
  });
});
