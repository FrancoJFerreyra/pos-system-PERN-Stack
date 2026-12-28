import type { ApexOptions } from "apexcharts";
import "apexcharts/bar";
import Chart from "react-apexcharts/core";

export type ChartPoint = {
  label: string;
  value: number;
};

export type BarChartProps = {
  /** What the values are; the tooltip shows it. */
  name: string;
  points: ChartPoint[];
  formatValue: (value: number) => string;
  /** Lying bars, for labels that are names rather than moments. */
  horizontal?: boolean;
};

const HEIGHT = 280;
const LABEL_STYLE = { colors: "var(--foreground)", fontSize: "12px" };

/** ApexCharts is heavy: load this component with `lazy`. */
const BarChart = ({
  name,
  points,
  formatValue,
  horizontal = false,
}: BarChartProps) => {
  const valueLabels = {
    style: LABEL_STYLE,
    formatter: (value: number) => formatValue(value),
  };
  const options: ApexOptions = {
    chart: {
      background: "transparent",
      fontFamily: "inherit",
      toolbar: { show: false },
      zoom: { enabled: false },
    },
    theme: { mode: "dark" },
    colors: ["var(--ui-primary-400)"],
    plotOptions: {
      bar: { horizontal, borderRadius: 4, borderRadiusApplication: "end" },
    },
    dataLabels: { enabled: false },
    legend: { show: false },
    grid: {
      borderColor: "var(--card-border)",
      xaxis: { lines: { show: horizontal } },
      yaxis: { lines: { show: !horizontal } },
    },
    xaxis: {
      categories: points.map(({ label }) => label),
      axisBorder: { show: false },
      axisTicks: { show: false },
      tooltip: { enabled: false },
      labels: horizontal
        ? (valueLabels as object)
        : { style: LABEL_STYLE, rotate: 0, hideOverlappingLabels: true },
    },
    yaxis: { labels: horizontal ? { style: LABEL_STYLE } : valueLabels },
    tooltip: { y: { formatter: (value: number) => formatValue(value) } },
  };

  return (
    <Chart
      type="bar"
      height={HEIGHT}
      options={options}
      series={[{ name, data: points.map(({ value }) => value) }]}
    />
  );
};

export default BarChart;
