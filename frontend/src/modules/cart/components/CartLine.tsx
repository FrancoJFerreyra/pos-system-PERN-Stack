import { Minus, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Text from "@/shared/components/text/Text";
import { formatToCurrency } from "@/shared/utils/currency.utils";
import type { CartItem } from "../types/cart";
import { calculateLineTotals } from "../utils/cart-totals";

type Props = {
  item: CartItem;
  onQuantityChange: (productId: number, quantity: number) => void;
  onRemove: (productId: number) => void;
};

const CartLine = ({ item, onQuantityChange, onRemove }: Props) => {
  const { t } = useTranslation("cart");
  const { product, quantity } = item;
  const { lineSubtotal } = calculateLineTotals(item);

  return (
    <li className="flex items-center justify-between gap-4">
      <div className="flex min-w-0 flex-col">
        <Text as="span" variant="heading6">
          {product.name}
        </Text>
        <Text as="span" variant="muted">
          {formatToCurrency(product.price)} · {product.taxRate}%
        </Text>
      </div>
      <div className="flex items-center gap-2">
        <Button
          aria-label={t("line.decrease")}
          variant="outlined"
          size="icon"
          onClick={() => onQuantityChange(product.id, quantity - 1)}
        >
          <Minus className="size-4" />
        </Button>
        <Text as="span" variant="price">
          {quantity}
        </Text>
        <Button
          aria-label={t("line.increase")}
          variant="outlined"
          size="icon"
          onClick={() => onQuantityChange(product.id, quantity + 1)}
        >
          <Plus className="size-4" />
        </Button>
        <Text as="span" variant="price" className="w-20 text-right">
          {formatToCurrency(lineSubtotal)}
        </Text>
        <Button
          aria-label={t("line.remove")}
          color="error"
          variant="outlined"
          size="icon"
          onClick={() => onRemove(product.id)}
        >
          <Trash2 className="size-4" />
        </Button>
      </div>
    </li>
  );
};

export default CartLine;
