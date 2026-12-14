import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Select from "./Select";

const OPTIONS = [
  { value: "cash", label: "Cash" },
  { value: "card", label: "Card" },
];

const renderSelect = () => {
  const onChange = vi.fn();
  render(
    <Select
      label="Method"
      options={OPTIONS}
      value="card"
      onChange={onChange}
    />,
  );
  return {
    onChange,
    user: userEvent.setup(),
    trigger: screen.getByRole("combobox", { name: "Method" }),
  };
};

describe("Select", () => {
  it("shows the label of the current value", () => {
    const { trigger } = renderSelect();

    expect(trigger).toHaveTextContent("Card");
  });

  it("reports the option picked from its listbox", async () => {
    const { user, trigger, onChange } = renderSelect();

    await user.click(trigger);
    await user.click(await screen.findByRole("option", { name: "Cash" }));

    expect(onChange).toHaveBeenCalledExactlyOnceWith("cash");
  });

  it("can be used with the keyboard alone", async () => {
    const { user, onChange } = renderSelect();

    await user.tab();
    await user.keyboard("{Enter}");
    await screen.findByRole("listbox");
    await user.keyboard("{ArrowUp}{Enter}");

    expect(onChange).toHaveBeenCalledExactlyOnceWith("cash");
  });
});
