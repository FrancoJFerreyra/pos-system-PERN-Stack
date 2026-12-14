import { useTranslation } from "react-i18next";
import DatePicker from "@/shared/components/date-picker/DatePicker";
import Select from "@/shared/components/select/Select";
import Text from "@/shared/components/text/Text";
import type { HistoryFilterKey } from "../hooks/useHistoryFilters";

type Props = {
  values: Record<HistoryFilterKey, string>;
  statusOptions: { value: string; label: string }[];
  isRangeReversed: boolean;
  onChange: (key: HistoryFilterKey, value: string) => void;
};

/** An option needs a value; in the URL, every status is the absence of one. */
const ALL_STATUSES = "all";

const HistoryFilters = ({
  values,
  statusOptions,
  isRangeReversed,
  onChange,
}: Props) => {
  const { t } = useTranslation("sales");

  return (
    <div className="flex flex-col gap-2">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <Select
          label={t("filters.status")}
          options={[
            { value: ALL_STATUSES, label: t("filters.allStatuses") },
            ...statusOptions,
          ]}
          value={values.status || ALL_STATUSES}
          onChange={(status) =>
            onChange("status", status === ALL_STATUSES ? "" : status)
          }
        />
        {(["from", "to"] as const).map((key) => (
          <DatePicker
            key={key}
            label={t(`filters.${key}`)}
            value={values[key]}
            onChange={(value) => onChange(key, value)}
          />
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
