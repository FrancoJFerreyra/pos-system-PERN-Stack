import { buildIncludeQuery } from "@/common/http/api-queries.js";
import { toSkipTake } from "@/common/http/pagination.js";
import { CategoryWhereInput } from "@/generated/prisma/models.js";
import { prisma } from "../../lib/prisma.js";
import {
  GetAllCategoryQuery,
  CreateCategoryData,
  UpdateCategoryData,
  GetByIdCategoryQuery,
} from "./category.types.js";

const buildWhereQuery = (
  query: GetAllCategoryQuery,
): CategoryWhereInput | {} =>
  query?.name
    ? {
        name: {
          contains: query.name,
          mode: "insensitive",
        },
      }
    : {};

export const categoryRepository = {
  async findMany(query: GetAllCategoryQuery) {
    const where = buildWhereQuery(query);
    const include = buildIncludeQuery(query?.populate);
    const [items, total] = await prisma.$transaction([
      prisma.category.findMany({
        where,
        include,
        orderBy: { id: "asc" },
        ...toSkipTake(query),
      }),
      prisma.category.count({ where }),
    ]);
    return { items, total };
  },

  async findById(id: number, query: GetByIdCategoryQuery) {
    const include = buildIncludeQuery(query?.populate);
    return prisma.category.findUnique({
      where: {
        id,
      },
      include,
    });
  },

  async create(data: CreateCategoryData) {
    return prisma.category.create({ data });
  },

  async update(id: number, data: UpdateCategoryData) {
    return prisma.category.update({
      where: {
        id,
      },
      data,
    });
  },

  async delete(id: number) {
    return prisma.category.delete({
      where: {
        id,
      },
    });
  },
};
