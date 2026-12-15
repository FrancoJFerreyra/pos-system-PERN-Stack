import { type Control, type FieldValues, type Path } from "react-hook-form";
import Select, { type SelectOption } from "../select/Select";
import FormController from "./FormController";
import FormField from "./FormField";

type Props<
  TFieldValues extends FieldValues,
  TTransformedValues extends FieldValues = TFieldValues,
> = {
  control: Control<TFieldValues, unknown, TTransformedValues>;
  label: string;
  name: Path<TFieldValues>;
  options: SelectOption[];
};

/** A form field over `Select`. */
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
        <Select
          id={name}
          ariaLabel={label}
          options={options}
          value={value}
          onChange={onChange}
        />
      </FormField>
    )}
  </FormController>
);

export default FormSelect;
