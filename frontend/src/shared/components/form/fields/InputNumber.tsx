import { useState } from "react";
import { LocaleProvider, NumberInput } from "@ark-ui/react";
import { useTranslation } from "react-i18next";
import { type InputProps } from "./Input";
import * as styles from "./Input.variants";

interface Props extends InputProps {
  formatOptions: Intl.NumberFormatOptions;
}

const toNumber = (value: unknown) =>
  value == null || value === "" ? null : Number(value);

const InputNumber = ({
  className,
  formatOptions,
  variant,
  value,
  onChange,
  ...inputProps
}: Props) => {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const number = toNumber(value);

  const toText = () =>
    number === null
      ? ""
      : new Intl.NumberFormat(locale, formatOptions).format(number);

  // Ark UI reads its value as text written in the active locale, so the typed
  // text is kept and a number is only formatted when it comes from outside.
  const [field, setField] = useState(() => ({
    locale,
    number,
    text: toText(),
  }));

  if (field.locale !== locale || !Object.is(field.number, number)) {
    setField({ locale, number, text: toText() });
  }

  return (
    <LocaleProvider locale={locale}>
      <NumberInput.Root
        className="w-full"
        formatOptions={formatOptions}
        value={field.text}
        onValueChange={({ value: text, valueAsNumber }) => {
          const next = Number.isNaN(valueAsNumber) ? null : valueAsNumber;
          setField({ locale, number: next, text });
          onChange?.({
            target: { name: inputProps.name, value: next ?? "" },
          } as React.ChangeEvent<HTMLInputElement>);
        }}
      >
        <NumberInput.Control className="flex items-center w-full">
          <NumberInput.Input
            className={styles.input({ variant, className })}
            {...inputProps}
          />
        </NumberInput.Control>
      </NumberInput.Root>
    </LocaleProvider>
  );
};

export default InputNumber;
