import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import { FormInputCurrency } from "@/shared/components/form";
import { getFieldError } from "@/shared/utils/form.utils";
import {
  openCashSessionFormSchema,
  type OpenCashSessionForm as OpenCashSessionFormData,
  type OpenCashSessionFormInput,
} from "../schemas/cash-session.schema";

type Props = {
  disabled: boolean;
  onFormSubmit: (data: OpenCashSessionFormData) => void;
};

const OpenCashSessionForm = ({ disabled, onFormSubmit }: Props) => {
  const { t } = useTranslation("cash");
  const {
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<OpenCashSessionFormInput, unknown, OpenCashSessionFormData>({
    defaultValues: { openingFloat: 0 },
    resolver: zodResolver(openCashSessionFormSchema),
  });

  return (
    <form
      onSubmit={handleSubmit(onFormSubmit)}
      noValidate
      className="flex flex-col gap-8"
    >
      <FormInputCurrency
        control={control}
        error={getFieldError(t, errors, "openingFloat")}
        label={t("form.fields.openingFloat.label")}
        name="openingFloat"
        required
      />
      <Button className="w-1/2 mx-auto" size="lg" disabled={disabled}>
        {t("form.button.open")}
      </Button>
    </form>
  );
};

export default OpenCashSessionForm;
