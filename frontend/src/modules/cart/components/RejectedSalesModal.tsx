import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Modal from "@/shared/components/dialog/Modal";
import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import { formatDateTime } from "@/shared/utils/date.utils";
import type { QueuedSale } from "../offline/sale-queue.types";

type Props = {
  open: boolean;
  sales: QueuedSale[];
  onRetry: (clientId: string) => void;
  onDiscard: (clientId: string) => void;
  onClose: () => void;
};

/** The sales the server refused, each to be sent again or given up. */
const RejectedSalesModal = ({
  open,
  sales,
  onRetry,
  onDiscard,
  onClose,
}: Props) => {
  const { t, i18n } = useTranslation("cart");
  // Giving a sale up loses money already taken, so it asks twice.
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  return (
    <Modal open={open} title={t("rejectedSales.title")} onClose={onClose}>
      {sales.length === 0 && <p>{t("rejectedSales.empty")}</p>}
      <ul className="flex flex-col gap-4 max-h-[calc(100vh-18rem)] overflow-y-auto">
        {sales.map((sale) => (
          <li key={sale.clientId} className="flex flex-col gap-2">
            <div className="flex justify-between gap-4">
              <span>{formatDateTime(sale.chargedAt, i18n.language)}</span>
              <Text as="span" variant="heading5">
                {formatToCurrency(
                  sale.payments.reduce((sum, { amount }) => sum + amount, 0),
                )}
              </Text>
            </div>
            <Text as="p" variant="muted">
              {t("rejectedSales.reason", { reason: sale.rejection })}
            </Text>
            <div className="flex gap-2">
              <Button size="sm" onClick={() => onRetry(sale.clientId)}>
                {t("rejectedSales.retry")}
              </Button>
              {confirmingId === sale.clientId ? (
                <Button
                  size="sm"
                  variant="outlined"
                  onClick={() => onDiscard(sale.clientId)}
                >
                  {t("rejectedSales.confirmDiscard")}
                </Button>
              ) : (
                <Button
                  size="sm"
                  variant="outlined"
                  onClick={() => setConfirmingId(sale.clientId)}
                >
                  {t("rejectedSales.discard")}
                </Button>
              )}
            </div>
          </li>
        ))}
      </ul>
      <Button variant="outlined" onClick={onClose}>
        {t("rejectedSales.close")}
      </Button>
    </Modal>
  );
};

export default RejectedSalesModal;
