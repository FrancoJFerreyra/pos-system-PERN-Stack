import { beforeEach, describe, expect, it, vi } from "vitest";
import { UniqueConstraintError } from "@/lib/errors.js";
import { cashSessionRepository } from "./cash-session.repository.js";
import { cashSessionService } from "./cash-session.service.js";

vi.mock("./cash-session.repository.js", () => ({
  cashSessionRepository: { findMany: vi.fn(), create: vi.fn() },
}));

const repository = vi.mocked(cashSessionRepository);

describe("cashSessionService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("open", () => {
    it("creates the session when none is open", async () => {
      repository.findMany.mockResolvedValue([]);

      await cashSessionService.open({ openingFloat: 500 });

      expect(repository.findMany).toHaveBeenCalledWith({ status: "OPEN" });
      expect(repository.create).toHaveBeenCalledWith({ openingFloat: 500 });
    });

    it("throws UniqueConstraintError when a session is already open", async () => {
      repository.findMany.mockResolvedValue([{ id: 1 } as never]);

      await expect(
        cashSessionService.open({ openingFloat: 500 }),
      ).rejects.toBeInstanceOf(UniqueConstraintError);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });
});
