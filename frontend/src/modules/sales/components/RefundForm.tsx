import { useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import type { Refundable } from "@/modules/cart/types/order";
import AmountRow from "@/shared/components/amount/AmountRow";
import { Button } from "@/shared/components/button/Button";
import InputNumber from "@/shared/components/form/fields/InputNumber";
import { input } from "@/shared/components/form/fields/Input.variants";
import { formatToCurrency, toCents } from "@/shared/utils/currency.utils";
import { refundTotal, type Units } from "../utils/refund.utils";

export type RefundRequest = {
  lines: { orderLineId: number; quantity: number }[];
  payments: { method: "CASH" | "CARD"; amount: number }[];
  reason: string;
};

type Props = {
  refundable: Refundable;
  isPending: boolean;
  onConfirm: (refund: RefundRequest) => void;
};

/** Longest reason the API stores. */
const MAX_REASON_LENGTH = 200;

const RefundForm = ({ refundable, isPending, onConfirm }: Props) => {
  const { t } = useTranslation("sales");
  const [units, setUnits] = useState<Units>({});
  const [reason, setReason] = useState("");
  /** `null` until typed: cash then covers as much of the refund as it can. */
  const [typedCash, setTypedCash] = useState<number | null>(null);

  const { available } = refundable;
  const lines = refundable.lines.filter((line) => line.quantity > 0);
  const chosen = lines
    .map(({ orderLineId, quantity }) => ({
      orderLineId,
      quantity: units[orderLineId] ?? 0,
      left: quantity,
    }))
    .filter((line) => line.quantity !== 0);
  const unitsAreValid =
    chosen.length > 0 &&
    chosen.every(
      ({ quantity, left }) =>
        Number.isInteger(quantity) && quantity > 0 && quantity <= left,
    );
  const total = unitsAreValid ? refundTotal(lines, units) : 0;
  const cash = typedCash ?? Math.min(total, available.CASH);
  const card = total - cash;
  const canSubmit =
    unitsAreValid &&
    reason.trim() !== "" &&
    cash >= 0 &&
    cash <= available.CASH &&
    card >= 0 &&
    card <= available.CARD;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!canSubmit) return;
    onConfirm({
      lines: chosen.map(({ orderLineId, quantity }) => ({
        orderLineId,
        quantity,
      })),
      payments: [
        { method: "CASH" as const, amount: cash },
        { method: "CARD" as const, amount: card },
      ].filter((payment) => payment.amount > 0),
      reason: reason.trim(),
    });
  };

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      {lines.map((line) => (
        <label
          key={line.orderLineId}
          className="flex items-center justify-between gap-4"
        >
          <span>
            {t("refund.units", {
              product: line.productName,
              count: line.quantity,
            })}
          </span>
          <input
            type="number"
            min={0}
            max={line.quantity}
            className={input({ className: "w-24", textAlign: "right" })}
            onChange={(event) =>
              setUnits({
                ...units,
                [line.orderLineId]: Number(event.target.value),
              })
            }
          />
        </label>
      ))}
      <label className="flex flex-col gap-1">
        <span>
          {t("refund.cash", { amount: formatToCurrency(available.CASH) })}
        </span>
        <InputNumber
          formatOptions={{ style: "currency", currency: "EUR" }}
          value={cash / 100}
          onChange={(event) =>
            setTypedCash(toCents(Number(event.target.value)))
          }
        />
      </label>
      <AmountRow label={t("refund.card")} amount={Math.max(card, 0)} />
      <label className="flex flex-col gap-1">
        <span>{t("refund.reason")}</span>
        <input
          type="text"
          maxLength={MAX_REASON_LENGTH}
          className={input()}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </label>
      <Button disabled={!canSubmit || isPending}>
        {t("refund.submit", { amount: formatToCurrency(total) })}
      </Button>
    </form>
  );
};

export default RefundForm;
