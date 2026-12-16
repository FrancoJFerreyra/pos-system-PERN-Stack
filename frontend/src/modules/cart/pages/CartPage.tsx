import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Card from "@/shared/components/card/Card";
import Modal from "@/shared/components/dialog/Modal";
import Container from "@/shared/components/container/Container";
import PageTitle from "@/shared/components/page/PageTitle";
import Text from "@/shared/components/text/Text";
import {
  OPEN_SESSION_QUERY,
  useCashSessions,
} from "@/modules/cash-register/hooks/useCashSessions";
import { useProducts } from "@/modules/catalog/products/hooks/useProducts";
import type { ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import CartLine from "../components/CartLine";
import CashRegisterNotice from "../components/CashRegisterNotice";
import CheckoutForm from "../components/CheckoutForm";
import CartProductTile from "../components/CartProductTile";
import CartSummary from "../components/CartSummary";
import { useCartRefresh } from "../hooks/useCartRefresh";
import { useOrders } from "../hooks/useOrders";
import { useCartStore } from "../store/cart.store";
import type { PaymentRequest } from "../types/order";
import { calculateCartTotals } from "../utils/cart-totals";

const CartPage = () => {
  const { t } = useTranslation("cart");
  const { items, saleId, addItem, setQuantity, removeItem, clear } =
    useCartStore();
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  const { useInfiniteList, invalidateList: reloadProducts } = useProducts({
    scope: "active",
    params: { isActive: true },
  });
  const {
    items: products,
    hasNextPage,
    isFetching,
    fetchNextPage,
  } = useInfiniteList();

  // The cart outlives price changes, so it is checked against the API on entry.
  const refreshCart = useCartRefresh();
  useEffect(() => {
    void refreshCart();
  }, [refreshCart]);

  const { useList: useOpenSessions, invalidateList: reloadSession } =
    useCashSessions(OPEN_SESSION_QUERY);
  const openSessions = useOpenSessions();
  const hasOpenSession = Boolean(openSessions.data?.items.length);

  const { useCreate } = useOrders({
    onCreateSuccess: () => {
      setIsCheckingOut(false);
      clear();
      showSuccessToast(t("toast.success"));
    },
    onError: (error: ApiError) => {
      // An earlier attempt did get through, and the cart changed since.
      if (error.name === "DuplicateSaleError") {
        setIsCheckingOut(false);
        showErrorToast(t("toast.alreadyCharged"));
        return;
      }
      // Either the register was closed or prices moved: reload both.
      if (error.httpStatus === 409) setIsCheckingOut(false);
      reloadSession();
      reloadProducts();
      void refreshCart(() => setIsCheckingOut(false));
      showErrorToast(
        t(error.httpStatus === 409 ? "toast.registerClosed" : "toast.rejected"),
      );
    },
  });
  const { mutate: createOrder, isPending } = useCreate();

  // A charge already sent cannot be called off, so the dialog stays until it ends.
  const closeCheckout = () => {
    if (!isPending) setIsCheckingOut(false);
  };

  const totals = calculateCartTotals(items);

  const onConfirm = (payments: PaymentRequest[]) =>
    createOrder({
      clientId: saleId,
      lines: items.map(({ product, quantity }) => ({
        productId: product.id,
        quantity,
      })),
      payments,
    });

  return (
    <Container className="h-full min-h-0 gap-8">
      <PageTitle title={t("page.title")} />
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-6">
        <section className="col-span-8 min-h-0 overflow-y-auto">
          <ul className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {products?.map((product) => (
              <li key={product.id}>
                <CartProductTile product={product} onAdd={addItem} />
              </li>
            ))}
          </ul>
          <LoadMoreButton
            hasNextPage={hasNextPage}
            isFetching={isFetching}
            onClick={() => void fetchNextPage()}
          />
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
          {!openSessions.isPending && !hasOpenSession && (
            <CashRegisterNotice loadFailed={openSessions.isError} />
          )}
          <CartSummary
            totals={totals}
            disabled={items.length === 0 || !hasOpenSession}
            onConfirm={() => setIsCheckingOut(true)}
          />
        </Card>
      </div>
      <Modal
        open={isCheckingOut}
        title={t("checkout.title")}
        onClose={closeCheckout}
      >
        <CheckoutForm
          isPending={isPending}
          total={totals.total}
          onCancel={closeCheckout}
          onConfirm={onConfirm}
        />
      </Modal>
    </Container>
  );
};

export default CartPage;
