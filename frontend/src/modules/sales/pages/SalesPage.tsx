import { useTranslation } from "react-i18next";
import { useNavigate } from "react-router";
import { useCan } from "@/modules/auth/hooks/useCan";
import { VIEW_PERMISSIONS } from "@/modules/auth/viewPermissions";
import type { OrderStatus } from "@/modules/cart/types/order";
import { Button } from "@/shared/components/button/Button";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import HistoryFilters from "../components/HistoryFilters";
import SalesList from "../components/SalesList";
import { useHistoryFilters } from "../hooks/useHistoryFilters";

const ORDER_STATUSES: OrderStatus[] = ["PAID", "PENDING", "CANCELLED"];

const SalesPage = () => {
  const { t } = useTranslation("sales");
  const navigate = useNavigate();
  const canViewCashHistory = useCan(...VIEW_PERMISSIONS.cashHistory);
  const { values, setFilter, params, isRangeReversed } =
    useHistoryFilters(ORDER_STATUSES);

  return (
    <Container className="gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageTitle title={t("sales.title")} />
        {canViewCashHistory && (
          <Button onClick={() => navigate("cash-history")}>
            {t("cashHistory.title")}
          </Button>
        )}
      </div>
      <Container size="4xl" padding="none" className="mx-auto gap-6">
        <HistoryFilters
          values={values}
          statusOptions={ORDER_STATUSES.map((status) => ({
            value: status,
            label: t(`sales.status.${status}`),
          }))}
          isRangeReversed={isRangeReversed}
          onChange={setFilter}
        />
        {!isRangeReversed && <SalesList params={params} />}
      </Container>
    </Container>
  );
};

export default SalesPage;
