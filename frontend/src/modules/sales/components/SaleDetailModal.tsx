import { useTranslation } from "react-i18next";
import { useOrders } from "@/modules/cart/hooks/useOrders";
import type { Order } from "@/modules/cart/types/order";
import AmountRow from "@/shared/components/amount/AmountRow";
import { Button } from "@/shared/components/button/Button";
import Modal from "@/shared/components/dialog/Modal";
import Text from "@/shared/components/text/Text";
import { formatDateTime } from "@/shared/utils/date.utils";
import { actorName } from "@/shared/utils/actor.utils";

type Props = {
  /** `null` keeps the modal closed. */
  saleId: number | null;
  onClose: () => void;
};

const SaleDetail = ({ sale }: { sale: Order }) => {
  const { t, i18n } = useTranslation("sales");

  return (
    <div className="flex flex-col gap-4 max-h-[calc(100vh-18rem)] overflow-y-auto">
      <div>
        <p>{formatDateTime(sale.createdAt, i18n.language)}</p>
        <p>
          {t("detail.seller", { name: actorName(sale.user) ?? t("noUser") })}
        </p>
      </div>
      <div className="flex flex-col gap-1">
        <Text as="h3" variant="heading5">
          {t("detail.lines")}
        </Text>
        {sale.lines?.map((line) => (
          <AmountRow
            key={line.id}
            label={`${line.quantity} × ${line.productName}`}
            amount={line.lineSubtotal}
          />
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <AmountRow label={t("detail.subtotal")} amount={sale.subtotal} />
        <AmountRow label={t("detail.tax")} amount={sale.taxTotal} />
        <AmountRow label={t("detail.total")} amount={sale.total} emphasized />
      </div>
      <div className="flex flex-col gap-1">
        <Text as="h3" variant="heading5">
          {t("detail.payments")}
        </Text>
        {sale.payments ? (
          sale.payments.map((payment) => (
            <div key={payment.id}>
              <AmountRow
                label={t(`detail.method.${payment.method}`)}
                amount={payment.amount}
              />
              {payment.tendered !== null && (
                <div className="pl-4 text-sm">
                  <AmountRow
                    label={t("detail.tendered")}
                    amount={payment.tendered}
                  />
                  <AmountRow
                    label={t("detail.change")}
                    amount={payment.tendered - payment.amount}
                  />
                </div>
              )}
            </div>
          ))
        ) : (
          <p>{t("detail.paymentsHidden")}</p>
        )}
      </div>
    </div>
  );
};

const SaleDetailModal = ({ saleId, onClose }: Props) => {
  const { t } = useTranslation(["sales", "common"]);
  const { useDetail } = useOrders({
    scope: "detail",
    params: { populate: "lines,payments,user" },
  });
  const { data: sale, isError } = useDetail(saleId ?? undefined);

  const renderContent = () => {
    if (isError) return <p>{t("detail.loadError")}</p>;
    if (!sale) return <p>{t("common:loading")}</p>;
    return <SaleDetail sale={sale} />;
  };

  return (
    <Modal
      open={saleId !== null}
      title={t("detail.title", { id: saleId })}
      onClose={onClose}
    >
      {renderContent()}
      <Button variant="outlined" onClick={onClose}>
        {t("detail.close")}
      </Button>
    </Modal>
  );
};

export default SaleDetailModal;
