import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCan } from "@/modules/auth/hooks/useCan";
import { useOrders } from "@/modules/cart/hooks/useOrders";
import AmountRow from "@/shared/components/amount/AmountRow";
import { Button } from "@/shared/components/button/Button";
import Modal from "@/shared/components/dialog/Modal";
import Text from "@/shared/components/text/Text";
import { formatDateTime } from "@/shared/utils/date.utils";
import { actorName } from "@/shared/utils/actor.utils";
import RefundHistory from "./RefundHistory";
import RefundSale from "./RefundSale";

type Props = {
  /** `null` keeps the modal closed. */
  saleId: number | null;
  onClose: () => void;
};

const SaleDetailModal = ({ saleId, onClose }: Props) => {
  const { t, i18n } = useTranslation(["sales", "common"]);
  const { useDetail } = useOrders({
    scope: "detail",
    params: { populate: "lines,payments,refunds,user" },
  });
  const { data: sale, isError } = useDetail(saleId ?? undefined);

  const canRefund = useCan("refunds:manage");
  // The sale being refunded, so another one opens on its detail.
  const [refundingId, setRefundingId] = useState<number | null>(null);
  const isRefunding = saleId !== null && refundingId === saleId;
  const close = () => {
    setRefundingId(null);
    onClose();
  };

  const renderContent = () => {
    if (isRefunding) {
      return (
        <div className="max-h-[calc(100vh-18rem)] overflow-y-auto">
          <RefundSale saleId={saleId} onDone={() => setRefundingId(null)} />
        </div>
      );
    }
    if (isError) return <p>{t("detail.loadError")}</p>;
    if (!sale) return <p>{t("common:loading")}</p>;
    return (
      <div className="flex flex-col gap-4 max-h-[calc(100vh-18rem)] overflow-y-auto">
        <div>
          <p>{formatDateTime(sale.createdAt, i18n.language)}</p>
          {sale.syncedLateAt && (
            <Text as="p" variant="muted">
              {t("detail.syncedLate", {
                date: formatDateTime(sale.syncedLateAt, i18n.language),
              })}
            </Text>
          )}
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
          {sale.refundedTotal > 0 && (
            <>
              <AmountRow
                label={t("detail.refunded")}
                amount={sale.refundedTotal}
              />
              <AmountRow
                label={t("detail.kept")}
                amount={sale.netTotal}
                emphasized
              />
            </>
          )}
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
        {sale.refunds && sale.refunds.length > 0 && (
          <RefundHistory refunds={sale.refunds} />
        )}
      </div>
    );
  };

  return (
    <Modal
      open={saleId !== null}
      title={t("detail.title", { id: saleId })}
      onClose={close}
    >
      {renderContent()}
      {!isRefunding && canRefund && sale && sale.refundedTotal < sale.total && (
        <Button onClick={() => setRefundingId(saleId)}>
          {t("refund.start")}
        </Button>
      )}
      {!isRefunding && (
        <Button variant="outlined" onClick={close}>
          {t("detail.close")}
        </Button>
      )}
    </Modal>
  );
};

export default SaleDetailModal;
