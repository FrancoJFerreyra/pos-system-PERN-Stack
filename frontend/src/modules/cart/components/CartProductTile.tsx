import Card from "@/shared/components/card/Card";
import Text from "@/shared/components/text/Text";
import type { Product } from "@/modules/catalog/products/types/product";
import { formatToCurrency } from "@/shared/utils/currency.utils";

type Props = {
  product: Product;
  onAdd: (product: Product) => void;
};

const CartProductTile = ({ product, onAdd }: Props) => {
  return (
    <Card
      className="flex cursor-pointer flex-col justify-between gap-4"
      color="default"
      onClick={() => onAdd(product)}
    >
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
    </Card>
  );
};

export default CartProductTile;
