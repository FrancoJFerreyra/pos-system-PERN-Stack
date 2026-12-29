import { useTranslation } from "react-i18next";
import { useSalesReport } from "../hooks/useReports";
import { formatDay, formatHour } from "../utils/chart.utils";
import ChartCard from "./ChartCard";
import ReportStatus from "./ReportStatus";

/** Axis steps between two whole units would repeat the same number. */
const formatCount = (value: number) =>
  Number.isInteger(value) ? String(value) : "";

const SalesCharts = () => {
  const { t } = useTranslation("dashboard");
  const { data: report, isError } = useSalesReport();

  if (!report) return <ReportStatus isError={isError} />;

  const salesThisMonth = report.byDay.reduce(
    (total, { count }) => total + count,
    0,
  );

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <ChartCard
        title={t("sales.topProducts")}
        labelName={t("chart.product")}
        name={t("chart.units")}
        points={report.topProducts.map(({ name, quantity }) => ({
          label: name,
          value: quantity,
        }))}
        formatValue={formatCount}
        horizontal
      />
      <ChartCard
        title={t("sales.month")}
        total={String(salesThisMonth)}
        labelName={t("chart.day")}
        name={t("chart.sales")}
        points={report.byDay.map(({ day, count }) => ({
          label: formatDay(day),
          value: count,
        }))}
        formatValue={formatCount}
      />
      <div className="lg:col-span-2">
        <ChartCard
          title={t("sales.peakHours")}
          labelName={t("chart.hour")}
          name={t("chart.sales")}
          points={report.byHour.map(({ hour, count }) => ({
            label: formatHour(hour),
            value: count,
          }))}
          formatValue={formatCount}
        />
      </div>
    </div>
  );
};

export default SalesCharts;
