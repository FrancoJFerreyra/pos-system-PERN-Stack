import { useTranslation } from "react-i18next";
import { useCan } from "@/modules/auth/hooks/useCan";
import Container from "@/shared/components/container/Container";
import Loader from "@/shared/components/loader/Loader";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import RevenueCharts from "../components/RevenueCharts";
import SalesCharts from "../components/SalesCharts";
import { useRevenueReport, useSalesReport } from "../hooks/useReports";

const Dashboard = () => {
  const { t } = useTranslation("dashboard");
  const canViewRevenue = useCan("reports:view");
  const canViewSales = useCan("orders:view");
  const revenue = useRevenueReport(canViewRevenue);
  const sales = useSalesReport(canViewSales);

  // A report nobody asked for stays pending forever.
  const isLoading =
    (canViewRevenue && revenue.isPending) || (canViewSales && sales.isPending);

  return (
    <Container className="min-h-full gap-6">
      <PageTitle title={t("page.title")} />
      {isLoading ? (
        <Loader className="flex-1" />
      ) : (
        <>
          {(revenue.isError || sales.isError) && (
            <Text as="p" variant="body">
              {t("chart.loadError")}
            </Text>
          )}
          {canViewRevenue && revenue.data && (
            <RevenueCharts report={revenue.data} />
          )}
          {canViewSales && sales.data && <SalesCharts report={sales.data} />}
        </>
      )}
    </Container>
  );
};

export default Dashboard;
