import { describe, expect, it } from "vitest";
import { buildPaginationMeta, toSkipTake } from "../http/pagination.js";
import { paginationQuerySchema } from "./pagination.schemas.js";

describe("paginationQuerySchema", () => {
  it("defaults to the first page of 20", () => {
    expect(paginationQuerySchema.parse({})).toEqual({ page: 1, pageSize: 20 });
  });

  it("coerces the query strings to numbers", () => {
    expect(paginationQuerySchema.parse({ page: "3", pageSize: "50" })).toEqual({
      page: 3,
      pageSize: 50,
    });
  });

  it("accepts the largest page size", () => {
    expect(paginationQuerySchema.safeParse({ pageSize: "100" }).success).toBe(
      true,
    );
  });

  it.each([
    { page: "0" },
    { page: "-1" },
    { page: "1.5" },
    { page: "abc" },
    { pageSize: "0" },
    { pageSize: "101" },
    { pageSize: "2.5" },
    { pageSize: "abc" },
  ])("rejects %j", (query) => {
    expect(paginationQuerySchema.safeParse(query).success).toBe(false);
  });
});

describe("toSkipTake", () => {
  it("skips the pages before the requested one", () => {
    expect(toSkipTake({ page: 1, pageSize: 20 })).toEqual({
      skip: 0,
      take: 20,
    });
    expect(toSkipTake({ page: 3, pageSize: 10 })).toEqual({
      skip: 20,
      take: 10,
    });
  });
});

describe("buildPaginationMeta", () => {
  it("counts the pages, rounding up", () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 2 }, 5)).toEqual({
      page: 1,
      pageSize: 2,
      pageCount: 3,
      total: 5,
    });
  });

  it("has no pages when there are no rows", () => {
    expect(buildPaginationMeta({ page: 1, pageSize: 20 }, 0)).toEqual({
      page: 1,
      pageSize: 20,
      pageCount: 0,
      total: 0,
    });
  });
});
