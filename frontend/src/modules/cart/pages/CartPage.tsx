import { useTranslation } from "react-i18next";
import Card from "@/shared/components/card/Card";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import { useProducts } from "@/modules/catalog/products/hooks/useProducts";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import CartLine from "../components/CartLine";
import CartProductTile from "../components/CartProductTile";
import CartSummary from "../components/CartSummary";
import { useOrders } from "../hooks/useOrders";
import { useCartStore } from "../store/cart.store";
import { calculateCartTotals } from "../utils/cart-totals";

const CartPage = () => {
  const { t } = useTranslation("cart");
  const { items, addItem, setQuantity, removeItem, clear } = useCartStore();

  const { useList } = useProducts({
    scope: "active",
    params: { isActive: true },
  });
  const { data: products = [] } = useList();

  const { useCreate } = useOrders({
    onCreateSuccess: () => {
      clear();
      showSuccessToast(t("toast.success"));
    },
    onError: (error: ApiError) => showErrorToast(error.message),
  });
  const { mutate: createOrder, isPending } = useCreate();

  const totals = calculateCartTotals(items);

  const onConfirm = () =>
    createOrder({
      lines: items.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      })),
    });

  return (
    <Container className="h-full min-h-0 gap-8">
      <PageTitle title={t("page.title")} />
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-6">
        <section className="col-span-8 min-h-0 overflow-y-auto">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {products.map((product) => (
              <li key={product.id}>
                <CartProductTile product={product} onAdd={addItem} />
              </li>
            ))}
          </ul>
        </section>
        <Card
          className="col-span-4 flex min-h-0 flex-col gap-6"
          color="contrast"
        >
          <Text as="h2" variant="heading4">
            {t("cart.title")}
          </Text>
          {items.length === 0 ? (
            <Text
              as="p"
              variant="heading5"
              className="flex flex-1 items-center justify-center text-center"
            >
              {t("cart.empty")}
            </Text>
          ) : (
            <ul className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto">
              {items.map((item) => (
                <CartLine
                  key={item.product.id}
                  item={item}
                  onQuantityChange={setQuantity}
                  onRemove={removeItem}
                />
              ))}
            </ul>
          )}
          <CartSummary
            totals={totals}
            disabled={items.length === 0 || isPending}
            onConfirm={onConfirm}
          />
        </Card>
      </div>
    </Container>
  );
};

export default CartPage;
