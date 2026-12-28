import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useOrders } from "@/modules/cart/hooks/useOrders";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { formatDateTime } from "@/shared/utils/date.utils";
import { actorName } from "@/shared/utils/actor.utils";
import SaleDetailModal from "./SaleDetailModal";

type Props = {
  /** Filters of `GET /api/orders`. */
  params: Record<string, string | number>;
};

/** Sales, newest first, by pages; choosing one opens its detail. */
const SalesList = ({ params }: Props) => {
  const { t, i18n } = useTranslation(["sales", "common"]);
  const [openSaleId, setOpenSaleId] = useState<number | null>(null);
  const { useInfiniteList } = useOrders({
    scope: `history:${JSON.stringify(params)}`,
    params: { ...params, populate: "user" },
  });
  const { items, isPending, isError, hasNextPage, isFetching, fetchNextPage } =
    useInfiniteList();

  return (
    <div className="flex flex-col gap-4">
      {isPending && <p>{t("common:loading")}</p>}
      {isError && <p>{t("sales.loadError")}</p>}
      {items?.length === 0 && <p>{t("sales.empty")}</p>}
      <ul className="flex flex-col gap-2">
        {items?.map((sale) => (
          <li key={sale.id}>
            <button
              type="button"
              className="card bg-card w-full p-4 grid grid-cols-2 sm:grid-cols-4 gap-2 items-center text-left cursor-pointer"
              onClick={() => setOpenSaleId(sale.id)}
            >
              <span>{formatDateTime(sale.createdAt, i18n.language)}</span>
              <span>{actorName(sale.user) ?? t("noUser")}</span>
              <span>{t(`sales.status.${sale.status}`)}</span>
              <span className="flex flex-col text-right">
                <Text as="span" variant="heading5">
                  {formatToCurrency(sale.total)}
                </Text>
                {sale.syncedLateAt && (
                  <Text as="span" variant="muted">
                    {t("list.syncedLate")}
                  </Text>
                )}
                {sale.refundedTotal > 0 && (
                  <Text as="span" variant="muted">
                    {t("list.refunded", {
                      amount: formatToCurrency(sale.refundedTotal),
                      kept: formatToCurrency(sale.netTotal),
                    })}
                  </Text>
                )}
              </span>
            </button>
          </li>
        ))}
      </ul>
      <LoadMoreButton
        hasNextPage={hasNextPage}
        isFetching={isFetching}
        onClick={() => void fetchNextPage()}
      />
      <SaleDetailModal
        saleId={openSaleId}
        onClose={() => setOpenSaleId(null)}
      />
    </div>
  );
};

export default SalesList;
