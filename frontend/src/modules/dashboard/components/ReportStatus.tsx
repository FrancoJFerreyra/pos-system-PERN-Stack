import { useTranslation } from "react-i18next";
import Text from "@/shared/components/text/Text";

type Props = {
  isError: boolean;
};

/** Stands in for a report's charts while it loads or when it fails. */
const ReportStatus = ({ isError }: Props) => {
  const { t } = useTranslation(["dashboard", "common"]);
  return (
    <Text as="p" variant="body">
      {isError ? t("chart.loadError") : t("common:loading")}
    </Text>
  );
};

export default ReportStatus;
