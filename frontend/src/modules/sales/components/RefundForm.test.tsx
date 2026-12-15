import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import RefundForm from "./RefundForm";

/** Three breads at 1.21; 1.63 of the sale was cash, 2.00 card. */
const refundable = {
  lines: [
    {
      orderLineId: 7,
      productName: "Bread",
      quantity: 3,
      refundedQuantity: 0,
      lineSubtotal: 300,
      lineTax: 63,
    },
  ],
  available: { CASH: 163, CARD: 200 },
};

const renderForm = () => {
  const onConfirm = vi.fn();
  render(
    <RefundForm
      refundable={refundable}
      isPending={false}
      onConfirm={onConfirm}
    />,
  );
  return { onConfirm, user: userEvent.setup() };
};

const units = () => screen.getByRole("spinbutton", { name: /Bread/ });
const cash = () => screen.getByRole("spinbutton", { name: /Cash/ });
const reason = () => screen.getByRole("textbox", { name: "Reason" });
const submit = () => screen.getByRole("button", { name: /^Refund/ });

describe("RefundForm", () => {
  it("pays back in cash what the sale's cash covers, the rest by card", async () => {
    const { onConfirm, user } = renderForm();

    await user.type(units(), "2");
    await user.type(reason(), "  Stale  ");
    await user.click(submit());

    expect(onConfirm).toHaveBeenCalledWith({
      lines: [{ orderLineId: 7, quantity: 2 }],
      payments: [
        { method: "CASH", amount: 163 },
        { method: "CARD", amount: 79 },
      ],
      reason: "Stale",
    });
  });

  it("lets the cash part be chosen", async () => {
    const { onConfirm, user } = renderForm();

    await user.type(units(), "1");
    await user.clear(cash());
    await user.type(cash(), "0");
    await user.type(reason(), "Stale");
    await user.click(submit());

    expect(onConfirm.mock.calls[0][0].payments).toEqual([
      { method: "CARD", amount: 121 },
    ]);
  });

  // Writing "0.00" back into a cleared field made the next keys append to it.
  it("leaves a cleared cash field empty until an amount is typed", async () => {
    const { user } = renderForm();
    await user.type(units(), "1");
    await user.type(reason(), "Stale");

    await user.clear(cash());
    await user.tab();

    expect(cash()).toHaveValue("");
    expect(submit()).toBeDisabled();
  });

  it("cannot be sent with no units, no reason or too much cash", async () => {
    const { user } = renderForm();
    expect(submit()).toBeDisabled();

    await user.type(units(), "1");
    expect(submit()).toBeDisabled();

    await user.type(reason(), "Stale");
    expect(submit()).toBeEnabled();

    await user.clear(cash());
    await user.type(cash(), "1.50");
    expect(submit()).toBeDisabled();
  });

  it("does not allow more units than are left", async () => {
    const { user } = renderForm();

    await user.type(units(), "4");
    await user.type(reason(), "Stale");

    expect(submit()).toBeDisabled();
  });
});
