import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import type { CartTotals } from "../utils/cart-totals";
import AmountRow from "@/shared/components/amount/AmountRow";

type Props = {
  totals: CartTotals;
  disabled: boolean;
  onConfirm: () => void;
};

const CartSummary = ({ totals, disabled, onConfirm }: Props) => {
  const { t } = useTranslation("cart");

  return (
    <div className="flex flex-col gap-2 border-t border-dashed border-ui-surface-foreground/40 pt-4">
      <AmountRow label={t("summary.subtotal")} amount={totals.subtotal} />
      <AmountRow label={t("summary.tax")} amount={totals.taxTotal} />
      <AmountRow label={t("summary.total")} amount={totals.total} emphasized />
      <Button fullWidth disabled={disabled} onClick={onConfirm}>
        {t("summary.confirm")}
      </Button>
    </div>
  );
};

export default CartSummary;
