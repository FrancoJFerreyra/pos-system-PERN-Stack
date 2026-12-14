import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceNotFoundError } from "@/lib/errors.js";
import { categoryRepository } from "./category.repository.js";
import { categoryService } from "./category.service.js";

vi.mock("./category.repository.js", () => ({
  categoryRepository: {
    findMany: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

const repository = vi.mocked(categoryRepository);

describe("categoryService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("getById", () => {
    it("returns the category when it exists", async () => {
      const category = { id: 1, name: "Drinks" };
      repository.findById.mockResolvedValue(category as never);

      await expect(
        categoryService.getById(1, { populate: [] }),
      ).resolves.toEqual(category);
    });

    it("throws ResourceNotFoundError when the category does not exist", async () => {
      repository.findById.mockResolvedValue(null);

      await expect(
        categoryService.getById(99, { populate: [] }),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
    });
  });

  it("delegates getAll, create, update and delete to the repository", async () => {
    repository.findMany.mockResolvedValue({ items: [], total: 0 });
    repository.create.mockResolvedValue({ id: 1 } as never);
    repository.update.mockResolvedValue({ id: 1 } as never);
    repository.delete.mockResolvedValue({ id: 1 } as never);

    const list = await categoryService.getAll({
      populate: [],
      page: 1,
      pageSize: 20,
    });
    await categoryService.create({ name: "Food" });
    await categoryService.update(1, { name: "Snacks" });
    await categoryService.delete(1);

    expect(repository.findMany).toHaveBeenCalledWith({
      populate: [],
      page: 1,
      pageSize: 20,
    });
    expect(list).toEqual({
      data: [],
      meta: { page: 1, pageSize: 20, pageCount: 0, total: 0 },
    });
    expect(repository.create).toHaveBeenCalledWith({ name: "Food" });
    expect(repository.update).toHaveBeenCalledWith(1, { name: "Snacks" });
    expect(repository.delete).toHaveBeenCalledWith(1);
  });
});
