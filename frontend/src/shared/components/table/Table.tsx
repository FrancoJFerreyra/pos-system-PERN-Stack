import type { MouseEvent, ReactNode } from "react";
import { table, type TableAlign } from "./Table.variants";

export type TableColumn<T> = {
  key: string;
  header: ReactNode;
  cell: (row: T) => ReactNode;
  align?: TableAlign;
};

type Props<T> = {
  /** Names the table for screen readers. */
  caption: string;
  columns: TableColumn<T>[];
  rows: T[];
  getRowKey: (row: T) => string | number;
  /**
   * A shortcut for the mouse: the row also needs a link or a button that does
   * the same, since a row cannot be reached with the keyboard.
   */
  onRowClick?: (row: T) => void;
  /** The rows are about to be replaced by the ones being loaded. */
  isBusy?: boolean;
};

const Table = <T,>({
  caption,
  columns,
  rows,
  getRowKey,
  onRowClick,
  isBusy = false,
}: Props<T>) => {
  const styles = table({ clickable: Boolean(onRowClick), busy: isBusy });

  const handleRowClick = (event: MouseEvent<HTMLElement>, row: T) => {
    // The controls inside a row handle their own clicks.
    if ((event.target as Element).closest("a, button")) return;
    onRowClick?.(row);
  };

  return (
    <div className={styles.root()}>
      <table className={styles.table()} aria-busy={isBusy}>
        <caption className="sr-only">{caption}</caption>
        <thead className={styles.header()}>
          <tr>
            {columns.map(({ key, header, align }) => (
              <th
                key={key}
                scope="col"
                className={styles.headerCell({ align })}
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={getRowKey(row)}
              className={styles.row()}
              onClick={(event) => handleRowClick(event, row)}
            >
              {columns.map(({ key, cell, align }) => (
                <td key={key} className={styles.cell({ align })}>
                  {cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default Table;
