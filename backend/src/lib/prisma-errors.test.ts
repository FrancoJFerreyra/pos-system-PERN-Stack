import { describe, expect, it } from "vitest";
import {
  ForeignKeyConstraintError,
  ResourceNotFoundError,
  UniqueConstraintError,
} from "./errors.js";
import { mapPrismaError } from "./prisma-errors.js";

const prismaError = (code: string, meta?: Record<string, unknown>) =>
  Object.assign(new Error("prisma"), {
    name: "PrismaClientKnownRequestError",
    code,
    meta,
  });

describe("mapPrismaError", () => {
  it("maps P2025 to ResourceNotFoundError (404)", () => {
    const mapped = mapPrismaError(prismaError("P2025"));

    expect(mapped).toBeInstanceOf(ResourceNotFoundError);
    expect((mapped as ResourceNotFoundError).code).toBe(404);
  });

  it("maps P2002 to UniqueConstraintError (409) using the target field", () => {
    const mapped = mapPrismaError(prismaError("P2002", { target: ["sku"] }));

    expect(mapped).toBeInstanceOf(UniqueConstraintError);
    expect((mapped as UniqueConstraintError).code).toBe(409);
    expect((mapped as UniqueConstraintError).data).toMatchObject({
      field: "sku",
    });
  });

  it("words the P2002 message without a value when Prisma gives none", () => {
    const mapped = mapPrismaError(prismaError("P2002", { target: ["sku"] }));

    expect((mapped as UniqueConstraintError).message).toBe(
      "A record with this sku already exists.",
    );
  });

  it("keeps the value in the message when one is known", () => {
    expect(new UniqueConstraintError("status", "OPEN").message).toBe(
      "A record with status='OPEN' already exists.",
    );
  });

  it("maps P2003 to ForeignKeyConstraintError (400)", () => {
    const mapped = mapPrismaError(prismaError("P2003"));

    expect(mapped).toBeInstanceOf(ForeignKeyConstraintError);
    expect((mapped as ForeignKeyConstraintError).code).toBe(400);
  });

  it("returns unknown Prisma codes untouched", () => {
    const error = prismaError("P9999");

    expect(mapPrismaError(error)).toBe(error);
  });

  it("returns non-Prisma errors untouched", () => {
    const error = new Error("boom");

    expect(mapPrismaError(error)).toBe(error);
  });
});
