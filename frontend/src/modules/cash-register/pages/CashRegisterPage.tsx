import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCan } from "@/modules/auth/hooks/useCan";
import Card from "@/shared/components/card/Card";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import CashMovements from "../components/CashMovements";
import CloseCashSession from "../components/CloseCashSession";
import CloseSessionSummary from "../components/CloseSessionSummary";
import OpenCashSessionForm from "../components/OpenCashSessionForm";
import OpenSessionDetails from "../components/OpenSessionDetails";
import { OPEN_SESSION_QUERY, useCashSessions } from "../hooks/useCashSessions";
import type { ClosedCashSession } from "../types/cash-session";

const CashRegisterPage = () => {
  const { t } = useTranslation("cash");
  const canManage = useCan("cash:manage");
  // Only this response carries the result, so the page holds on to it.
  const [closedSession, setClosedSession] = useState<ClosedCashSession | null>(
    null,
  );

  const { useList } = useCashSessions(OPEN_SESSION_QUERY);

  // Kept apart from the list so a failed load never reports a failed opening.
  const { useCreate, invalidateList } = useCashSessions({
    ...OPEN_SESSION_QUERY,
    onCreateSuccess: () => showSuccessToast(t("toast.opened")),
    onError: (error: ApiError) => {
      if (error.httpStatus === 409) {
        showErrorToast(t("toast.alreadyOpen"));
        invalidateList();
        return;
      }
      showErrorToast(t("toast.error"));
    },
  });
  const { data: openPage, isPending, isError } = useList();
  const { mutate: openSession, isPending: isOpening } = useCreate();

  const openedSession = openPage?.items[0];

  const renderContent = () => {
    if (closedSession) {
      return (
        <CloseSessionSummary
          session={closedSession}
          onDone={() => setClosedSession(null)}
        />
      );
    }
    if (isPending) {
      return (
        <Text as="p" variant="body">
          {t("session.loading")}
        </Text>
      );
    }
    if (isError) {
      return (
        <Text as="p" variant="body">
          {t("session.loadError")}
        </Text>
      );
    }
    if (openedSession) {
      return (
        <div className="flex flex-col gap-8">
          <OpenSessionDetails session={openedSession} />
          {canManage && (
            <CloseCashSession
              key={openedSession.id}
              sessionId={openedSession.id}
              onClosed={setClosedSession}
            />
          )}
        </div>
      );
    }
    return canManage ? (
      <OpenCashSessionForm disabled={isOpening} onFormSubmit={openSession} />
    ) : (
      <Text as="p" variant="body">
        {t("session.none")}
      </Text>
    );
  };

  return (
    <Container>
      <PageTitle title={t("page.title")} />
      <Container size="4xl" className="mx-auto gap-6">
        <Card padding="lg">{renderContent()}</Card>
        {openedSession && !closedSession && (
          <Card padding="lg">
            <CashMovements
              key={openedSession.id}
              sessionId={openedSession.id}
            />
          </Card>
        )}
      </Container>
    </Container>
  );
};

export default CashRegisterPage;
