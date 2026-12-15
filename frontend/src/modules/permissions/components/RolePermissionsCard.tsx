import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Card from "@/shared/components/card/Card";
import Text from "@/shared/components/text/Text";
import type { Permission, Role } from "@/shared/types/auth";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { usePermissions } from "../hooks/usePermissions";
import {
  ACTIONS,
  isPermission,
  RESOURCES,
  samePermissions,
  togglePermission,
} from "../utils/permission.utils";

type Props = {
  role: Role;
  saved: Permission[];
  /** Admin permissions are fixed by the API. */
  readOnly?: boolean;
};

const RolePermissionsCard = ({ role, saved, readOnly = false }: Props) => {
  const { t } = useTranslation("permissions");
  const [draft, setDraft] = useState<Permission[] | null>(null);
  // Once the saved list catches up, drop the draft: a stale one would hide
  // later changes and write the old values back.
  if (draft && samePermissions(draft, saved)) setDraft(null);
  const granted = draft ?? saved;
  const hasChanges = !samePermissions(granted, saved);

  const { useUpdate } = usePermissions({
    onUpdateSuccess: () => {
      showSuccessToast(t("toast.saved", { role: t(`roles.${role}`) }));
    },
    onError: () => {
      showErrorToast(t("toast.error"));
    },
  });
  const { mutate: savePermissions, isPending } = useUpdate(role);

  return (
    <Card className="flex h-full flex-col justify-between gap-4">
      <div className="flex flex-col gap-4">
        <Text as="h2" variant="heading3">
          {t(`roles.${role}`)}
        </Text>
        <table className="w-full text-left">
          <thead>
            <tr>
              <th className="py-1 font-normal">{t("table.resource")}</th>
              {ACTIONS.map((action) => (
                <th key={action} className="py-1 text-center font-normal">
                  {t(`actions.${action}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {RESOURCES.map((resource) => (
              <tr key={resource}>
                <th scope="row" className="py-1 font-semibold">
                  {t(`resources.${resource}`)}
                </th>
                {ACTIONS.map((action) => {
                  const permission = `${resource}:${action}`;
                  return (
                    <td key={action} className="py-1 text-center">
                      {isPermission(permission) && (
                        <input
                          type="checkbox"
                          className="size-4 accent-ui-primary"
                          aria-label={`${t(`resources.${resource}`)}: ${t(`actions.${action}`)}`}
                          checked={granted.includes(permission)}
                          disabled={readOnly || isPending}
                          onChange={() =>
                            setDraft(
                              togglePermission(granted, resource, action),
                            )
                          }
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {readOnly ? (
        <Text as="p" variant="muted">
          {t("adminNotice")}
        </Text>
      ) : (
        <Button
          disabled={!hasChanges || isPending}
          onClick={() => savePermissions({ permissions: granted })}
        >
          {t("button.save")}
        </Button>
      )}
    </Card>
  );
};

export default RolePermissionsCard;
