import { lazy, Suspense } from "react";
import { useTranslation } from "react-i18next";
import type { BarChartProps } from "@/shared/components/bar-chart/BarChart";
import Card from "@/shared/components/card/Card";
import Text from "@/shared/components/text/Text";

const BarChart = lazy(() => import("@/shared/components/bar-chart/BarChart"));

type Props = BarChartProps & {
  title: string;
  /** What the labels are: the header of their column for screen readers. */
  labelName: string;
  /** The figure the chart adds up to. */
  total?: string;
};

const ChartCard = ({ title, labelName, total, ...chart }: Props) => {
  const { t } = useTranslation("dashboard");
  const { name, points, formatValue } = chart;
  const isEmpty = points.every(({ value }) => value === 0);

  // `relative` holds the hidden table: loose, it would make the page scroll too.
  return (
    <Card className="relative flex min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-1">
        <Text as="h2" variant="heading5">
          {title}
        </Text>
        {total && (
          <Text as="p" variant="heading2">
            {total}
          </Text>
        )}
      </div>
      {isEmpty ? (
        <Text as="p" variant="body">
          {t("chart.empty")}
        </Text>
      ) : (
        <>
          <div aria-hidden="true" className="min-h-72">
            <Suspense>
              <BarChart {...chart} />
            </Suspense>
          </div>
          <div className="sr-only">
            <table>
              <caption>{title}</caption>
              <thead>
                <tr>
                  <th scope="col">{labelName}</th>
                  <th scope="col">{name}</th>
                </tr>
              </thead>
              <tbody>
                {points.map(({ label, value }, index) => (
                  <tr key={index}>
                    <th scope="row">{label}</th>
                    <td>{formatValue(value)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </Card>
  );
};

export default ChartCard;
