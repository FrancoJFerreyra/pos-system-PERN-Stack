import { Edit, Trash2 } from "lucide-react";
import { Button } from "@/shared/components/button/Button";

type Props = {
  editLabel: string;
  removeLabel: string;
  /** Each action shows only when the user may do it. */
  onEdit?: () => void;
  onRemove?: () => void;
};

const RowActions = ({ editLabel, removeLabel, onEdit, onRemove }: Props) => (
  <div className="flex justify-end gap-2">
    {onEdit && (
      <Button
        variant="outlined"
        size="icon"
        aria-label={editLabel}
        onClick={onEdit}
      >
        <Edit className="size-4" />
      </Button>
    )}
    {onRemove && (
      <Button
        color="error"
        variant="outlined"
        size="icon"
        aria-label={removeLabel}
        onClick={onRemove}
      >
        <Trash2 className="size-4" />
      </Button>
    )}
  </div>
);

export default RowActions;
