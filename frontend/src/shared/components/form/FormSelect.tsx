import { type Control, type FieldValues, type Path } from "react-hook-form";
import { input } from "./fields/Input.variants";
import FormController from "./FormController";
import FormField from "./FormField";

type Props<
  TFieldValues extends FieldValues,
  TTransformedValues extends FieldValues = TFieldValues,
> = {
  control: Control<TFieldValues, unknown, TTransformedValues>;
  label: string;
  name: Path<TFieldValues>;
  options: { value: string; label: string }[];
};

/** A native select for a short, fixed list of options. */
const FormSelect = <
  TFieldValues extends FieldValues,
  TTransformedValues extends FieldValues = TFieldValues,
>({
  control,
  label,
  name,
  options,
}: Props<TFieldValues, TTransformedValues>) => (
  <FormController control={control} name={name}>
    {({ onChange, value }) => (
      <FormField name={name} label={label} fullWidth>
        <select id={name} className={input()} value={value} onChange={onChange}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </FormField>
    )}
  </FormController>
);

export default FormSelect;
