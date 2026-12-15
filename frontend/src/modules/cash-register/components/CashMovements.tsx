import { useTranslation } from "react-i18next";
import { useCan } from "@/modules/auth/hooks/useCan";
import Text from "@/shared/components/text/Text";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import type { ApiError } from "@/shared/types/api";
import { useCashMovements } from "../hooks/useCashMovements";
import { OPEN_SESSION_QUERY, useCashSessions } from "../hooks/useCashSessions";
import CashMovementForm from "./CashMovementForm";
import CashMovementList from "./CashMovementList";

/** The open session's movements, and the form to record one. */
const CashMovements = ({ sessionId }: { sessionId: number }) => {
  const { t } = useTranslation("cash");
  const canManage = useCan("cash:manage");
  const { invalidateList: reloadOpenSession } =
    useCashSessions(OPEN_SESSION_QUERY);
  const { useCreate } = useCashMovements(sessionId, {
    onCreateSuccess: () => showSuccessToast(t("movements.toast.recorded")),
    onError: (error: ApiError) => {
      // Someone else closed it: show what the register looks like now.
      if (error.httpStatus === 409) {
        showErrorToast(t("toast.alreadyClosed"));
        reloadOpenSession();
        return;
      }
      showErrorToast(t("movements.toast.error"));
    },
  });
  const { mutate: record, isPending } = useCreate();

  return (
    <div className="flex flex-col gap-6">
      <Text as="h2" variant="heading4">
        {t("movements.title")}
      </Text>
      {canManage && (
        <CashMovementForm
          isPending={isPending}
          onFormSubmit={(data, reset) => record(data, { onSuccess: reset })}
        />
      )}
      <CashMovementList sessionId={sessionId} />
    </div>
  );
};

export default CashMovements;
