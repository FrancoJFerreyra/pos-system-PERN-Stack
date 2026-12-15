import { useTranslation } from "react-i18next";
import type { Refund } from "@/modules/cart/types/order";
import AmountRow from "@/shared/components/amount/AmountRow";
import Text from "@/shared/components/text/Text";
import { actorName } from "@/shared/utils/actor.utils";
import { formatDateTime } from "@/shared/utils/date.utils";

/** Who gave back what, when and why. */
const RefundHistory = ({ refunds }: { refunds: Refund[] }) => {
  const { t, i18n } = useTranslation("sales");

  return (
    <div className="flex flex-col gap-3">
      <Text as="h3" variant="heading5">
        {t("detail.refunds")}
      </Text>
      {refunds.map((refund) => (
        <div key={refund.id} className="flex flex-col gap-1">
          <p>
            {formatDateTime(refund.createdAt, i18n.language)} ·{" "}
            {t("detail.refundedBy", { name: actorName(refund.user) })}
          </p>
          <Text as="p" variant="muted">
            {refund.lines
              .map((line) => `${line.quantity} × ${line.orderLine.productName}`)
              .join(", ")}{" "}
            — {refund.reason}
          </Text>
          <AmountRow label={t("detail.refunded")} amount={refund.total} />
          {refund.payments?.map((payment) => (
            <div key={payment.id} className="pl-4 text-sm">
              <AmountRow
                label={t(`detail.method.${payment.method}`)}
                amount={payment.amount}
              />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

export default RefundHistory;
