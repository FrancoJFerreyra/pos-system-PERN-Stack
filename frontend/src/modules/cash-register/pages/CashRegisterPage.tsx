import { useTranslation } from "react-i18next";
import Card from "@/shared/components/card/Card";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import OpenCashSessionForm from "../components/OpenCashSessionForm";
import OpenSessionDetails from "../components/OpenSessionDetails";
import { useCashSessions } from "../hooks/useCashSessions";

const CashRegisterPage = () => {
  const { t } = useTranslation("cash");

  const openSessionQuery = { scope: "open", params: { status: "OPEN" } };
  const { useList } = useCashSessions(openSessionQuery);

  // Kept apart from the list so a failed load never reports a failed opening.
  const { useCreate, invalidateList } = useCashSessions({
    ...openSessionQuery,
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
  const { data: sessions, isPending, isError } = useList();
  const { mutate: openSession, isPending: isOpening } = useCreate();

  const renderContent = () => {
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
    const [openedSession] = sessions;
    return openedSession ? (
      <OpenSessionDetails session={openedSession} />
    ) : (
      <OpenCashSessionForm disabled={isOpening} onFormSubmit={openSession} />
    );
  };

  return (
    <Container>
      <PageTitle title={t("page.title")} />
      <Container size="4xl" className="mx-auto">
        <Card padding="lg">{renderContent()}</Card>
      </Container>
    </Container>
  );
};

export default CashRegisterPage;
