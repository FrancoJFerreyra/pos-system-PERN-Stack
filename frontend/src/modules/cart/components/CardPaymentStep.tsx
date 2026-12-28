import { useEffect, useRef, useState, type FormEvent } from "react";
import { useTranslation } from "react-i18next";
import {
  Elements,
  PaymentElement,
  useElements,
  useStripe,
} from "@stripe/react-stripe-js";
import { Button } from "@/shared/components/button/Button";
import Text from "@/shared/components/text/Text";
import AmountRow from "@/shared/components/amount/AmountRow";
import { useCardIntent } from "../hooks/useCardIntent";
import { stripePromise } from "../lib/stripe";

type Props = {
  amount: number;
  /** Called once Stripe has taken the payment. */
  onPaid: (paymentIntentId: string) => void;
  onBack: () => void;
};

type FormProps = Props & { disabled?: boolean };

const CardForm = ({ amount, onPaid, onBack }: FormProps) => {
  const { t } = useTranslation("cart");
  const stripe = useStripe();
  const elements = useElements();
  const [error, setError] = useState<string | null>(null);
  const [isPaying, setIsPaying] = useState(false);

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault();
    if (!stripe || !elements) return;
    setIsPaying(true);
    setError(null);
    const result = await stripe.confirmPayment({
      elements,
      redirect: "if_required",
    });
    if (result.error) {
      setError(result.error.message ?? t("card.failed"));
      setIsPaying(false);
      return;
    }
    if (result.paymentIntent.status === "succeeded") {
      onPaid(result.paymentIntent.id);
      return;
    }
    setError(t("card.failed"));
    setIsPaying(false);
  };

  return (
    <form className="flex flex-col gap-4" onSubmit={onSubmit}>
      <AmountRow label={t("card.amount")} amount={amount} emphasized />
      <PaymentElement />
      {error && (
        <div role="alert" className="text-error">
          <Text as="p" variant="body">
            {error}
          </Text>
        </div>
      )}
      <div className="flex justify-end gap-3">
        <Button
          type="button"
          variant="outlined"
          disabled={isPaying}
          onClick={onBack}
        >
          {t("card.back")}
        </Button>
        <Button type="submit" disabled={!stripe || isPaying}>
          {t("card.pay")}
        </Button>
      </div>
    </form>
  );
};

/** Takes `amount` cents by card with Stripe's Payment Element (test mode). */
const CardPaymentStep = (props: Props) => {
  const { t } = useTranslation("cart");
  const { mutate, data, isError } = useCardIntent();
  const requested = useRef(false);

  // One intent per step: a remount must not open a second charge.
  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    mutate(props.amount);
  }, [mutate, props.amount]);

  if (!stripePromise || isError) {
    return (
      <div className="flex flex-col gap-4">
        <div role="alert" className="text-error">
          <Text as="p" variant="body">
            {t(stripePromise ? "card.unavailable" : "card.notConfigured")}
          </Text>
        </div>
        <div className="flex justify-end">
          <Button type="button" variant="outlined" onClick={props.onBack}>
            {t("card.back")}
          </Button>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <Text as="p" variant="body">
        {t("card.preparing")}
      </Text>
    );
  }

  return (
    <Elements
      stripe={stripePromise}
      options={{ clientSecret: data.clientSecret }}
    >
      <CardForm {...props} />
    </Elements>
  );
};

export default CardPaymentStep;
