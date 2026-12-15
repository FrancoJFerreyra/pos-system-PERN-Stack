import { render, screen } from "@testing-library/react";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import DatePicker from "../date-picker/DatePicker";
import Checkbox from "../checkbox/Checkbox";
import FormAsyncSelect from "./FormAsyncSelect";
import FormCheckbox from "./FormCheckbox";
import FormInput from "./FormInput";
import FormInputCurrency from "./FormInputCurrency";
import FormInputRate from "./FormInputRate";
import FormSelect from "./FormSelect";

type Values = {
  text: string;
  amount: number;
  rate: number;
  kind: string;
  active: boolean;
  category: number | null;
};

const Fields = () => {
  const { control } = useForm<Values>({
    defaultValues: {
      text: "",
      amount: 0,
      rate: 0,
      kind: "a",
      active: false,
      category: null,
    },
  });
  return (
    <form>
      <FormInput
        control={control}
        name="text"
        label="Name"
        error="Say a name"
        required
      />
      <FormInputCurrency
        control={control}
        name="amount"
        label="Price"
        error="Too low"
        required
      />
      <FormInputRate
        control={control}
        name="rate"
        label="Tax"
        error="Too high"
        required
      />
      <FormSelect
        control={control}
        name="kind"
        label="Kind"
        options={[{ value: "a", label: "A" }]}
      />
      <FormCheckbox control={control} name="active" label="Active" />
      <FormAsyncSelect
        control={control}
        name="category"
        label="Category"
        clearLabel="Clear"
        emptyLabel="None"
        loadingLabel="Loading"
        loadOptions={async () => []}
        error="Pick one"
        required
      />
    </form>
  );
};

describe("form fields", () => {
  it("are named by their label", () => {
    render(<Fields />);

    expect(screen.getByRole("textbox", { name: /Name/ })).toBeInTheDocument();
    expect(screen.getByRole("spinbutton", { name: /Price/ })).toBeVisible();
    expect(screen.getByRole("spinbutton", { name: /Tax/ })).toBeVisible();
    expect(screen.getByRole("combobox", { name: /Kind/ })).toBeVisible();
    expect(screen.getByRole("checkbox", { name: "Active" })).toBeVisible();
    expect(screen.getByRole("combobox", { name: /Category/ })).toBeVisible();
  });

  it.each([
    ["textbox", /Name/, "Say a name"],
    ["spinbutton", /Price/, "Too low"],
    ["spinbutton", /Tax/, "Too high"],
    ["combobox", /Category/, "Pick one"],
  ] as const)(
    "flag the %s %s as invalid and required, with its error",
    (role, name, error) => {
      render(<Fields />);
      const field = screen.getByRole(role, { name });

      expect(field).toBeInvalid();
      expect(field).toBeRequired();
      expect(field).toHaveErrorMessage(error);
    },
  );
});

describe("standalone controls", () => {
  it("are named without a form field", () => {
    render(
      <>
        <DatePicker label="From" value="" onChange={() => {}} />
        <Checkbox ariaLabel="Orders: view" checked onChange={() => {}} />
      </>,
    );

    expect(screen.getByRole("textbox", { name: "From" })).toBeVisible();
    expect(
      screen.getByRole("checkbox", { name: "Orders: view" }),
    ).toBeChecked();
  });
});
