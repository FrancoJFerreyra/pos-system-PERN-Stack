import { useTranslation } from "react-i18next";
import { useParams } from "react-router";
import CashMovementList from "@/modules/cash-register/components/CashMovementList";
import { useCashSessions } from "@/modules/cash-register/hooks/useCashSessions";
import ButtonBackView from "@/shared/components/button/ButtonBackView";
import Card from "@/shared/components/card/Card";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import CashCount from "../components/CashCount";
import SalesList from "../components/SalesList";

const CashSessionDetailPage = () => {
  const { t } = useTranslation(["sales", "cash", "common"]);
  const { id } = useParams();
  const { useDetail } = useCashSessions({
    scope: "detail",
    params: { populate: "openedBy,closedBy" },
  });
  const { data: session, isError } = useDetail(id);

  const renderContent = () => {
    if (isError) return <p>{t("cashSession.loadError")}</p>;
    if (!session) return <p>{t("common:loading")}</p>;
    return (
      <>
        <Card padding="lg">
          <CashCount session={session} />
        </Card>
        <div className="flex flex-col gap-4">
          <Text as="h2" variant="heading4">
            {t("cash:movements.title")}
          </Text>
          <CashMovementList sessionId={session.id} />
        </div>
        <div className="flex flex-col gap-4">
          <Text as="h2" variant="heading4">
            {t("cashSession.sales")}
          </Text>
          <SalesList params={{ cashSessionId: session.id }} replacePage />
        </div>
      </>
    );
  };

  return (
    <Container className="gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ButtonBackView />
        <PageTitle title={t("cashSession.title", { id })} />
      </div>
      <Container size="4xl" padding="none" className="mx-auto gap-6">
        {renderContent()}
      </Container>
    </Container>
  );
};

export default CashSessionDetailPage;
