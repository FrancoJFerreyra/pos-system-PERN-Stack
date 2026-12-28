import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser, logIn } from "../../../tests/users.js";

type Verb = "get" | "post" | "put" | "delete";

// Every business route with the permission it needs. `cash-sessions` GET is
// covered separately because it has an exception.
const protectedRoutes: [Verb, string, string][] = [
  ["get", "/api/products", "products:view"],
  ["get", "/api/products/1", "products:view"],
  ["post", "/api/products", "products:manage"],
  ["put", "/api/products/1", "products:manage"],
  ["delete", "/api/products/1", "products:manage"],
  ["get", "/api/categories", "categories:view"],
  ["get", "/api/categories/1", "categories:view"],
  ["post", "/api/categories", "categories:manage"],
  ["put", "/api/categories/1", "categories:manage"],
  ["delete", "/api/categories/1", "categories:manage"],
  ["get", "/api/orders", "orders:view"],
  ["get", "/api/orders/1", "orders:view"],
  ["post", "/api/orders", "orders:manage"],
  ["get", "/api/orders/1/refundable", "refunds:manage"],
  ["post", "/api/orders/1/refunds", "refunds:manage"],
  ["get", "/api/reports/sales", "orders:view"],
  ["get", "/api/reports/revenue", "reports:view"],
  ["post", "/api/cash-sessions", "cash:manage"],
  ["post", "/api/cash-sessions/1/close", "cash:manage"],
  ["get", "/api/cash-sessions/1/movements", "cash:view"],
  ["post", "/api/cash-sessions/1/movements", "cash:manage"],
];

const call = (verb: Verb, path: string, authorization?: string) => {
  const req = request(app)[verb](path);
  return authorization ? req.set("Authorization", authorization) : req;
};

describe("business route protection", () => {
  beforeEach(resetDatabase);
  afterAll(() => prisma.$disconnect());

  it.each(protectedRoutes)(
    "%s %s answers 401 without a token",
    async (verb, path) => {
      const response = await call(verb, path);

      expect(response.status).toBe(401);
    },
  );

  it.each(protectedRoutes)(
    "%s %s answers 403 when the role lacks %s",
    async (verb, path, permission) => {
      await createUser("nobody");
      await prisma.rolePermission.create({
        data: { role: "CASHIER", permissions: [] },
      });
      const authorization = await logIn("nobody");

      const response = await call(verb, path, authorization);

      expect(response.status, permission).toBe(403);
    },
  );

  it("lets a role through once it holds the permission, even if it was just granted", async () => {
    await createUser("ana");
    const authorization = await logIn("ana");
    await prisma.rolePermission.create({
      data: { role: "CASHIER", permissions: ["products:view"] },
    });

    const response = await call("get", "/api/products", authorization);

    expect(response.status).toBe(200);
  });

  it("lets an admin through everywhere", async () => {
    await createUser("root", { role: "ADMIN" });
    const authorization = await logIn("root");

    const response = await call("get", "/api/cash-sessions", authorization);

    expect(response.status).toBe(200);
  });

  describe("GET /api/cash-sessions", () => {
    const withPermissions = async (permissions: string[]) => {
      await prisma.rolePermission.create({
        data: { role: "CASHIER", permissions },
      });
      await createUser("ana");
      return logIn("ana");
    };

    it("answers 401 without a token", async () => {
      const response = await call("get", "/api/cash-sessions?status=OPEN");

      expect(response.status).toBe(401);
    });

    it("allows cash:view for any status", async () => {
      const authorization = await withPermissions(["cash:view"]);

      const response = await call("get", "/api/cash-sessions", authorization);

      expect(response.status).toBe(200);
    });

    it("allows orders:manage only to look for the open session", async () => {
      const authorization = await withPermissions(["orders:manage"]);

      const open = await call(
        "get",
        "/api/cash-sessions?status=OPEN",
        authorization,
      );
      const closed = await call(
        "get",
        "/api/cash-sessions?status=CLOSED",
        authorization,
      );
      const all = await call("get", "/api/cash-sessions", authorization);

      expect(open.status).toBe(200);
      expect(closed.status).toBe(403);
      expect(all.status).toBe(403);
    });

    it("rejects a role with neither permission", async () => {
      const authorization = await withPermissions(["orders:view"]);

      const response = await call(
        "get",
        "/api/cash-sessions?status=OPEN",
        authorization,
      );

      expect(response.status).toBe(403);
    });
  });
});
