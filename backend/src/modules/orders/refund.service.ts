import { PaymentMethod } from "@/generated/prisma/enums.js";
import { ResourceNotFoundError, ValidationError } from "@/lib/errors.js";
import { runInTransaction } from "@/lib/prisma.js";
import { cashSessionService } from "../cash-sessions/cash-session.service.js";
import { cardPaymentService } from "../card-payments/card-payment.service.js";
import { splitCardRefund } from "./refund.cards.js";
import { calculateRefundShare } from "./refund.pricing.js";
import { refundRepository } from "./refund.repository.js";
import { CreateRefundData, RefundPaymentData } from "./refund.types.js";

type Sale = NonNullable<Awaited<ReturnType<typeof refundRepository.findSale>>>;

const sum = <T>(items: T[], value: (item: T) => number) =>
  items.reduce((total, item) => total + value(item), 0);

const refundedUnits = (line: Sale["lines"][number]) =>
  sum(line.refundLines, (refunded) => refunded.quantity);

/** What each method received for the sale and has not given back yet. */
const availableByMethod = ({ payments, refunds }: Sale) => {
  const left = (method: PaymentMethod) => {
    const of = (items: { method: PaymentMethod; amount: number }[]) =>
      sum(
        items.filter((item) => item.method === method),
        (item) => item.amount,
      );
    return of(payments) - of(refunds.flatMap((refund) => refund.payments));
  };
  return { CASH: left("CASH"), CARD: left("CARD") };
};

/** Leaves room for Stripe to answer before the transaction is given up. */
const REFUND_TRANSACTION_TIMEOUT_MS = 15_000;

/** Returns the card money through Stripe, noting which refund returned what. */
const refundCard = async (
  amount: number,
  { payments, refunds }: Sale,
): Promise<RefundPaymentData[]> =>
  Promise.all(
    splitCardRefund(
      amount,
      payments,
      refunds.flatMap((refund) => refund.payments),
    ).map(async ({ paymentIntentId, ...part }) => ({
      method: "CARD" as const,
      amount: part.amount,
      ...(paymentIntentId && {
        stripePaymentIntentId: paymentIntentId,
        stripeRefundId: await cardPaymentService.refund({
          paymentIntentId,
          ...part,
        }),
      }),
    })),
  );

export const refundService = {
  async getRefundable(orderId: number) {
    const sale = await refundRepository.findSale(orderId);
    if (!sale) {
      throw new ResourceNotFoundError("Order", { id: orderId });
    }
    return {
      lines: sale.lines.map((line) => ({
        orderLineId: line.id,
        productName: line.productName,
        quantity: line.quantity - refundedUnits(line),
        refundedQuantity: refundedUnits(line),
        lineSubtotal: line.lineSubtotal,
        lineTax: line.lineTax,
      })),
      available: availableByMethod(sale),
    };
  },

  /**
   * Gives back units of a sale out of the open session. The amounts come from
   * the sale itself; the caller only chooses the units and the methods. Card
   * money goes back through Stripe once everything else was checked, and nothing
   * is stored if Stripe does not return it.
   */
  async create(
    orderId: number,
    { lines, payments, reason }: CreateRefundData,
    userId: number,
  ) {
    return runInTransaction(
      async (tx) => {
        const session = await cashSessionService.lockOpenSession(tx);
        const sale =
          (await refundRepository.lockOrder(tx, orderId)) &&
          (await refundRepository.findSale(orderId, tx));
        if (!sale) {
          throw new ResourceNotFoundError("Order", { id: orderId });
        }

        const refundLines = lines.map(({ orderLineId, quantity }) => {
          const line = sale.lines.find(({ id }) => id === orderLineId);
          if (!line) {
            throw new ValidationError(
              `Line ${orderLineId} is not part of this sale.`,
            );
          }
          const refunded = refundedUnits(line);
          if (quantity > line.quantity - refunded) {
            throw new ValidationError(
              `Only ${line.quantity - refunded} of '${line.productName}' can still be refunded.`,
            );
          }
          const share = (amount: number) =>
            calculateRefundShare(
              { amount, quantity: line.quantity },
              refunded,
              quantity,
            );
          return {
            orderLineId,
            quantity,
            subtotal: share(line.lineSubtotal),
            tax: share(line.lineTax),
          };
        });

        const total = sum(refundLines, (line) => line.subtotal + line.tax);
        const paid = sum(payments, (payment) => payment.amount);
        if (paid !== total) {
          throw new ValidationError(
            `Payments add up to ${paid} but the refund total is ${total}.`,
          );
        }
        const available = availableByMethod(sale);
        for (const { method, amount } of payments) {
          if (amount > available[method]) {
            throw new ValidationError(
              `Only ${available[method]} can be refunded by ${method}.`,
            );
          }
        }

        const card = payments.find(({ method }) => method === "CARD");
        const cash = payments.filter(({ method }) => method === "CASH");

        return refundRepository.create(
          {
            orderId,
            cashSessionId: session.id,
            userId,
            total,
            reason,
            lines: refundLines,
            payments: [
              ...cash,
              ...(card ? await refundCard(card.amount, sale) : []),
            ],
          },
          tx,
        );
      },
      { timeout: REFUND_TRANSACTION_TIMEOUT_MS },
    );
  },
};
