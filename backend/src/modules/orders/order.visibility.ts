import type { Role } from "@/generated/prisma/enums.js";

type PaymentWithSession = {
  cashSession?: { status: string };
};

/**
 * The blind count (ADR 0003): while a session is open only an admin may see
 * how its sales were paid, otherwise the expected cash could be added up.
 * The session status the repository attached is dropped either way.
 */
export function applyBlindCount<T extends object>(order: T, role: Role) {
  const { payments, ...rest } = order as T & {
    payments?: PaymentWithSession[];
  };
  if (!payments) return rest;

  const isOpen = payments.some(
    ({ cashSession }) => cashSession?.status === "OPEN",
  );
  if (isOpen && role !== "ADMIN") return rest;

  return {
    ...rest,
    payments: payments.map(({ cashSession: _session, ...payment }) => payment),
  };
}
