import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  ConflictError,
  ResourceNotFoundError,
  UniqueConstraintError,
} from "@/lib/errors.js";
import { paymentService } from "../orders/payment.service.js";
import { cashMovementRepository } from "./cash-movement.repository.js";
import { cashSessionRepository } from "./cash-session.repository.js";
import { cashSessionService } from "./cash-session.service.js";

vi.mock("./cash-session.repository.js", () => ({
  cashSessionRepository: {
    findOpen: vi.fn(),
    create: vi.fn(),
    lockById: vi.fn(),
    close: vi.fn(),
  },
}));
vi.mock("../orders/payment.service.js", () => ({
  paymentService: { getCashTotal: vi.fn() },
}));
vi.mock("./cash-movement.repository.js", () => ({
  cashMovementRepository: { sumNet: vi.fn() },
}));
vi.mock("@/lib/prisma.js", () => ({
  runInTransaction: (work: (tx: object) => unknown) => work({}),
}));

const repository = vi.mocked(cashSessionRepository);

describe("cashSessionService", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe("open", () => {
    it("creates the session when none is open", async () => {
      repository.findOpen.mockResolvedValue(null);

      await cashSessionService.open({ openingFloat: 500 }, 7);

      expect(repository.findOpen).toHaveBeenCalled();
      expect(repository.create).toHaveBeenCalledWith({ openingFloat: 500 }, 7);
    });

    it("throws UniqueConstraintError when a session is already open", async () => {
      repository.findOpen.mockResolvedValue({ id: 1 } as never);

      await expect(
        cashSessionService.open({ openingFloat: 500 }, 7),
      ).rejects.toBeInstanceOf(UniqueConstraintError);
      expect(repository.create).not.toHaveBeenCalled();
    });
  });

  describe("close", () => {
    it("stores the expected cash and the difference", async () => {
      repository.lockById.mockResolvedValue({
        id: 1,
        status: "OPEN",
        openingFloat: 1000,
      });
      vi.mocked(paymentService.getCashTotal).mockResolvedValue(500);
      vi.mocked(cashMovementRepository.sumNet).mockResolvedValue(-200);

      await cashSessionService.close(1, { countedCash: 1400 }, 7);

      expect(repository.close).toHaveBeenCalledWith(
        {},
        1,
        { countedCash: 1400, expectedCash: 1300, difference: 100 },
        7,
      );
    });

    it("throws ResourceNotFoundError for an unknown session", async () => {
      repository.lockById.mockResolvedValue(null);

      await expect(
        cashSessionService.close(1, { countedCash: 0 }, 7),
      ).rejects.toBeInstanceOf(ResourceNotFoundError);
      expect(repository.close).not.toHaveBeenCalled();
    });

    it("throws ConflictError for a closed session", async () => {
      repository.lockById.mockResolvedValue({
        id: 1,
        status: "CLOSED",
        openingFloat: 0,
      });

      await expect(
        cashSessionService.close(1, { countedCash: 0 }, 7),
      ).rejects.toBeInstanceOf(ConflictError);
      expect(repository.close).not.toHaveBeenCalled();
    });
  });
});
