import {
  MAX_AMOUNT_IN_CENTS,
  MAX_ID,
  MAX_IDS_PER_QUERY,
} from "@/common/validations/limits.js";
import { paginationQuerySchema } from "@/common/validations/pagination.schemas.js";
import { createPopulateQuerySchema } from "@/common/validations/common.schemas.js";
import { z } from "zod";

const PRODUCT_POPULATE_ENTITIES = ["category"] as const;

const populateQuerySchema = createPopulateQuerySchema(
  PRODUCT_POPULATE_ENTITIES,
);

const nameSchema = z.string().trim().min(1).max(120);
const skuSchema = z.string().trim().min(1).max(64);
const descriptionSchema = z.string().trim().max(600);
const priceSchema = z.coerce.number().positive().max(MAX_AMOUNT_IN_CENTS);
const taxRateSchema = z.coerce.number().int().min(0).max(100);
const categoryIdSchema = z.coerce.number().int().nullable().optional();
const isActiveSchema = z.coerce.boolean().optional();
// Query strings arrive as text and z.coerce.boolean() turns "false" into true.
const isActiveQuerySchema = z
  .enum(["true", "false"])
  .transform((value) => value === "true")
  .optional();

// `?ids=1,5,9`: the products a client already holds, to refresh them.
const idsQuerySchema = z
  .string()
  .transform((value) => value.split(",").map((id) => id.trim()))
  .pipe(z.array(z.string().regex(/^\d+$/)).min(1).max(MAX_IDS_PER_QUERY))
  .transform((ids) => ids.map(Number))
  .pipe(z.array(z.number().int().positive().max(MAX_ID)))
  .optional();

export const createProductSchema = z.object({
  categoryId: categoryIdSchema,
  description: descriptionSchema.optional(),
  name: nameSchema,
  price: priceSchema,
  taxRate: taxRateSchema,
  sku: skuSchema,
  isActive: isActiveSchema,
});

export const updateProductSchema = z.object({
  categoryId: categoryIdSchema,
  description: descriptionSchema.optional(),
  name: nameSchema.optional(),
  price: priceSchema.optional(),
  taxRate: taxRateSchema.optional(),
  sku: skuSchema.optional(),
  isActive: isActiveSchema,
});

export const getAllProductQuerySchema = z
  .object({
    categoryId: z.coerce.number().int().positive().optional(),
    ids: idsQuerySchema,
    isActive: isActiveQuerySchema,
    maxPrice: priceSchema.optional(),
    minPrice: priceSchema.optional(),
    name: z.string().optional(),
    sku: z.string().optional(),
  })
  .extend(populateQuerySchema.shape)
  .extend(paginationQuerySchema.shape)
  .refine(
    (data) =>
      !data.minPrice || !data.maxPrice || data.maxPrice >= data.minPrice,
    {
      message: "maxPrice must be greater or equal to minPrice",
      path: ["maxPrice"],
    },
  );

export const getByIdProductQuerySchema = populateQuerySchema;
