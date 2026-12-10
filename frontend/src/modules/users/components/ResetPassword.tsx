import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Modal from "@/shared/components/dialog/Modal";
import { FormInput } from "@/shared/components/form";
import type { ApiError } from "@/shared/types/api";
import { getFieldError } from "@/shared/utils/form.utils";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useResetPassword } from "../hooks/useUsers";
import {
  resetPasswordFormSchema,
  type ResetPasswordForm,
} from "../schemas/user.schema";
import { getUserErrorMessage } from "../utils/userError.utils";

type Props = {
  userId: number;
};

const ResetPassword = ({ userId }: Props) => {
  const { t } = useTranslation("users");
  const [isOpen, setIsOpen] = useState(false);
  const {
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm<ResetPasswordForm>({
    defaultValues: { password: "" },
    resolver: zodResolver(resetPasswordFormSchema),
  });

  const close = () => {
    setIsOpen(false);
    reset();
  };

  const { mutate: resetPassword, isPending } = useResetPassword(userId, {
    onUpdateSuccess: () => {
      showSuccessToast(t("toast.success.password"));
      close();
    },
    onError: (error: ApiError) => {
      showErrorToast(getUserErrorMessage(t, error));
    },
  });

  return (
    <>
      <Button
        type="button"
        variant="outlined"
        color="warning"
        className="mx-auto"
        onClick={() => setIsOpen(true)}
      >
        {t("password.button")}
      </Button>
      <Modal open={isOpen} title={t("password.title")} onClose={close}>
        <form
          onSubmit={handleSubmit((data) => resetPassword(data))}
          noValidate
          className="flex flex-col gap-6"
        >
          <p>{t("password.warning")}</p>
          <FormInput
            control={control}
            error={getFieldError(t, errors, "password")}
            label={t("form.fields.password.label")}
            name="password"
            type="password"
            required
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="outlined" onClick={close}>
              {t("button.cancel")}
            </Button>
            <Button disabled={isPending}>{t("password.confirm")}</Button>
          </div>
        </form>
      </Modal>
    </>
  );
};

export default ResetPassword;
