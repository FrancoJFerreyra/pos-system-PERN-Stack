import { useTranslation } from "react-i18next";
import { Link } from "react-router";
import { useCashSessions } from "@/modules/cash-register/hooks/useCashSessions";
import type { CashSessionStatus } from "@/modules/cash-register/types/cash-session";
import { differenceKey } from "@/modules/cash-register/utils/difference.utils";
import ButtonBackView from "@/shared/components/button/ButtonBackView";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { formatDateTime } from "@/shared/utils/date.utils";
import HistoryFilters from "../components/HistoryFilters";
import { useHistoryFilters } from "../hooks/useHistoryFilters";
import { actorName } from "@/shared/utils/actor.utils";

const SESSION_STATUSES: CashSessionStatus[] = ["OPEN", "CLOSED"];

const CashSessionList = ({ params }: { params: Record<string, string> }) => {
  const { t, i18n } = useTranslation(["sales", "cash", "common"]);
  const { useInfiniteList } = useCashSessions({
    scope: `history:${JSON.stringify(params)}`,
    params: { ...params, populate: "openedBy,closedBy" },
  });
  const { items, isPending, isError, hasNextPage, isFetching, fetchNextPage } =
    useInfiniteList();

  return (
    <div className="flex flex-col gap-4">
      {isPending && <p>{t("common:loading")}</p>}
      {isError && <p>{t("cashHistory.loadError")}</p>}
      {items?.length === 0 && <p>{t("cashHistory.empty")}</p>}
      <ul className="flex flex-col gap-2">
        {items?.map((session) => (
          <li key={session.id}>
            <Link
              to={`${session.id}`}
              className="card bg-card w-full p-4 grid grid-cols-1 sm:grid-cols-4 gap-2 items-center"
            >
              <div>
                <p>{formatDateTime(session.openedAt, i18n.language)}</p>
                <p className="text-sm">
                  {actorName(session.openedBy) ?? t("noUser")}
                </p>
              </div>
              <div>
                {session.closedAt && (
                  <>
                    <p>{formatDateTime(session.closedAt, i18n.language)}</p>
                    <p className="text-sm">
                      {actorName(session.closedBy) ?? t("noUser")}
                    </p>
                  </>
                )}
              </div>
              <span>{t(`cashHistory.status.${session.status}`)}</span>
              <span className="sm:text-right">
                {session.difference !== null &&
                  `${t(`cash:${differenceKey(session.difference)}`)} ${formatToCurrency(Math.abs(session.difference))}`}
              </span>
            </Link>
          </li>
        ))}
      </ul>
      <LoadMoreButton
        hasNextPage={hasNextPage}
        isFetching={isFetching}
        onClick={() => void fetchNextPage()}
      />
    </div>
  );
};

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
