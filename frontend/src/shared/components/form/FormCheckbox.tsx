import { type Control, type FieldValues, type Path } from "react-hook-form";
import FormController from "./FormController";

type Props<
  TFieldValues extends FieldValues,
  TTransformedValues extends FieldValues = TFieldValues,
> = {
  control: Control<TFieldValues, unknown, TTransformedValues>;
  label: string;
  name: Path<TFieldValues>;
};

const FormCheckbox = <
  TFieldValues extends FieldValues,
  TTransformedValues extends FieldValues = TFieldValues,
>({
  control,
  label,
  name,
}: Props<TFieldValues, TTransformedValues>) => (
  <FormController control={control} name={name}>
    {({ onChange, value }) => (
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          className="size-4 accent-ui-primary"
          checked={value}
          onChange={onChange}
        />
        {label}
      </label>
    )}
  </FormController>
);

export default FormCheckbox;
