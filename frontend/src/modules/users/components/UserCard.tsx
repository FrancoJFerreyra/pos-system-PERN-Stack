import { Edit, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Card from "@/shared/components/card/Card";
import Text from "@/shared/components/text/Text";
import type { User } from "../types/user";

type Props = {
  user: User;
  isSelf: boolean;
  onEditUser: (id: number) => void;
  onRemoveUser: (user: User) => void;
};

const UserCard = ({ user, isSelf, onEditUser, onRemoveUser }: Props) => {
  const { t } = useTranslation("users");
  return (
    <Card
      className="flex h-full flex-col justify-between gap-4"
      color="default"
    >
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <Text as="h3" variant="heading3">
            {user.name} {user.lastname}
          </Text>
          {!isSelf && (
            <Button
              color="error"
              variant="outlined"
              size="icon"
              aria-label={t("button.delete")}
              onClick={() => onRemoveUser(user)}
            >
              <Trash2 className="size-4" />
            </Button>
          )}
        </div>
        <Text as="p" variant="body">
          {user.username} · {t(`roles.${user.role}`)}
        </Text>
        <Text as="span" variant="muted">
          {user.email}
        </Text>
        {user.hasCard && (
          <Text as="span" variant="muted">
            {t("card.assigned")}
          </Text>
        )}
        {user.blocked && (
          <span className="font-semibold text-error">{t("blocked")}</span>
        )}
      </div>
      <div className="flex justify-center">
        <Button
          startIcon={<Edit className="size-4" />}
          color="primary"
          size="sm"
          onClick={() => onEditUser(user.id)}
        >
          {t("button.update")}
        </Button>
      </div>
    </Card>
  );
};

export default UserCard;
