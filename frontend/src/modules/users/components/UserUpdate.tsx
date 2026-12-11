import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import Text from "@/shared/components/text/Text";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useUsers } from "../hooks/useUsers";
import type { UserFormData } from "../schemas/user.schema";
import { getUserErrorMessage } from "../utils/userError.utils";
import ResetPassword from "./ResetPassword";
import UserForm from "./UserForm";

type Props = {
  id: string;
};

const UserUpdate = ({ id }: Props) => {
  const { t } = useTranslation("users");
  const navigate = useNavigate();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const { useUpdate, useDetail } = useUsers({
    onUpdateSuccess: () => {
      showSuccessToast(t("toast.success.update"));
      navigate("/users");
    },
    onError: (error: ApiError) => {
      showErrorToast(getUserErrorMessage(t, error));
    },
  });
  const { mutate: updateUser, isPending } = useUpdate(id);
  const { data: user, error } = useDetail(id);

  // Only a 404 says the user is gone. Any other failure keeps a form that is
  // already open, so a failed refetch does not throw away unsaved edits.
  const isGone = error?.httpStatus === 404;
  if (isGone || (!user && error)) {
    return (
      <Text as="p" variant="body">
        {getUserErrorMessage(t, error)}
      </Text>
    );
  }
  if (!user) return null;

  const isSelf = user.id === currentUserId;

  // The password has its own action; own role and block cannot change.
  const onFormSubmit = ({
    username,
    email,
    name,
    lastname,
    role,
    blocked,
    cardRef,
  }: UserFormData) =>
    updateUser({
      username,
      email,
      name,
      lastname,
      ...(!isSelf && { role, blocked }),
      ...(cardRef !== undefined && { cardRef }),
    });

  return (
    <div className="flex flex-col gap-8">
      <UserForm
        user={user}
        isSelf={isSelf}
        isPending={isPending}
        onFormSubmit={onFormSubmit}
      />
      {!isSelf && <ResetPassword userId={user.id} />}
    </div>
  );
};

export default UserUpdate;
