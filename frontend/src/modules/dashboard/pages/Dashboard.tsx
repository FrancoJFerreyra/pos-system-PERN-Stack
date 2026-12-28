import { useTranslation } from "react-i18next";
import { useCan } from "@/modules/auth/hooks/useCan";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import RevenueCharts from "../components/RevenueCharts";
import SalesCharts from "../components/SalesCharts";

const Dashboard = () => {
  const { t } = useTranslation("dashboard");
  const canViewRevenue = useCan("reports:view");
  const canViewSales = useCan("orders:view");

  return (
    <Container className="gap-6">
      <PageTitle title={t("page.title")} />
      {canViewRevenue && <RevenueCharts />}
      {canViewSales && <SalesCharts />}
    </Container>
  );
};

export default Dashboard;
