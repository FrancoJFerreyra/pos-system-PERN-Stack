import type { Role } from "@/generated/prisma/enums.js";

type WithSession = {
  cashSession?: { status: string };
};

type OrderRelations = {
  payments?: WithSession[];
  refunds?: (WithSession & { payments: unknown[] })[];
};

/**
 * The blind count (ADR 0003): while a session is open only an admin may see how
 * its sales were paid or refunded, otherwise the expected cash could be added
 * up. The session status the repository attached is dropped either way.
 */
export function applyBlindCount<T extends object>(order: T, role: Role) {
  const { payments, refunds, ...rest } = order as T & OrderRelations;
  const isHidden = (item: WithSession) =>
    item.cashSession?.status === "OPEN" && role !== "ADMIN";
  const withoutSession = <I extends WithSession>({
    cashSession: _session,
    ...item
  }: I) => item;

  return {
    ...rest,
    ...(payments &&
      !payments.some(isHidden) && { payments: payments.map(withoutSession) }),
    ...(refunds && {
      refunds: refunds.map((refund) => {
        const { payments: methods, ...visible } = withoutSession(refund);
        return isHidden(refund) ? visible : { ...visible, payments: methods };
      }),
    }),
  };
}
