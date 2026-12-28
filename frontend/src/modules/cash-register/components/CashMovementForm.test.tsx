import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import CashMovementForm from "./CashMovementForm";

const renderForm = () => {
  const onFormSubmit = vi.fn();
  render(<CashMovementForm isPending={false} onFormSubmit={onFormSubmit} />);
  return { onFormSubmit, user: userEvent.setup() };
};

const amountField = () => screen.getByRole("spinbutton");
const reasonField = () => screen.getByRole("textbox");
const submit = () => screen.getByRole("button", { name: "Record movement" });

describe("CashMovementForm", () => {
  it("sends a withdrawal in cents with the trimmed reason", async () => {
    const { onFormSubmit, user } = renderForm();

    // Pasted in one go: the field moves the caret after each typed key, which
    // races with a user typing at zero delay.
    await user.clear(amountField());
    await user.paste("25.50");
    await user.type(reasonField(), "  Supplier  ");
    await user.click(submit());

    await waitFor(() => expect(onFormSubmit).toHaveBeenCalled());
    expect(onFormSubmit.mock.calls[0][0]).toEqual({
      type: "OUT",
      amount: 2550,
      reason: "Supplier",
    });
  });

  it("asks for an amount and a reason before sending", async () => {
    const { onFormSubmit, user } = renderForm();

    await user.click(submit());

    expect(
      await screen.findByText("The amount must be above zero"),
    ).toBeInTheDocument();
    expect(screen.getByText("Say why")).toBeInTheDocument();
    expect(onFormSubmit).not.toHaveBeenCalled();
  });
});
