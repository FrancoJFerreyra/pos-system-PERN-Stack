import { useTranslation } from "react-i18next";
import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import type { CashSession } from "../types/cash-session";

type Props = {
  session: CashSession;
};

const OpenSessionDetails = ({ session }: Props) => {
  const { t, i18n } = useTranslation("cash");
  const openedAt = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(session.openedAt));

  return (
    <div className="flex flex-col gap-4">
      <Text as="h2" variant="heading4">
        {t("session.open")}
      </Text>
      <div className="flex justify-between">
        <Text as="span" variant="body">
          {t("session.openedAt")}
        </Text>
        <Text as="span" variant="body">
          {openedAt}
        </Text>
      </div>
      <div className="flex justify-between">
        <Text as="span" variant="body">
          {t("session.openingFloat")}
        </Text>
        <Text as="span" variant="body">
          {formatToCurrency(session.openingFloat)}
        </Text>
      </div>
    </div>
  );
};

export default OpenSessionDetails;
