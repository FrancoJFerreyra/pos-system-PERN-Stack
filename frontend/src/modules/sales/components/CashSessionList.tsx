import { useTranslation } from "react-i18next";
import { Link, useNavigate } from "react-router";
import { useCashSessions } from "@/modules/cash-register/hooks/useCashSessions";
import type { CashSession } from "@/modules/cash-register/types/cash-session";
import { differenceKey } from "@/modules/cash-register/utils/difference.utils";
import Pagination from "@/shared/components/pagination/Pagination";
import Table, { type TableColumn } from "@/shared/components/table/Table";
import { usePageParam } from "@/shared/hooks/usePageParam";
import { actorName } from "@/shared/utils/actor.utils";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { formatDateTime } from "@/shared/utils/date.utils";

type Props = {
  /** Filters of `GET /api/cash-sessions`. */
  params: Record<string, string>;
};

/** Cash sessions, newest first, by pages; each one links to its detail. */
const CashSessionList = ({ params }: Props) => {
  const { t, i18n } = useTranslation(["sales", "cash", "common"]);
  const navigate = useNavigate();
  const { page } = usePageParam();
  const { usePage } = useCashSessions({
    scope: `history:${JSON.stringify(params)}`,
    params: { ...params, populate: "openedBy,closedBy" },
  });
  const { data, isPending, isError, isPlaceholderData } = usePage(page);

  const columns: TableColumn<CashSession>[] = [
    {
      key: "opened",
      header: t("cashHistory.openedBy"),
      cell: (session) => {
        const date = formatDateTime(session.openedAt, i18n.language);
        return (
          <>
            <Link
              to={`${session.id}`}
              className="outline-none"
              aria-label={`${t("cashSession.title", { id: session.id })}, ${date}`}
            >
              {date}
            </Link>
            <p className="text-sm">
              {actorName(session.openedBy) ?? t("noUser")}
            </p>
          </>
        );
      },
    },
    {
      key: "closed",
      header: t("cashHistory.closedBy"),
      cell: (session) =>
        session.closedAt && (
          <>
            <p>{formatDateTime(session.closedAt, i18n.language)}</p>
            <p className="text-sm">
              {actorName(session.closedBy) ?? t("noUser")}
            </p>
          </>
        ),
    },
    {
      key: "status",
      header: t("cashHistory.statusLabel"),
      cell: (session) => t(`cashHistory.status.${session.status}`),
    },
    {
      key: "difference",
      header: t("cashHistory.difference"),
      align: "end",
      cell: (session) =>
        session.difference !== null &&
        `${t(`cash:${differenceKey(session.difference)}`)} ${formatToCurrency(Math.abs(session.difference))}`,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {isPending && <p>{t("common:loading")}</p>}
      {isError && <p>{t("cashHistory.loadError")}</p>}
      {data?.meta.total === 0 && <p>{t("cashHistory.empty")}</p>}
      {data && data.items.length > 0 && (
        <Table
          caption={t("cashHistory.title")}
          columns={columns}
          rows={data.items}
          getRowKey={(session) => session.id}
          onRowClick={(session) => navigate(`${session.id}`)}
          isBusy={isPlaceholderData}
        />
      )}
      {data && <Pagination meta={data.meta} />}
    </div>
  );
};

export default CashSessionList;
