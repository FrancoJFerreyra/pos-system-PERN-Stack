import { Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@/shared/components/button/Button";
import Card from "@/shared/components/card/Card";
import Text from "@/shared/components/text/Text";
import type { Product } from "@/modules/catalog/products/types/product";
import { formatToCurrency } from "@/shared/utils/currency.utils";

type Props = {
  product: Product;
  onAdd: (product: Product) => void;
};

const CartProductTile = ({ product, onAdd }: Props) => {
  const { t } = useTranslation("cart");

  return (
    <Card className="flex flex-col justify-between gap-4" color="default">
      <div className="flex flex-col gap-1">
        <Text as="h3" variant="heading5">
          {product.name}
        </Text>
        <Text as="span" variant="muted">
          {product.sku}
        </Text>
        <Text as="span" variant="price">
          {formatToCurrency(product.price)}
        </Text>
      </div>
      <Button
        size="sm"
        startIcon={<Plus className="size-4" />}
        onClick={() => onAdd(product)}
      >
        {t("products.add")}
      </Button>
    </Card>
  );
};

export default CartProductTile;
