import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import CheckoutForm from "./CheckoutForm";

const onConfirm = vi.fn();

const renderForm = (total: number) => {
  render(
    <CheckoutForm
      isPending={false}
      total={total}
      onCancel={() => {}}
      onConfirm={onConfirm}
    />,
  );
  return userEvent.setup();
};

const cardField = () => screen.getByRole("spinbutton", { name: "Card" });
const cashField = () =>
  screen.getByRole("spinbutton", { name: "Cash received" });
const press = (user: ReturnType<typeof userEvent.setup>, name: string) =>
  user.click(screen.getByRole("button", { name }));

/** The field writes its text one frame after the value changes. */
const expectValue = (field: () => HTMLElement, value: string) =>
  waitFor(() => expect(field()).toHaveValue(value));

beforeEach(() => onConfirm.mockClear());

describe("CheckoutForm", () => {
  it.each([1999, 201, 114, 100000])(
    "covers a total of %s cents with the card in one click",
    async (total) => {
      const user = renderForm(total);

      await press(user, "100% by card");
      await press(user, "Charge");

      expect(onConfirm).toHaveBeenCalledExactlyOnceWith([
        { method: "CARD", amount: total },
      ]);
    },
  );

  it("covers the total with exact cash in one click", async () => {
    const user = renderForm(1999);

    await press(user, "100% in cash");
    await expectValue(cashField, "€19.99");
    await press(user, "Charge");

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith([
      { method: "CASH", amount: 1999, tendered: 1999 },
    ]);
  });

  it("empties the other amount when changing from one to the other", async () => {
    const user = renderForm(1999);

    await press(user, "100% by card");
    await press(user, "100% in cash");
    await expectValue(cardField, "");
    await expectValue(cashField, "€19.99");

    await press(user, "100% by card");
    await expectValue(cardField, "€19.99");
    await expectValue(cashField, "");
  });

  it("still splits a total typed by hand", async () => {
    const user = renderForm(1000);

    await user.click(cardField());
    await user.paste("4");
    await user.click(cashField());
    await user.paste("10");
    expect(screen.getByText("€ 4.00")).toBeInTheDocument();
    await press(user, "Charge");

    expect(onConfirm).toHaveBeenCalledExactlyOnceWith([
      { method: "CARD", amount: 400 },
      { method: "CASH", amount: 600, tendered: 1000 },
    ]);
  });

  it("gives back all the cash when the card covers the total", async () => {
    const user = renderForm(1000);

    await press(user, "100% by card");
    await user.click(cashField());
    await user.paste("5");

    expect(screen.getByText("€ 5.00")).toBeInTheDocument();
  });
});
