import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { Refundable } from "@/modules/cart/types/order";
import AmountRow from "@/shared/components/amount/AmountRow";
import { Button } from "@/shared/components/button/Button";
import { FormInput, FormInputCurrency } from "@/shared/components/form";
import { formatToCurrency, toCents } from "@/shared/utils/currency.utils";
import { refundTotal, type Units } from "../utils/refund.utils";

type RefundFormValues = {
  /** Units typed per order line, as the number field writes them. */
  units: Record<string, string>;
  /**
   * Euros as typed. `null` until then, so cash covers as much of the refund as
   * it can; `""` while the field is empty, which must stay empty: writing a 0
   * back into it would glue the next keystrokes to "0.00".
   */
  cash: number | "" | null;
  reason: string;
};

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

const RefundForm = ({ refundable, isPending, onConfirm }: Props) => {
  const { t } = useTranslation("sales");
  const { control, handleSubmit, setValue, formState } =
    useForm<RefundFormValues>({
      defaultValues: { units: {}, cash: null, reason: "" },
    });
  const typed = useWatch({ control });
  const cashWasTyped = !!formState.dirtyFields.cash;

  const { available } = refundable;
  const lines = refundable.lines.filter((line) => line.quantity > 0);
  const units: Units = Object.fromEntries(
    lines.map(({ orderLineId }) => [
      orderLineId,
      Number(typed.units?.[orderLineId] ?? 0),
    ]),
  );
  const chosen = lines
    .map(({ orderLineId, quantity }) => ({
      orderLineId,
      quantity: units[orderLineId],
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
  const autoCash = Math.min(total, available.CASH);
  const cashIsEmpty = cashWasTyped && typed.cash === "";
  const cash = !cashWasTyped
    ? autoCash
    : cashIsEmpty
      ? 0
      : toCents(Number(typed.cash));
  const card = total - cash;
  const reason = typed.reason ?? "";
  const canSubmit =
    unitsAreValid &&
    !cashIsEmpty &&
    reason.trim() !== "" &&
    cash >= 0 &&
    cash <= available.CASH &&
    card >= 0 &&
    card <= available.CARD;

  // Until the cash is typed, the field shows what cash covers of the refund.
  useEffect(() => {
    if (!cashWasTyped) setValue("cash", autoCash / 100);
  }, [autoCash, cashWasTyped, setValue]);

  const submit = () => {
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
    <form
      onSubmit={handleSubmit(submit)}
      noValidate
      className="flex flex-col gap-4"
    >
      {lines.map((line) => (
        <FormInput
          key={line.orderLineId}
          control={control}
          name={`units.${line.orderLineId}`}
          type="number"
          label={t("refund.units", {
            product: line.productName,
            count: line.quantity,
          })}
        />
      ))}
      <FormInputCurrency
        control={control}
        name="cash"
        label={t("refund.cash", { amount: formatToCurrency(available.CASH) })}
      />
      <AmountRow label={t("refund.card")} amount={Math.max(card, 0)} />
      <FormInput control={control} name="reason" label={t("refund.reason")} />
      <Button disabled={!canSubmit || isPending}>
        {t("refund.submit", { amount: formatToCurrency(total) })}
      </Button>
    </form>
  );
};

export default RefundForm;
