import { type Control, type FieldValues, type Path } from "react-hook-form";
import Checkbox from "../checkbox/Checkbox";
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
      <Checkbox label={label} checked={!!value} onChange={onChange} />
    )}
  </FormController>
);

export default FormCheckbox;
