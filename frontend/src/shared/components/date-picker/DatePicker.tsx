import { DatePicker as ArkDatePicker, Portal } from "@ark-ui/react";
import { parseDate } from "@ark-ui/react/date-picker";
import { Calendar, ChevronLeft, ChevronRight, X } from "lucide-react";
import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import * as inputStyles from "../form/fields/Input.variants";
import CalendarViews from "./CalendarViews";
import { datePicker } from "./DatePicker.variants";

type Props = {
  label: string;
  /** A `YYYY-MM-DD` day, or `""` for none. */
  value: string;
  onChange: (value: string) => void;
};

/** No value for a day that does not exist, such as one edited into a URL. */
const toDateValues = (day: string) => {
  if (!day) return [];
  try {
    return [parseDate(day)];
  } catch {
    return [];
  }
};

/** A date field with its calendar in a popover, in the app's language. */
const DatePicker = ({ label, value, onChange }: Props) => {
  const { t, i18n } = useTranslation("common");
  const styles = datePicker();
  // The value may live in the URL, which updates late: what was picked is kept
  // here until it catches up, and replaced when it changes from outside.
  const [day, setDay] = useState(value);
  const [outsideValue, setOutsideValue] = useState(value);
  if (value !== outsideValue) {
    setOutsideValue(value);
    setDay(value);
  }
  const dateValues = useMemo(() => toDateValues(day), [day]);

  return (
    <ArkDatePicker.Root
      className={styles.root()}
      locale={i18n.language}
      value={dateValues}
      onValueChange={({ value: [date] }) => {
        const next = date?.toString() ?? "";
        setDay(next);
        onChange(next);
      }}
      translations={{
        content: t("datePicker.calendar"),
        clearTrigger: t("datePicker.clear"),
        trigger: (open) => t(open ? "datePicker.close" : "datePicker.open"),
        prevTrigger: () => t("datePicker.previous"),
        nextTrigger: () => t("datePicker.next"),
        viewTrigger: () => t("datePicker.changeView"),
        dayCell: ({ valueText }) => valueText,
      }}
    >
      <ArkDatePicker.Label>{label}</ArkDatePicker.Label>
      <ArkDatePicker.Control className={styles.control()}>
        <ArkDatePicker.Input
          placeholder={t("datePicker.format")}
          className={inputStyles.input({ className: "pr-16" })}
        />
        <div className={styles.actions()}>
          {day && (
            <ArkDatePicker.ClearTrigger
              className={styles.iconButton()}
              type="button"
            >
              <X className="size-4" />
            </ArkDatePicker.ClearTrigger>
          )}
          <ArkDatePicker.Trigger className={styles.iconButton()} type="button">
            <Calendar className="size-4" />
          </ArkDatePicker.Trigger>
        </div>
      </ArkDatePicker.Control>
      <Portal>
        <ArkDatePicker.Positioner className={styles.positioner()}>
          <ArkDatePicker.Content className={styles.content()}>
            <CalendarViews
              previousIcon={<ChevronLeft className="size-4" />}
              nextIcon={<ChevronRight className="size-4" />}
            />
          </ArkDatePicker.Content>
        </ArkDatePicker.Positioner>
      </Portal>
    </ArkDatePicker.Root>
  );
};

export default DatePicker;
