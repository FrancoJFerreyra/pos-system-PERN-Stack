import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import AmountRow from "@/shared/components/amount/AmountRow";
import { Button } from "@/shared/components/button/Button";
import Modal from "@/shared/components/dialog/Modal";
import { FormInputCurrency } from "@/shared/components/form";
import Text from "@/shared/components/text/Text";
import { getFieldError } from "@/shared/utils/form.utils";
import {
  closeCashSessionFormSchema,
  type CloseCashSessionForm as CloseCashSessionFormData,
  type CloseCashSessionFormInput,
} from "../schemas/cash-session.schema";

type Props = {
  isPending: boolean;
  onConfirm: (data: CloseCashSessionFormData) => void;
};

const CloseCashSessionForm = ({ isPending, onConfirm }: Props) => {
  const { t } = useTranslation("cash");
  const [count, setCount] = useState<CloseCashSessionFormData | null>(null);
  const {
    handleSubmit,
    control,
    formState: { errors },
  } = useForm<CloseCashSessionFormInput, unknown, CloseCashSessionFormData>({
    resolver: zodResolver(closeCashSessionFormSchema),
  });

  // A count already sent cannot be called off, so the dialog stays until it ends.
  const cancel = () => {
    if (!isPending) setCount(null);
  };

  return (
    <>
      <form
        onSubmit={handleSubmit(setCount)}
        noValidate
        className="flex flex-col gap-8"
      >
        <FormInputCurrency
          control={control}
          error={getFieldError(t, errors, "countedCash")}
          label={t("form.fields.countedCash.label")}
          name="countedCash"
          required
        />
        <Button className="w-1/2 mx-auto" size="lg">
          {t("form.button.close")}
        </Button>
      </form>
      <Modal open={count !== null} title={t("confirm.title")} onClose={cancel}>
        {count && (
          <div className="flex flex-col gap-4">
            <AmountRow
              label={t("form.fields.countedCash.label")}
              amount={count.countedCash}
              emphasized
            />
            <Text as="p" variant="body">
              {t("confirm.warning")}
            </Text>
            <div className="flex justify-end gap-3">
              <Button
                type="button"
                variant="outlined"
                disabled={isPending}
                onClick={cancel}
              >
                {t("confirm.cancel")}
              </Button>
              <Button
                type="button"
                disabled={isPending}
                onClick={() => onConfirm(count)}
              >
                {t("confirm.accept")}
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
};

export default CloseCashSessionForm;
