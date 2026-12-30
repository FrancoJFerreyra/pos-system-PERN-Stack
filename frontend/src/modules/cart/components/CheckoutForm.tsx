import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import { FormInputCurrency } from "@/shared/components/form";
import Text from "@/shared/components/text/Text";
import { toCents } from "@/shared/utils/currency.utils";
import type { PaymentPlan } from "../types/order";
import { splitPayment } from "../utils/payment";
import AmountRow from "@/shared/components/amount/AmountRow";

type FormValues = {
  card: number | "";
  tendered: number | "";
};

type Props = {
  isPending: boolean;
  total: number;
  onCancel: () => void;
  onConfirm: (payments: PaymentPlan[]) => void;
};

const amountInCents = (value: number | "") =>
  value === "" ? 0 : toCents(value);

const CheckoutForm = ({ isPending, total, onCancel, onConfirm }: Props) => {
  const { t } = useTranslation("cart");
  const { control, handleSubmit, reset } = useForm<FormValues>({
    defaultValues: { card: "", tendered: "" },
  });
  const [card, tendered] = useWatch({ control, name: ["card", "tendered"] });
  // The fields work in decimal euros, the total comes in cents.
  const payAllByCard = () => reset({ card: total / 100, tendered: "" });
  const payAllInCash = () => reset({ card: "", tendered: total / 100 });
  const split = splitPayment(
    total,
    amountInCents(card),
    amountInCents(tendered),
  );
  // An untouched cash field is not worth an error yet; the button stays disabled.
  const showError =
    split.error === "cardTooHigh" ||
    (split.error === "tenderedTooLow" && tendered !== "");

  return (
    <form
      noValidate
      className="flex flex-col gap-4"
      onSubmit={handleSubmit(() => {
        if (!split.error) onConfirm(split.payments);
      })}
    >
      <AmountRow label={t("summary.total")} amount={total} emphasized />
      <FormInputCurrency
        control={control}
        label={t("checkout.card")}
        name="card"
        endAddon={
          <Button
            type="button"
            variant="outlined"
            aria-label={t("checkout.allCard")}
            disabled={isPending}
            onClick={payAllByCard}
          >
            100%
          </Button>
        }
      />
      <AmountRow label={t("checkout.cash")} amount={split.cash} />
      <FormInputCurrency
        control={control}
        label={t("checkout.tendered")}
        name="tendered"
        endAddon={
          <Button
            type="button"
            variant="outlined"
            aria-label={t("checkout.allCash")}
            disabled={isPending}
            onClick={payAllInCash}
          >
            100%
          </Button>
        }
      />
      <AmountRow label={t("checkout.change")} amount={split.change} />
      {/* FormErrorMessage only works inside a form field; this spans two. */}
      {showError && split.error && (
        <div role="alert" className="text-error">
          <Text as="p" variant="body">
            {t(`checkout.errors.${split.error}`)}
          </Text>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outlined"
          disabled={isPending}
          onClick={onCancel}
        >
          {t("checkout.cancel")}
        </Button>
        <Button type="submit" disabled={Boolean(split.error) || isPending}>
          {t("checkout.confirm")}
        </Button>
      </div>
    </form>
  );
};

export default CheckoutForm;
