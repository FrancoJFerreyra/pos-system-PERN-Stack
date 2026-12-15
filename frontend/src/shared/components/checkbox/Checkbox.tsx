import { Checkbox as ArkCheckbox } from "@ark-ui/react";
import { Check } from "lucide-react";
import { checkbox } from "./Checkbox.variants";

type Props = {
  checked: boolean;
  disabled?: boolean;
  /** Visible text. Without it, `ariaLabel` names the checkbox. */
  label?: string;
  ariaLabel?: string;
  onChange: (checked: boolean) => void;
};

const Checkbox = ({ checked, disabled, label, ariaLabel, onChange }: Props) => {
  const styles = checkbox();

  return (
    <ArkCheckbox.Root
      className={styles.root()}
      checked={checked}
      disabled={disabled}
      onCheckedChange={({ checked: next }) => onChange(next === true)}
    >
      <ArkCheckbox.Control className={styles.control()}>
        <ArkCheckbox.Indicator className={styles.indicator()}>
          <Check className="size-full" strokeWidth={3} />
        </ArkCheckbox.Indicator>
      </ArkCheckbox.Control>
      {label && <ArkCheckbox.Label>{label}</ArkCheckbox.Label>}
      <ArkCheckbox.HiddenInput aria-label={ariaLabel} />
    </ArkCheckbox.Root>
  );
};

export default Checkbox;
