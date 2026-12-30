import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
import { useAuthStore } from "@/modules/auth/store/auth.store";
import { useProducts } from "@/modules/catalog/products/hooks/useProducts";
import { ErrorStatusCode, type ApiError } from "@/shared/types/api";
import { showErrorToast, showSuccessToast } from "@/shared/utils/toast.utils";
import LoadMoreButton from "@/shared/components/button/LoadMoreButton";
import CartLine from "../components/CartLine";
import CashRegisterNotice from "../components/CashRegisterNotice";
import CardPaymentStep from "../components/CardPaymentStep";
import CheckoutForm from "../components/CheckoutForm";
import CartProductTile from "../components/CartProductTile";
import CartSummary from "../components/CartSummary";
import { enqueueSale } from "../offline/sale-queue";
import type { QueuedSale } from "../offline/sale-queue.types";
import { SALE_QUEUE_KEY } from "../hooks/useSaleSync";
import { useCartRefresh } from "../hooks/useCartRefresh";
import { useOrders } from "../hooks/useOrders";
import { useCartStore } from "../store/cart.store";
import type { PaymentPlan, PaymentRequest } from "../types/order";
import { calculateCartTotals } from "../utils/cart-totals";

/**
 * The answers that refuse the sale itself. Only then does the server return the
 * money of a card; after any other failure the card is still charged.
 */
const REFUSED_STATUSES: number[] = [
  ErrorStatusCode.BAD_REQUEST,
  ErrorStatusCode.NOT_FOUND,
  ErrorStatusCode.CONFLICT,
];

const CartPage = () => {
  const { t } = useTranslation("cart");
  const { items, saleId, addItem, setQuantity, removeItem, clear } =
    useCartStore();
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  // The split waiting for its card to be charged, once the cashier confirmed it.
  const [planToCharge, setPlanToCharge] = useState<PaymentPlan[] | null>(null);
  const queryClient = useQueryClient();
  const userId = useAuthStore((state) => state.user?.id);
  // What the last charge sent, kept to queue it if the server cannot be reached.
  const chargeAttempt = useRef<QueuedSale | null>(null);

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

  const finishCharge = (message: string) => {
    setIsCheckingOut(false);
    setPlanToCharge(null);
    clear();
    showSuccessToast(message);
  };

  const queueSale = async (sale: QueuedSale) => {
    try {
      await enqueueSale(sale);
    } catch {
      // Not even saved here: the cart stays so the charge can be tried again.
      showErrorToast(t("toast.rejected"));
      return;
    }
    void queryClient.invalidateQueries({ queryKey: SALE_QUEUE_KEY });
    finishCharge(t("toast.savedOffline"));
  };

  const { useCreate } = useOrders({
    onCreateSuccess: () => finishCharge(t("toast.success")),
    onError: (error: ApiError) => {
      // No answer at all: the sale may or may not have arrived. The queue sends
      // it later under the same clientId, which the server stores once. With a
      // card already charged, a failure that is not a refusal is queued too.
      const attempt = chargeAttempt.current;
      const paidByCard = attempt?.payments.some(
        ({ method }) => method === "CARD",
      );
      const mustQueue =
        error.httpStatus === undefined ||
        (paidByCard && !REFUSED_STATUSES.includes(error.httpStatus));
      if (attempt && mustQueue) {
        void queueSale(attempt);
        return;
      }
      if (paidByCard) {
        setPlanToCharge(null);
        showErrorToast(t("toast.cardReturned"));
      }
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
    if (isPending) return;
    setIsCheckingOut(false);
    setPlanToCharge(null);
  };

  const totals = calculateCartTotals(items);

  // A card is charged first; the sale is only sent once Stripe has the money.
  const onConfirmPlan = (plan: PaymentPlan[]) => {
    if (plan.some(({ method }) => method === "CARD")) {
      setPlanToCharge(plan);
      return;
    }
    onConfirm(plan as PaymentRequest[]);
  };

  const onCardPaid = (paymentIntentId: string) => {
    if (!planToCharge) return;
    onConfirm(
      planToCharge.map((payment) =>
        payment.method === "CARD" ? { ...payment, paymentIntentId } : payment,
      ),
    );
  };

  const cardPlan = planToCharge?.find(({ method }) => method === "CARD");

  const onConfirm = (payments: PaymentRequest[]) => {
    const lines = items.map(({ product, quantity }) => ({
      productId: product.id,
      quantity,
    }));
    // Kept only if the sale is queued: the price the customer was shown.
    const pricedLines = items.map(({ product, quantity }) => ({
      productId: product.id,
      quantity,
      unitPrice: product.price,
    }));
    const [openSession] = openSessions.data?.items ?? [];
    chargeAttempt.current =
      saleId && userId !== undefined && openSession
        ? {
            clientId: saleId,
            userId,
            cashSessionId: openSession.id,
            chargedAt: new Date().toISOString(),
            lines: pricedLines,
            payments,
          }
        : null;
    createOrder({ clientId: saleId, lines, payments });
  };

  return (
    <Container className="h-full min-h-0 gap-8">
      <PageTitle title={t("page.title")} />
      <div className="grid min-h-0 flex-1 grid-cols-12 gap-6">
        <section className="col-span-8 flex min-h-0 flex-col gap-6 overflow-y-auto">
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
        {cardPlan ? (
          <CardPaymentStep
            amount={cardPlan.amount}
            onPaid={onCardPaid}
            onBack={() => setPlanToCharge(null)}
          />
        ) : (
          <CheckoutForm
            isPending={isPending}
            total={totals.total}
            onCancel={closeCheckout}
            onConfirm={onConfirmPlan}
          />
        )}
      </Modal>
    </Container>
  );
};

export default CartPage;
