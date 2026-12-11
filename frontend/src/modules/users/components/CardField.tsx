import { CreditCard } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCardReader } from "@/modules/auth/hooks/useCardReader";
import { Button } from "@/shared/components/button/Button";
import Text from "@/shared/components/text/Text";

type Props = {
  hasCard: boolean;
  /** A new number, `null` to remove the card, `undefined` to keep it. */
  value: string | null | undefined;
  onChange: (value: string | null | undefined) => void;
};

const getStatusKey = (hasCard: boolean, value: Props["value"]) => {
  if (value) return "card.read";
  if (value === null) return "card.removing";
  return hasCard ? "card.assigned" : "card.none";
};

/** Assigns a card by passing it through the reader; the number stays hidden. */
const CardField = ({ hasCard, value, onChange }: Props) => {
  const { t } = useTranslation("users");
  const [isListening, setIsListening] = useState(false);
  const [isInvalid, setIsInvalid] = useState(false);

  useCardReader({
    enabled: isListening,
    captureInFields: true,
    onRead: (cardRef) => {
      setIsInvalid(false);
      setIsListening(false);
      onChange(cardRef);
    },
    onInvalid: () => setIsInvalid(true),
  });

  const toggleListening = () => {
    setIsInvalid(false);
    setIsListening((listening) => !listening);
  };

  // Removing a card that was never saved just forgets the one that was read.
  const remove = () => onChange(hasCard ? null : undefined);
  const canRemove = Boolean(value) || (hasCard && value !== null);

  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="pb-1">{t("form.fields.card.label")}</legend>
      <div role="status">
        <Text as="p" variant="body">
          {isListening ? t("card.waiting") : t(getStatusKey(hasCard, value))}
        </Text>
        {isInvalid && <p className="text-xs text-error">{t("card.invalid")}</p>}
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outlined"
          size="sm"
          startIcon={<CreditCard className="size-4" />}
          onClick={toggleListening}
        >
          {isListening ? t("card.cancel") : t("card.button")}
        </Button>
        {canRemove && (
          <Button
            type="button"
            variant="outlined"
            color="error"
            size="sm"
            onClick={remove}
          >
            {t("card.remove")}
          </Button>
        )}
      </div>
    </fieldset>
  );
};

export default CardField;
