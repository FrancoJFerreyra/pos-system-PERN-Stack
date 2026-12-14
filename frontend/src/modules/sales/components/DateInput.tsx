import { useEffect, useRef, type InputHTMLAttributes } from "react";
import { input } from "@/shared/components/form/fields/Input.variants";

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type" | "value" | "defaultValue" | "onChange"
> & {
  value: string;
  onChange: (value: string) => void;
};

/**
 * A date input that owns what is being typed. The value lives in the URL, which
 * updates late: controlling the input with it would reset the field on every
 * keystroke. It is only written back when it changes from outside.
 */
const DateInput = ({ value, onChange, ...props }: Props) => {
  const ref = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const element = ref.current;
    if (element && element !== document.activeElement) element.value = value;
  }, [value]);

  return (
    <input
      {...props}
      ref={ref}
      type="date"
      className={input()}
      defaultValue={value}
      onChange={(event) => onChange(event.target.value)}
    />
  );
};

export default DateInput;
