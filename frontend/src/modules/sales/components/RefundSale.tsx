import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import { useCreateRefund, useRefundable } from "../hooks/useRefunds";
import RefundForm from "./RefundForm";

type Props = {
  saleId: number;
  onDone: () => void;
};

const RefundSale = ({ saleId, onDone }: Props) => {
  const { t } = useTranslation(["sales", "common"]);
  const { data: refundable, isError } = useRefundable(saleId);
  const { mutate: refund, isPending } = useCreateRefund(saleId, {
    onRefunded: () => {
      showSuccessToast(t("refund.toast.done"));
      onDone();
    },
    onError: (error) =>
      showErrorToast(
        t(
          error.httpStatus === 409
            ? "refund.toast.noSession"
            : "refund.toast.error",
        ),
      ),
  });

  return (
    <div className="flex flex-col gap-4">
      {isError && <p>{t("refund.loadError")}</p>}
      {!isError && !refundable && <p>{t("common:loading")}</p>}
      {refundable && (
        <RefundForm
          refundable={refundable}
          isPending={isPending}
          onConfirm={refund}
        />
      )}
      <Button type="button" variant="outlined" onClick={onDone}>
        {t("refund.cancel")}
      </Button>
    </div>
  );
};

export default RefundSale;
