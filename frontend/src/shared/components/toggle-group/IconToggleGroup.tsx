import { ToggleGroup } from "@ark-ui/react/toggle-group";
import type { ReactNode } from "react";
import { iconToggleGroup } from "./IconToggleGroup.variants";

type Props<T extends string> = {
  /** Names the group for screen readers. */
  label: string;
  options: { value: T; label: string; icon: ReactNode }[];
  value: T;
  onChange: (value: T) => void;
};

const styles = iconToggleGroup();

/** Buttons with an icon, of which exactly one is always chosen. */
const IconToggleGroup = <T extends string>({
  label,
  options,
  value,
  onChange,
}: Props<T>) => (
  <ToggleGroup.Root
    aria-label={label}
    className={styles.root()}
    deselectable={false}
    value={[value]}
    onValueChange={(details) => {
      const next = options.find((option) => option.value === details.value[0]);
      if (next) onChange(next.value);
    }}
  >
    {options.map((option) => (
      <ToggleGroup.Item
        key={option.value}
        value={option.value}
        aria-label={option.label}
        title={option.label}
        className={styles.item()}
      >
        {option.icon}
      </ToggleGroup.Item>
    ))}
  </ToggleGroup.Root>
);

export default IconToggleGroup;
