import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import { FormInput } from "@/shared/components/form";
import FormCheckbox from "@/shared/components/form/FormCheckbox";
import FormColumn from "@/shared/components/form/format/FormColumn";
import FormColumnContainer from "@/shared/components/form/format/FormColumnContainer";
import FormController from "@/shared/components/form/FormController";
import FormSelect from "@/shared/components/form/FormSelect";
import { getFieldError } from "@/shared/utils/form.utils";
import {
  createUserFormSchema,
  updateUserFormSchema,
  type UserFormData,
  type UserFormInput,
} from "../schemas/user.schema";
import type { User } from "../types/user";
import CardField from "./CardField";

const ROLES = ["CASHIER", "MANAGER", "ADMIN"] as const;

const DEFAULT_VALUES: UserFormInput = {
  username: "",
  email: "",
  password: "",
  name: "",
  lastname: "",
  role: "CASHIER",
  blocked: false,
};

type Props = {
  user?: User;
  /** Nobody can block or change the role of their own account. */
  isSelf?: boolean;
  isPending: boolean;
  onFormSubmit: (data: UserFormData) => void;
};

const UserForm = ({ user, isSelf = false, isPending, onFormSubmit }: Props) => {
  const { t } = useTranslation("users");
  const {
    handleSubmit,
    control,
    setValue,
    formState: { errors },
    reset,
  } = useForm<UserFormInput, unknown, UserFormData>({
    defaultValues: DEFAULT_VALUES,
    resolver: zodResolver(user ? updateUserFormSchema : createUserFormSchema),
  });
  const role = useWatch({ control, name: "role" });

  useEffect(() => {
    if (!user) return;
    const { username, email, name, lastname, role, blocked } = user;
    reset({
      ...DEFAULT_VALUES,
      username,
      email,
      name,
      lastname,
      role,
      blocked,
    });
  }, [user, reset]);

  // A card alone opens a session, so admins cannot have one.
  useEffect(() => {
    if (role === "ADMIN") setValue("cardRef", undefined);
  }, [role, setValue]);

  const textField = (
    name: "username" | "email" | "password" | "name" | "lastname",
    type = "text",
  ) => (
    <FormInput
      control={control}
      error={getFieldError(t, errors, name)}
      label={t(`form.fields.${name}.label`)}
      name={name}
      type={type}
      required
    />
  );

  return (
    <form
      onSubmit={handleSubmit(onFormSubmit)}
      noValidate
      className="flex flex-col gap-12"
    >
      <FormColumnContainer>
        <FormColumn variant="half">
          {textField("name")}
          {textField("lastname")}
          {textField("email", "email")}
        </FormColumn>
        <FormColumn variant="half">
          {textField("username")}
          {!user && textField("password", "password")}
          {!isSelf && (
            <FormSelect
              control={control}
              label={t("form.fields.role.label")}
              name="role"
              options={ROLES.map((value) => ({
                value,
                label: t(`roles.${value}`),
              }))}
            />
          )}
          {role !== "ADMIN" && (
            <FormController control={control} name="cardRef">
              {({ value, onChange }) => (
                <CardField
                  hasCard={user?.hasCard ?? false}
                  value={value as UserFormInput["cardRef"]}
                  onChange={onChange}
                />
              )}
            </FormController>
          )}
          {user && !isSelf && (
            <FormCheckbox
              control={control}
              label={t("form.fields.blocked.label")}
              name="blocked"
            />
          )}
        </FormColumn>
      </FormColumnContainer>
      <Button className="w-1/2 mx-auto" size="lg" disabled={isPending}>
        {user ? t("form.button.update") : t("form.button.create")}
      </Button>
    </form>
  );
};

export default UserForm;
