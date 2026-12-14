import { describe, expect, it } from "vitest";
import {
  createProductSchema,
  getAllProductQuerySchema,
} from "./product.schemas.js";

const validProduct = { name: "Coffee", sku: "COF-1", price: 250, taxRate: 21 };

describe("createProductSchema", () => {
  it("accepts a valid product and trims text fields", () => {
    const result = createProductSchema.parse({
      ...validProduct,
      name: "  Coffee  ",
    });

    expect(result.name).toBe("Coffee");
  });

  it.each([
    ["empty name", { name: "" }],
    ["non-positive price", { price: 0 }],
    ["tax rate above 100", { taxRate: 101 }],
    ["fractional tax rate", { taxRate: 10.5 }],
    ["missing sku", { sku: undefined }],
  ])("rejects %s", (_label, override) => {
    const result = createProductSchema.safeParse({
      ...validProduct,
      ...override,
    });

    expect(result.success).toBe(false);
  });
});

describe("getAllProductQuerySchema", () => {
  it("coerces query strings and parses populate into a list", () => {
    const result = getAllProductQuerySchema.parse({
      minPrice: "100",
      maxPrice: "500",
      populate: "category",
    });

    expect(result).toMatchObject({
      minPrice: 100,
      maxPrice: 500,
      populate: ["category"],
    });
  });

  it("parses ids into a list of numbers", () => {
    expect(getAllProductQuerySchema.parse({ ids: "1, 5,9" }).ids).toEqual([
      1, 5, 9,
    ]);
  });

  it("leaves ids undefined when it is not sent", () => {
    expect(getAllProductQuerySchema.parse({}).ids).toBeUndefined();
  });

  it.each(["abc", "0", "-1", "1.5", "1,,2", ""])("rejects ids=%j", (ids) => {
    expect(getAllProductQuerySchema.safeParse({ ids }).success).toBe(false);
  });

  it("rejects maxPrice lower than minPrice", () => {
    const result = getAllProductQuerySchema.safeParse({
      minPrice: "500",
      maxPrice: "100",
    });

    expect(result.success).toBe(false);
  });
});

describe("getAllProductQuerySchema isActive", () => {
  it.each([
    ["true", true],
    ["false", false],
  ])("parses the query string %s as %s", (raw, expected) => {
    const result = getAllProductQuerySchema.parse({ isActive: raw });

    expect(result.isActive).toBe(expected);
  });

  it("rejects values that are not true or false", () => {
    const result = getAllProductQuerySchema.safeParse({ isActive: "maybe" });

    expect(result.success).toBe(false);
  });
});
