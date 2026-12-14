import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import { FormInput, FormInputCurrency } from "@/shared/components/form";
import FormSelect from "@/shared/components/form/FormSelect";
import { getFieldError } from "@/shared/utils/form.utils";
import {
  cashMovementFormSchema,
  type CashMovementFormData,
  type CashMovementFormInput,
} from "../schemas/cash-movement.schema";
import { CASH_MOVEMENT_TYPES } from "../types/cash-movement";

type Props = {
  isPending: boolean;
  /** `reset` empties the form once the movement is recorded. */
  onFormSubmit: (data: CashMovementFormData, reset: () => void) => void;
};

const CashMovementForm = ({ isPending, onFormSubmit }: Props) => {
  const { t } = useTranslation("cash");
  const {
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<CashMovementFormInput, unknown, CashMovementFormData>({
    defaultValues: { type: "OUT", amount: 0, reason: "" },
    resolver: zodResolver(cashMovementFormSchema),
  });
  const fieldError = (field: keyof CashMovementFormData) =>
    getFieldError(t, errors, field, "movements.errors");

  return (
    <form
      onSubmit={handleSubmit((data) => onFormSubmit(data, () => reset()))}
      noValidate
      className="flex flex-col gap-4"
    >
      <FormSelect
        control={control}
        name="type"
        label={t("movements.fields.type")}
        options={CASH_MOVEMENT_TYPES.map((type) => ({
          value: type,
          label: t(`movements.type.${type}`),
        }))}
      />
      <FormInputCurrency
        control={control}
        name="amount"
        label={t("movements.fields.amount")}
        error={fieldError("amount")}
        required
      />
      <FormInput
        control={control}
        name="reason"
        label={t("movements.fields.reason")}
        error={fieldError("reason")}
        required
      />
      <Button className="w-1/2 mx-auto" disabled={isPending}>
        {t("movements.record")}
      </Button>
    </form>
  );
};

export default CashMovementForm;
