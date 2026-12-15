import {
  Portal,
  Select as ArkSelect,
  createListCollection,
} from "@ark-ui/react";
import { Check, ChevronsUpDown } from "lucide-react";
import { useMemo } from "react";
import * as inputStyles from "../form/fields/Input.variants";
import { select } from "./Select.variants";

export type SelectOption = {
  label: string;
  value: string;
};

type Props = {
  /** Id of the trigger, for a label that lives outside. */
  id?: string;
  /** Visible label. Leave it out inside a `FormField`, and give `ariaLabel`. */
  label?: string;
  /** Names the trigger when no visible `label` does. */
  ariaLabel?: string;
  options: SelectOption[];
  /** The value of one of the options. */
  value: string;
  onChange: (value: string) => void;
};

/** A short, fixed list of options, opened in a popover with a listbox. */
const Select = ({ id, label, ariaLabel, options, value, onChange }: Props) => {
  const styles = select();
  const collection = useMemo(
    () => createListCollection({ items: options }),
    [options],
  );

  return (
    <ArkSelect.Root
      className={styles.root()}
      collection={collection}
      ids={id ? { trigger: id } : undefined}
      value={[value]}
      onValueChange={({ value: [next] }) => next && onChange(next)}
    >
      {label && <ArkSelect.Label>{label}</ArkSelect.Label>}
      <ArkSelect.Control>
        <ArkSelect.Trigger
          aria-label={ariaLabel}
          className={inputStyles.input({ className: styles.trigger() })}
        >
          <ArkSelect.ValueText />
          <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
        </ArkSelect.Trigger>
      </ArkSelect.Control>
      <Portal>
        <ArkSelect.Positioner className={styles.positioner()}>
          <ArkSelect.Content className={styles.content()}>
            {collection.items.map((item) => (
              <ArkSelect.Item
                key={item.value}
                item={item}
                className={styles.item()}
              >
                <ArkSelect.ItemText>{item.label}</ArkSelect.ItemText>
                <ArkSelect.ItemIndicator>
                  <Check className="size-4" />
                </ArkSelect.ItemIndicator>
              </ArkSelect.Item>
            ))}
          </ArkSelect.Content>
        </ArkSelect.Positioner>
      </Portal>
    </ArkSelect.Root>
  );
};

export default Select;
