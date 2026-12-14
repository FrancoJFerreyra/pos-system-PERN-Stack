import { useTranslation } from "react-i18next";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import Text from "@/shared/components/text/Text";
import { actorName } from "@/shared/utils/actor.utils";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { formatDateTime } from "@/shared/utils/date.utils";
import { useCashMovements } from "../hooks/useCashMovements";

/** Cash put in or taken out of one session, newest first. */
const CashMovementList = ({ sessionId }: { sessionId: number }) => {
  const { t, i18n } = useTranslation(["cash", "common"]);
  const { useInfiniteList } = useCashMovements(sessionId);
  const { items, isPending, isError, hasNextPage, isFetching, fetchNextPage } =
    useInfiniteList();

  return (
    <div className="flex flex-col gap-4">
      {isPending && <p>{t("common:loading")}</p>}
      {isError && <p>{t("movements.loadError")}</p>}
      {items?.length === 0 && <p>{t("movements.empty")}</p>}
      <ul className="flex flex-col gap-3">
        {items?.map((movement) => (
          <li key={movement.id} className="flex justify-between gap-4">
            <div>
              <p>{movement.reason}</p>
              <Text as="p" variant="muted">
                {formatDateTime(movement.createdAt, i18n.language)} ·{" "}
                {actorName(movement.user)}
              </Text>
            </div>
            <div className="text-right">
              <p>{t(`movements.type.${movement.type}`)}</p>
              <p>{formatToCurrency(movement.amount)}</p>
            </div>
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

export default CashMovementList;
