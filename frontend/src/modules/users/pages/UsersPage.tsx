import { Plus } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { Button } from "@/shared/components/button/Button";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import Container from "@/shared/components/container/Container";
import Modal from "@/shared/components/dialog/Modal";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import UserCard from "../components/UserCard";
import { useUsers } from "../hooks/useUsers";
import type { User } from "../types/user";
import { getUserErrorMessage } from "../utils/userError.utils";

const UsersPage = () => {
  const { t } = useTranslation("users");
  const navigate = useNavigate();
  const currentUserId = useAuthStore((state) => state.user?.id);
  const [userToRemove, setUserToRemove] = useState<User | null>(null);
  const { useInfiniteList, useRemove } = useUsers({
    onRemoveSuccess: () => {
      showSuccessToast(t("toast.success.remove"));
    },
    onError: (error: ApiError) => {
      showErrorToast(getUserErrorMessage(t, error));
    },
  });
  const { items, isError, hasNextPage, isFetching, fetchNextPage } =
    useInfiniteList();
  const { mutate: removeUser } = useRemove();

  const closeConfirmation = () => setUserToRemove(null);

  const confirmRemoval = () => {
    if (userToRemove) removeUser(userToRemove.id);
    closeConfirmation();
  };

  return (
    <Container className="gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle title={t("page.title")} />
        <Button
          startIcon={<Plus className="size-4" />}
          onClick={() => navigate("/users/create")}
        >
          {t("button.create")}
        </Button>
      </div>
      {isError && (
        <Text as="p" variant="body">
          {t("page.loadError")}
        </Text>
      )}
      <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {items?.map((user) => (
          <li key={user.id}>
            <UserCard
              user={user}
              isSelf={user.id === currentUserId}
              onEditUser={(id) => navigate(`update/${id}`)}
              onRemoveUser={setUserToRemove}
            />
          </li>
        ))}
      </ul>
      <LoadMoreButton
        hasNextPage={hasNextPage}
        isFetching={isFetching}
        onClick={() => void fetchNextPage()}
      />
      <Modal
        open={userToRemove !== null}
        title={t("remove.title")}
        onClose={closeConfirmation}
      >
        <p>{t("remove.warning", { username: userToRemove?.username })}</p>
        <div className="flex justify-end gap-2">
          <Button variant="outlined" onClick={closeConfirmation}>
            {t("button.cancel")}
          </Button>
          <Button color="error" onClick={confirmRemoval}>
            {t("button.delete")}
          </Button>
        </div>
      </Modal>
    </Container>
  );
};

export default UsersPage;
