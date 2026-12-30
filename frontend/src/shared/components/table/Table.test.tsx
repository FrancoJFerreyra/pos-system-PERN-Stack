import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import Table, { type TableColumn } from "./Table";

type Fruit = { id: number; name: string; price: number };

const FRUITS: Fruit[] = [
  { id: 1, name: "Apple", price: 10 },
  { id: 2, name: "Pear", price: 20 },
];

const onEdit = vi.fn();

const COLUMNS: TableColumn<Fruit>[] = [
  { key: "name", header: "Name", cell: ({ name }) => name },
  { key: "price", header: "Price", cell: ({ price }) => price, align: "end" },
  {
    key: "actions",
    header: "Actions",
    cell: ({ id }) => (
      <button type="button" onClick={() => onEdit(id)}>
        Edit
      </button>
    ),
  },
];

const renderTable = (onRowClick?: (fruit: Fruit) => void) =>
  render(
    <Table
      caption="Fruits"
      columns={COLUMNS}
      rows={FRUITS}
      getRowKey={({ id }) => id}
      onRowClick={onRowClick}
    />,
  );

describe("Table", () => {
  it("names the table and heads every column", () => {
    renderTable();

    const table = screen.getByRole("table", { name: "Fruits" });
    expect(
      within(table)
        .getAllByRole("columnheader")
        .map((header) => header.textContent),
    ).toEqual(["Name", "Price", "Actions"]);
    expect(screen.getByRole("row", { name: "Pear 20 Edit" })).toBeVisible();
  });

  it("reports a click anywhere on a row", async () => {
    const onRowClick = vi.fn();
    renderTable(onRowClick);

    await userEvent.click(screen.getByRole("cell", { name: "20" }));

    expect(onRowClick).toHaveBeenCalledExactlyOnceWith(FRUITS[1]);
  });

  it("leaves the clicks on a control to that control", async () => {
    const onRowClick = vi.fn();
    renderTable(onRowClick);

    await userEvent.click(screen.getAllByRole("button", { name: "Edit" })[0]);

    expect(onEdit).toHaveBeenCalledExactlyOnceWith(1);
    expect(onRowClick).not.toHaveBeenCalled();
  });
});
