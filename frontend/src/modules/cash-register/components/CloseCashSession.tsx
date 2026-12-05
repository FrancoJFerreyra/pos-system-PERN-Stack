import { useTranslation } from "react-i18next";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useCloseCashSession } from "../hooks/useCashSessions";
import type { ClosedCashSession } from "../types/cash-session";
import CloseCashSessionForm from "./CloseCashSessionForm";

type Props = {
  sessionId: number;
  onClosed: (session: ClosedCashSession) => void;
};

const CloseCashSession = ({ sessionId, onClosed }: Props) => {
  const { t } = useTranslation("cash");
  const { mutate: closeSession, isPending } = useCloseCashSession(sessionId, {
    onClosed: (session) => {
      showSuccessToast(t("toast.closed"));
      onClosed(session);
    },
    onError: (error) =>
      showErrorToast(
        t(
          error.httpStatus === 409 ? "toast.alreadyClosed" : "toast.closeError",
        ),
      ),
  });

  return (
    <CloseCashSessionForm isPending={isPending} onConfirm={closeSession} />
  );
};

export default CloseCashSession;
