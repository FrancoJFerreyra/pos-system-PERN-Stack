import { useTranslation } from "react-i18next";
import AmountRow from "@/shared/components/amount/AmountRow";
import { Button } from "@/shared/components/button/Button";
import Text from "@/shared/components/text/Text";
import type { ClosedCashSession } from "../types/cash-session";

type Props = {
  session: ClosedCashSession;
  onDone: () => void;
};

const differenceKey = (difference: number) => {
  if (difference === 0) return "summary.balanced";
  return difference < 0 ? "summary.shortage" : "summary.surplus";
};

const CloseSessionSummary = ({ session, onDone }: Props) => {
  const { t } = useTranslation("cash");

  return (
    <div className="flex flex-col gap-4">
      <Text as="h2" variant="heading4">
        {t("summary.title")}
      </Text>
      <AmountRow label={t("summary.expected")} amount={session.expectedCash} />
      <AmountRow label={t("summary.counted")} amount={session.countedCash} />
      <AmountRow
        label={t(differenceKey(session.difference))}
        amount={Math.abs(session.difference)}
        emphasized
      />
      <Button className="w-1/2 mx-auto" size="lg" onClick={onDone}>
        {t("summary.done")}
      </Button>
    </div>
  );
};

export default CloseSessionSummary;
