import { useTranslation } from "react-i18next";
import type { CashSessionStatus } from "@/modules/cash-register/types/cash-session";
import ButtonBackView from "@/shared/components/button/ButtonBackView";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import CashSessionList from "../components/CashSessionList";
import HistoryFilters from "../components/HistoryFilters";
import { useHistoryFilters } from "../hooks/useHistoryFilters";

const SESSION_STATUSES: CashSessionStatus[] = ["OPEN", "CLOSED"];

const CashHistoryPage = () => {
  const { t } = useTranslation("sales");
  const { values, setFilter, params, isRangeReversed } =
    useHistoryFilters(SESSION_STATUSES);

  return (
    <Container className="gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <ButtonBackView />
        <PageTitle title={t("cashHistory.title")} />
      </div>
      <Container size="4xl" padding="none" className="mx-auto gap-6">
        <HistoryFilters
          values={values}
          statusOptions={SESSION_STATUSES.map((status) => ({
            value: status,
            label: t(`cashHistory.status.${status}`),
          }))}
          isRangeReversed={isRangeReversed}
          onChange={setFilter}
        />
        {!isRangeReversed && <CashSessionList params={params} />}
      </Container>
    </Container>
  );
};

export default CashHistoryPage;
