import { Minus, Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Card from "@/shared/components/card/Card";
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
    <li>
      <Card
        className="flex items-center justify-between gap-4"
        padding="sm"
        height="auto"
        shadows={false}
      >
        <div className="flex min-w-0 flex-col gap-2">
          <Text as="span" variant="heading6">
            {product.name}
          </Text>
          <div className="flex items-center gap-2">
            <Button
              aria-label={t("line.decrease")}
              variant="solid"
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
              variant="solid"
              size="icon"
              onClick={() => onQuantityChange(product.id, quantity + 1)}
            >
              <Plus className="size-4" />
            </Button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Text as="span" variant="price" className="text-right">
            {formatToCurrency(lineSubtotal)}
          </Text>
          <Button
            aria-label={t("line.remove")}
            color="error"
            variant="solid"
            size="icon"
            onClick={() => onRemove(product.id)}
          >
            <Trash2 className="size-4" />
          </Button>
        </div>
      </Card>
    </li>
  );
};

export default CartLine;
