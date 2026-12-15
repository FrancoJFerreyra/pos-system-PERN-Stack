import type request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { prisma, runInTransaction } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { adminAgent } from "../../../tests/users.js";
import { cashSessionService } from "./cash-session.service.js";

let api: Awaited<ReturnType<typeof adminAgent>>;

const openSession = (openingFloat = 10000) =>
  prisma.cashSession.create({ data: { openingFloat } });

const addMovement = (sessionId: number | string, body: object) =>
  api.post(`/api/cash-sessions/${sessionId}/movements`).send(body);

const listMovements = (sessionId: number | string, query = "") =>
  api.get(`/api/cash-sessions/${sessionId}/movements${query}`);

const close = (sessionId: number, countedCash: number) =>
  api.post(`/api/cash-sessions/${sessionId}/close`).send({ countedCash });

const withdrawal = { type: "OUT", amount: 2500, reason: "Supplier" };

describe("/api/cash-sessions/:id/movements", () => {
  beforeEach(async () => {
    await resetDatabase();
    api = await adminAgent();
  });

  describe("POST", () => {
    it("records the movement with the user who made it", async () => {
      const session = await openSession();
      const root = await prisma.user.findUniqueOrThrow({
        where: { username: "root" },
      });

      const response = await addMovement(session.id, {
        ...withdrawal,
        reason: "  Supplier  ",
        userId: 999,
      });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        cashSessionId: session.id,
        type: "OUT",
        amount: 2500,
        reason: "Supplier",
        userId: root.id,
      });
      expect(await prisma.cashMovement.count()).toBe(1);
    });

    it.each([
      {},
      { ...withdrawal, type: "SIDEWAYS" },
      { ...withdrawal, amount: 0 },
      { ...withdrawal, amount: -100 },
      { ...withdrawal, amount: 10.5 },
      { ...withdrawal, amount: 2147483648 },
      { ...withdrawal, reason: "   " },
      { ...withdrawal, reason: "x".repeat(201) },
    ])("rejects %j with 400 and persists nothing", async (body) => {
      const session = await openSession();

      const response = await addMovement(session.id, body);

      expect(response.status).toBe(400);
      expect(await prisma.cashMovement.count()).toBe(0);
    });

    it("allows withdrawing more than the drawer holds", async () => {
      const session = await openSession(100);

      const response = await addMovement(session.id, withdrawal);

      expect(response.status).toBe(200);
    });

    it("answers 404 for an unknown session", async () => {
      const response = await addMovement(999, withdrawal);

      expect(response.status).toBe(404);
    });

    it("rejects an invalid session id with 400", async () => {
      const response = await addMovement("abc", withdrawal);

      expect(response.status).toBe(400);
    });

    it("refuses a closed session with 409", async () => {
      const session = await openSession(0);
      await close(session.id, 0);

      const response = await addMovement(session.id, withdrawal);

      expect(response.status).toBe(409);
      expect(await prisma.cashMovement.count()).toBe(0);
    });
  });

  describe("GET", () => {
    it("lists this session's movements, newest first, with who", async () => {
      const previous = await prisma.cashSession.create({
        data: { status: "CLOSED", openingFloat: 0 },
      });
      const session = await openSession();
      const root = await prisma.user.findUniqueOrThrow({
        where: { username: "root" },
      });
      await prisma.cashMovement.create({
        data: { ...other(previous.id), userId: root.id },
      });
      await addMovement(session.id, withdrawal);
      await addMovement(session.id, {
        type: "IN",
        amount: 700,
        reason: "Change",
      });

      const response = await listMovements(session.id, "?populate=user");

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject([
        { type: "IN", amount: 700, user: { name: "Test" } },
        { type: "OUT", amount: 2500, user: { name: "Test" } },
      ]);
      expect(response.body.data[0].user.passwordHash).toBeUndefined();
      expect(response.body.meta).toMatchObject({ total: 2, page: 1 });
    });

    it("paginates", async () => {
      const session = await openSession();
      await addMovement(session.id, withdrawal);
      await addMovement(session.id, withdrawal);

      const response = await listMovements(session.id, "?pageSize=1&page=2");

      expect(response.body.data).toHaveLength(1);
      expect(response.body.meta).toMatchObject({ total: 2, pageCount: 2 });
    });

    it("answers 404 for an unknown session", async () => {
      const response = await listMovements(999);

      expect(response.status).toBe(404);
    });
  });

  describe("closing the session", () => {
    it("adds the cash put in and subtracts the cash taken out", async () => {
      const session = await openSession(10000);
      await addMovement(session.id, withdrawal);
      await addMovement(session.id, {
        type: "IN",
        amount: 700,
        reason: "Change",
      });

      const response = await close(session.id, 8200);

      expect(response.body.data).toMatchObject({
        expectedCash: 8200,
        difference: 0,
      });
    });

    it("waits for a movement in progress and counts it", async () => {
      const session = await openSession(1000);
      const root = await prisma.user.findUniqueOrThrow({
        where: { username: "root" },
      });
      let closing: Promise<request.Response> | undefined;

      await runInTransaction(async (tx) => {
        await cashSessionService.lockOpenSessionById(session.id, tx);
        closing = close(session.id, 700).then((res) => res);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await tx.cashMovement.create({
          data: {
            cashSessionId: session.id,
            type: "OUT",
            amount: 300,
            reason: "Supplier",
            userId: root.id,
          },
        });
      });
      const response = await closing!;

      expect(response.body.data).toMatchObject({
        expectedCash: 700,
        difference: 0,
      });
    });
  });
});

/** A movement of some other session, to check it is left out. */
function other(cashSessionId: number) {
  return { cashSessionId, type: "IN" as const, amount: 1, reason: "Other" };
}
