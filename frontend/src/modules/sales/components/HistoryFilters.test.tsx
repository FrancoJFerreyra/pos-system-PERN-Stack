import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createMemoryRouter, RouterProvider } from "react-router";
import { describe, expect, it } from "vitest";
import { useHistoryFilters } from "../hooks/useHistoryFilters";
import HistoryFilters from "./HistoryFilters";

const STATUSES = ["PAID"] as const;

const Screen = () => {
  const { values, setFilter, isRangeReversed } = useHistoryFilters(STATUSES);
  return (
    <HistoryFilters
      values={values}
      statusOptions={[{ value: "PAID", label: "Paid" }]}
      isRangeReversed={isRangeReversed}
      onChange={setFilter}
    />
  );
};

/** A data router, as in the app: its URL updates after the field does. */
const renderScreen = (search = "") => {
  const router = createMemoryRouter([{ path: "/", element: <Screen /> }], {
    initialEntries: [`/${search}`],
  });
  render(<RouterProvider router={router} />);
  return { router, user: userEvent.setup() };
};

const dateField = (name: "From" | "To") =>
  screen.getByRole("textbox", { name });

describe("HistoryFilters", () => {
  it("keeps a date typed key by key and writes it to the URL", async () => {
    const { router, user } = renderScreen();

    await user.type(dateField("From"), "03/15/2026");
    await user.tab();

    expect(dateField("From")).toHaveValue("03/15/2026");
    await waitFor(() =>
      expect(router.state.location.search).toBe("?from=2026-03-15"),
    );
  });

  it("empties a date and drops it from the URL", async () => {
    const { router, user } = renderScreen("?from=2026-03-15");

    await user.click(screen.getByRole("button", { name: "Clear date" }));

    await waitFor(() => expect(router.state.location.search).toBe(""));
    expect(dateField("From")).toHaveValue("");
  });

  it("follows the URL when it changes from outside", async () => {
    const { router } = renderScreen("?from=2026-03-15");

    await router.navigate("/?from=2026-04-01");

    await waitFor(() => expect(dateField("From")).toHaveValue("04/01/2026"));
  });

  it("shows an empty field for a day that does not exist", () => {
    renderScreen("?from=not-a-day");

    expect(dateField("From")).toHaveValue("");
  });

  it("warns about a range that ends before it starts", () => {
    renderScreen("?from=2026-03-15&to=2026-03-01");

    expect(
      screen.getByText("The start date is after the end date."),
    ).toBeInTheDocument();
  });
});
