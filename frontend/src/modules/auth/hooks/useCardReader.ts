import { useEffect, useEffectEvent, useState } from "react";

/** A reader types a whole card in a burst; a person leaves longer gaps. */
const MAX_KEY_GAP_MS = 150;
const CARD_NUMBER = /^\d{8,64}$/;

const isEditable = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable ||
    ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));

type Options = {
  /** Called with the digits of a complete, well-formed card number. */
  onRead: (cardRef: string) => void;
  /** Called when a burst ended with Enter but is not a card number. */
  onInvalid: () => void;
  enabled: boolean;
  /**
   * For when the user asked for a card: digits are taken even from a focused
   * field, so the number is never written into it.
   */
  captureInFields?: boolean;
};

/**
 * Captures what a keyboard-type card reader sends: digits followed by Enter.
 * Unless `captureInFields` is set, keys typed while a form field has the focus
 * are left to that field.
 */
export const useCardReader = ({
  onRead,
  onInvalid,
  enabled,
  captureInFields = false,
}: Options) => {
  const [isReading, setIsReading] = useState(false);
  const handleRead = useEffectEvent(onRead);
  const handleInvalid = useEffectEvent(onInvalid);

  useEffect(() => {
    if (!enabled) return;

    let buffer = "";
    let idleTimer: ReturnType<typeof setTimeout> | undefined;

    const reset = () => {
      clearTimeout(idleTimer);
      buffer = "";
      setIsReading(false);
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (!captureInFields && isEditable(event.target)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;

      if (event.key === "Enter") {
        const card = buffer;
        reset();
        if (!card) return;
        // A focused button must not be clicked by the reader's Enter.
        event.preventDefault();
        if (CARD_NUMBER.test(card)) handleRead(card);
        else handleInvalid();
        return;
      }

      if (/^\d$/.test(event.key)) {
        if (captureInFields) event.preventDefault();
        buffer += event.key;
        setIsReading(true);
        // A burst that stalls (stray key, reader without Enter) is abandoned.
        clearTimeout(idleTimer);
        idleTimer = setTimeout(reset, MAX_KEY_GAP_MS);
      } else if (event.key.length === 1) {
        // Any other character means this is not a card burst.
        reset();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      reset();
    };
  }, [enabled, captureInFields]);

  return { isReading };
};
