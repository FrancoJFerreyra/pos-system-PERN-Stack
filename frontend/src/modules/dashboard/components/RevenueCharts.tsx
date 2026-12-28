import { useTranslation } from "react-i18next";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { useRevenueReport } from "../hooks/useReports";
import { formatDay, formatHour } from "../utils/chart.utils";
import ChartCard from "./ChartCard";
import ReportStatus from "./ReportStatus";

const RevenueCharts = () => {
  const { t } = useTranslation("dashboard");
  const { data: report, isError } = useRevenueReport();

  if (!report) return <ReportStatus isError={isError} />;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ChartCard
        title={t("revenue.today")}
        total={formatToCurrency(report.today.total)}
        labelName={t("chart.hour")}
        name={t("chart.amount")}
        points={report.today.byHour.map(({ hour, amount }) => ({
          label: formatHour(hour),
          value: amount,
        }))}
        formatValue={formatToCurrency}
      />
      <ChartCard
        title={t("revenue.month")}
        total={formatToCurrency(report.month.total)}
        labelName={t("chart.day")}
        name={t("chart.amount")}
        points={report.month.byDay.map(({ day, amount }) => ({
          label: formatDay(day),
          value: amount,
        }))}
        formatValue={formatToCurrency}
      />
    </div>
  );
};

export default RevenueCharts;
