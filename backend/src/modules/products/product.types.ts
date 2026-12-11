import { ApiRelationQuery } from "@/common/http/api-types.js";
import { PaginationQuery } from "@/common/http/pagination.js";

export type CreateProductData = {
  categoryId?: number;
  isActive?: boolean;
  name: string;
  price: number;
  sku: string;
  taxRate: number;
};

export type UpdateProductData = {
  categoryId?: number;
  isActive?: boolean;
  name?: string;
  price?: number;
  sku?: string;
  taxRate?: number;
};

export type GetAllProductQuery = {
  categoryId?: number;
  ids?: number[];
  isActive?: boolean;
  name?: string;
  sku?: string;
  minPrice?: number;
  maxPrice?: number;
} & ApiRelationQuery &
  PaginationQuery;

export type GetByIdProductQuery = ApiRelationQuery;
