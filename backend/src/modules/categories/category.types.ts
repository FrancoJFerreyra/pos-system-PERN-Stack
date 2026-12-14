import { PaginationQuery } from "@/common/http/pagination.js";

export type CreateCategoryData = {
  name: string;
};

export type UpdateCategoryData = {
  name?: string;
};

export type GetAllCategoryQuery = {
  name?: string;
  populate?: string[];
} & PaginationQuery;

export type GetByIdCategoryQuery = {
  populate?: string[];
};
