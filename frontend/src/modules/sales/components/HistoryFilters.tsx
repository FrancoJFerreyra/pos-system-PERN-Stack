import { useId } from "react";
import { useTranslation } from "react-i18next";
import { input } from "@/shared/components/form/fields/Input.variants";
import Text from "@/shared/components/text/Text";
import type { HistoryFilterKey } from "../hooks/useHistoryFilters";

type Props = {
  values: Record<HistoryFilterKey, string>;
  statusOptions: { value: string; label: string }[];
  isRangeReversed: boolean;
  onChange: (key: HistoryFilterKey, value: string) => void;
};

const HistoryFilters = ({
  values,
  statusOptions,
  isRangeReversed,
  onChange,
}: Props) => {
  const { t } = useTranslation("sales");
  const id = useId();

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-status`}>{t("filters.status")}</label>
          <select
            id={`${id}-status`}
            className={input()}
            value={values.status}
            onChange={(event) => onChange("status", event.target.value)}
          >
            <option value="">{t("filters.allStatuses")}</option>
            {statusOptions.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>
        {(["from", "to"] as const).map((key) => (
          <div key={key} className="flex flex-col gap-1">
            <label htmlFor={`${id}-${key}`}>{t(`filters.${key}`)}</label>
            <input
              id={`${id}-${key}`}
              type="date"
              className={input()}
              value={values[key]}
              onChange={(event) => onChange(key, event.target.value)}
            />
          </div>
        ))}
      </div>
      {isRangeReversed && (
        <Text as="p" variant="bodySmall" className="text-ui-error">
          {t("filters.reversedRange")}
        </Text>
      )}
    </div>
  );
};

export default HistoryFilters;
