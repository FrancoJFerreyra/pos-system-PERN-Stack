import { LayoutGrid, Table2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import IconToggleGroup from "@/shared/components/toggle-group/IconToggleGroup";
import type { ViewMode } from "../store/viewMode.store";

type Props = {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
};

const ViewModeToggle = ({ mode, onChange }: Props) => {
  const { t } = useTranslation("common");
  return (
    <IconToggleGroup<ViewMode>
      label={t("viewMode.label")}
      options={[
        {
          value: "grid",
          label: t("viewMode.grid"),
          icon: <LayoutGrid className="size-5" aria-hidden />,
        },
        {
          value: "table",
          label: t("viewMode.table"),
          icon: <Table2 className="size-5" aria-hidden />,
        },
      ]}
      value={mode}
      onChange={onChange}
    />
  );
};

export default ViewModeToggle;
