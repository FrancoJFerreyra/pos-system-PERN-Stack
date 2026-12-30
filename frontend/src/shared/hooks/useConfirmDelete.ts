import { useTranslation } from "react-i18next";
import Swal from "sweetalert2";

/**
 * Asks before deleting. Resolves to `true` only when the user confirms;
 * `text` says what is lost and is shown as plain text, never as HTML.
 */
export const useConfirmDelete = () => {
  const { t } = useTranslation("common");

  return async (text: string) => {
    const { isConfirmed } = await Swal.fire({
      icon: "warning",
      theme: "dark",
      title: t("confirmDelete.title"),
      text,
      showCancelButton: true,
      focusCancel: true,
      reverseButtons: true,
      cancelButtonText: t("confirmDelete.cancel"),
      confirmButtonText: t("confirmDelete.confirm"),
      confirmButtonColor: "var(--ui-error)",
    });
    return isConfirmed;
  };
};
