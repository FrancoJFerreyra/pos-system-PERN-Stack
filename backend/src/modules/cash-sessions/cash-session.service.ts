import { UniqueConstraintError } from "@/lib/errors.js";
import { cashSessionRepository } from "./cash-session.repository.js";
import {
  GetAllCashSessionQuery,
  OpenCashSessionData,
} from "./cash-session.types.js";

export const cashSessionService = {
  async getAll(query: GetAllCashSessionQuery) {
    return cashSessionRepository.findMany(query);
  },

  /**
   * The lookup gives a clear error in the common case; the database index is
   * what actually guarantees a single open session when requests race.
   */
  async open(data: OpenCashSessionData) {
    const [openSession] = await cashSessionRepository.findMany({
      status: "OPEN",
    });
    if (openSession) {
      throw new UniqueConstraintError("status", "OPEN");
    }
    return cashSessionRepository.create(data);
  },
};
