import request from "supertest";
import { beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";

describe("/api/cash-sessions", () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  describe("POST /", () => {
    it("opens a session with the given float", async () => {
      const response = await request(app)
        .post("/api/cash-sessions")
        .send({ openingFloat: 10000 });

      expect(response.status).toBe(200);
      expect(response.body.data).toMatchObject({
        status: "OPEN",
        openingFloat: 10000,
        closedAt: null,
      });
      expect(response.body.data.openedAt).toEqual(expect.any(String));
      expect(await prisma.cashSession.count()).toBe(1);
    });

    it("accepts an empty drawer", async () => {
      const response = await request(app)
        .post("/api/cash-sessions")
        .send({ openingFloat: 0 });

      expect(response.status).toBe(200);
    });

    it.each([{}, { openingFloat: -1 }, { openingFloat: 10.5 }])(
      "rejects %j with 400 and persists nothing",
      async (body) => {
        const response = await request(app)
          .post("/api/cash-sessions")
          .send(body);

        expect(response.status).toBe(400);
        expect(await prisma.cashSession.count()).toBe(0);
      },
    );

    it("accepts the largest storable float and rejects one cent more", async () => {
      const tooLarge = await request(app)
        .post("/api/cash-sessions")
        .send({ openingFloat: 2147483648 });
      const largest = await request(app)
        .post("/api/cash-sessions")
        .send({ openingFloat: 2147483647 });

      expect(tooLarge.status).toBe(400);
      expect(largest.status).toBe(200);
      expect(await prisma.cashSession.count()).toBe(1);
    });

    it("rejects a second open session with 409", async () => {
      await request(app).post("/api/cash-sessions").send({ openingFloat: 100 });

      const response = await request(app)
        .post("/api/cash-sessions")
        .send({ openingFloat: 200 });

      expect(response.status).toBe(409);
      expect(await prisma.cashSession.count()).toBe(1);
    });

    it("keeps a single open session under concurrent requests", async () => {
      const responses = await Promise.all(
        Array.from({ length: 5 }, () =>
          request(app).post("/api/cash-sessions").send({ openingFloat: 100 }),
        ),
      );

      expect(responses.map((response) => response.status).sort()).toEqual([
        200, 409, 409, 409, 409,
      ]);
      expect(await prisma.cashSession.count()).toBe(1);
    });
  });

  describe("database constraint", () => {
    it("refuses a second OPEN row but allows many CLOSED ones", async () => {
      const closed = { status: "CLOSED" as const, openingFloat: 0 };
      await prisma.cashSession.createMany({ data: [closed, closed] });
      await prisma.cashSession.create({ data: { openingFloat: 0 } });

      await expect(
        prisma.cashSession.create({ data: { openingFloat: 0 } }),
      ).rejects.toMatchObject({ code: "P2002" });
    });
  });

  describe("GET /", () => {
    it("returns only the open session when filtering by status", async () => {
      await prisma.cashSession.create({
        data: { status: "CLOSED", openingFloat: 1 },
      });
      await prisma.cashSession.create({ data: { openingFloat: 2 } });

      const response = await request(app).get("/api/cash-sessions?status=OPEN");

      expect(response.status).toBe(200);
      expect(response.body.data).toHaveLength(1);
      expect(response.body.data[0].openingFloat).toBe(2);
    });

    it("rejects an unknown status with 400", async () => {
      const response = await request(app).get("/api/cash-sessions?status=NOPE");

      expect(response.status).toBe(400);
    });
  });
});
