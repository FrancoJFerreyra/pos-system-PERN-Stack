import React from "react";
import { Field } from "@ark-ui/react";

type Props = {
  children: React.ReactNode;
  required?: boolean;
};

const FormLabel = ({ children, required }: Props) => {
  return (
    <Field.Label className="pb-1">
      {children} {required && <span className="text-error">*</span>}
    </Field.Label>
  );
};

export default FormLabel;
