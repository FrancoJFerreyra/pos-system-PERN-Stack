import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import type { CartTotals } from "../utils/cart-totals";

type Props = {
  totals: CartTotals;
  disabled: boolean;
  onConfirm: () => void;
};

const CartSummary = ({ totals, disabled, onConfirm }: Props) => {
  const { t } = useTranslation("cart");

  return (
    <div className="flex flex-col gap-2 border-t border-dashed border-ui-surface-foreground/40 pt-4">
      <div className="flex justify-between">
        <Text as="span" variant="body">
          {t("summary.subtotal")}
        </Text>
        <Text as="span" variant="body">
          {formatToCurrency(totals.subtotal)}
        </Text>
      </div>
      <div className="flex justify-between">
        <Text as="span" variant="body">
          {t("summary.tax")}
        </Text>
        <Text as="span" variant="body">
          {formatToCurrency(totals.taxTotal)}
        </Text>
      </div>
      <div className="flex justify-between">
        <Text as="span" variant="heading5">
          {t("summary.total")}
        </Text>
        <Text as="span" variant="heading5">
          {formatToCurrency(totals.total)}
        </Text>
      </div>
      <Button fullWidth disabled={disabled} onClick={onConfirm}>
        {t("summary.confirm")}
      </Button>
    </div>
  );
};

export default CartSummary;
