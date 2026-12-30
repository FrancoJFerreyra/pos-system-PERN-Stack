import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrders } from "@/modules/cart/hooks/useOrders";
import type { Order } from "@/modules/cart/types/order";
import { Button } from "@/shared/components/button/Button";
import Pagination from "@/shared/components/pagination/Pagination";
import Table, { type TableColumn } from "@/shared/components/table/Table";
import Text from "@/shared/components/text/Text";
import { usePageParam } from "@/shared/hooks/usePageParam";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { formatDateTime } from "@/shared/utils/date.utils";
import { actorName } from "@/shared/utils/actor.utils";
import SaleDetailModal from "./SaleDetailModal";

type Props = {
  /** Filters of `GET /api/orders`. */
  params: Record<string, string | number>;
  /** Keeps page changes out of the history, so going back leaves the screen. */
  replacePage?: boolean;
};

/** Sales, newest first, by pages; choosing one opens its detail. */
const SalesList = ({ params, replacePage }: Props) => {
  const { t, i18n } = useTranslation(["sales", "common"]);
  const [openSaleId, setOpenSaleId] = useState<number | null>(null);
  const { page } = usePageParam();
  const { usePage } = useOrders({
    scope: `history:${JSON.stringify(params)}`,
    params: { ...params, populate: "user" },
  });
  const { data, isPending, isError, isPlaceholderData } = usePage(page);

  const columns: TableColumn<Order>[] = [
    {
      key: "date",
      header: t("list.date"),
      cell: (sale) => {
        const date = formatDateTime(sale.createdAt, i18n.language);
        return (
          <Button
            variant="ghost"
            size="none"
            className="text-left font-normal"
            aria-label={`${t("detail.title", { id: sale.id })}, ${date}`}
            onClick={() => setOpenSaleId(sale.id)}
          >
            {date}
          </Button>
        );
      },
    },
    {
      key: "seller",
      header: t("list.seller"),
      cell: (sale) => actorName(sale.user) ?? t("noUser"),
    },
    {
      key: "status",
      header: t("list.status"),
      cell: (sale) => (
        <>
          <p>{t(`sales.status.${sale.status}`)}</p>
          {sale.syncedLateAt && (
            <Text as="p" variant="muted">
              {t("list.syncedLate")}
            </Text>
          )}
        </>
      ),
    },
    {
      key: "total",
      header: t("list.total"),
      align: "end",
      cell: (sale) => (
        <>
          <Text as="p" variant="heading5">
            {formatToCurrency(sale.total)}
          </Text>
          {sale.refundedTotal > 0 && (
            <Text as="p" variant="muted">
              {t("list.refunded", {
                amount: formatToCurrency(sale.refundedTotal),
                kept: formatToCurrency(sale.netTotal),
              })}
            </Text>
          )}
        </>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      {isPending && <p>{t("common:loading")}</p>}
      {isError && <p>{t("sales.loadError")}</p>}
      {data?.meta.total === 0 && <p>{t("sales.empty")}</p>}
      {data && data.items.length > 0 && (
        <Table
          caption={t("sales.title")}
          columns={columns}
          rows={data.items}
          getRowKey={(sale) => sale.id}
          onRowClick={(sale) => setOpenSaleId(sale.id)}
          isBusy={isPlaceholderData}
        />
      )}
      {data && <Pagination meta={data.meta} replace={replacePage} />}
      <SaleDetailModal
        saleId={openSaleId}
        onClose={() => setOpenSaleId(null)}
      />
    </div>
  );
};

export default SalesList;
