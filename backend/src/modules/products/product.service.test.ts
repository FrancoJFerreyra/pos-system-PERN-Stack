import { beforeEach, describe, expect, it, vi } from "vitest";
import { ResourceNotFoundError } from "@/lib/errors.js";
import { productRepository } from "./product.repository.js";
import { productService } from "./product.service.js";

vi.mock("./product.repository.js", () => ({
  productRepository: {
    findMany: vi.fn(),
    findById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
}));

const repository = vi.mocked(productRepository);

describe("productService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("getById", () => {
    it("returns the product when it exists", async () => {
      const product = { id: 1, name: "Coffee" };
      repository.findById.mockResolvedValue(product as never);

      await expect(
        productService.getById(1, { populate: [] }),
      ).resolves.toEqual(product);
      expect(repository.findById).toHaveBeenCalledWith(1, { populate: [] });
    });

    it("throws ResourceNotFoundError when the product does not exist", async () => {
      repository.findById.mockResolvedValue(null);

      await expect(
        productService.getById(99, { populate: [] }),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
    });
  });

  it("delegates getAll, create, update and delete to the repository", async () => {
    repository.findMany.mockResolvedValue({ items: [], total: 0 });
    repository.create.mockResolvedValue({ id: 1 } as never);
    repository.update.mockResolvedValue({ id: 1 } as never);
    repository.delete.mockResolvedValue({ id: 1 } as never);

    const list = await productService.getAll({
      populate: [],
      page: 1,
      pageSize: 20,
    });
    await productService.create({ name: "Tea" } as never);
    await productService.update(1, { name: "Green tea" });
    await productService.delete(1);

    expect(repository.findMany).toHaveBeenCalledWith({
      populate: [],
      page: 1,
      pageSize: 20,
    });
    expect(list).toEqual({
      data: [],
      meta: { page: 1, pageSize: 20, pageCount: 0, total: 0 },
    });
    expect(repository.create).toHaveBeenCalledWith({ name: "Tea" });
    expect(repository.update).toHaveBeenCalledWith(1, { name: "Green tea" });
    expect(repository.delete).toHaveBeenCalledWith(1);
  });
});
