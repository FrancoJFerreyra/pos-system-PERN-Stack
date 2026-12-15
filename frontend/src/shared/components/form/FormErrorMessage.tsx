import { Field } from "@ark-ui/react";

/** Id of a field's error text, so inputs Ark does not wire can point to it. */
export const errorTextId = (name: string) => `${name}-error`;

type Props = {
  error?: string;
};

const FormErrorMessage = ({ error = "" }: Props) => {
  return (
    <Field.ErrorText
      className={`w-full wrap-break-word whitespace-normal text-error text-xs`}
    >
      {error}
    </Field.ErrorText>
  );
};

export default FormErrorMessage;
