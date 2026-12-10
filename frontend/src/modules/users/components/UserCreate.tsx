import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useUsers } from "../hooks/useUsers";
import type { UserFormData } from "../schemas/user.schema";
import { getUserErrorMessage } from "../utils/userError.utils";
import UserForm from "./UserForm";

const UserCreate = () => {
  const { t } = useTranslation("users");
  const navigate = useNavigate();
  const { useCreate } = useUsers({
    onCreateSuccess: () => {
      showSuccessToast(t("toast.success.create"));
      navigate("/users");
    },
    onError: (error: ApiError) => {
      showErrorToast(getUserErrorMessage(t, error));
    },
  });
  const { mutate: createUser, isPending } = useCreate();

  // A new user cannot start blocked, so `blocked` is not sent.
  const onFormSubmit = ({
    username,
    email,
    password,
    name,
    lastname,
    role,
    cardRef,
  }: UserFormData) =>
    createUser({
      username,
      email,
      password,
      name,
      lastname,
      role,
      ...(cardRef && { cardRef }),
    });

  return <UserForm isPending={isPending} onFormSubmit={onFormSubmit} />;
};

export default UserCreate;
