import type { ReactNode } from "react";
import Pagination from "@/shared/components/pagination/Pagination";
import Table, { type TableColumn } from "@/shared/components/table/Table";
import type { Page } from "@/shared/types/api";
import type { ViewMode } from "../store/viewMode.store";

type Props<T> = {
  /** Names the table for screen readers. */
  caption: string;
  mode: ViewMode;
  page: Page<T>;
  /** The items are about to be replaced by the ones being loaded. */
  isBusy: boolean;
  columns: TableColumn<T>[];
  renderCard: (item: T) => ReactNode;
};

/** One page of a catalog list, drawn as cards or as a table. */
const CatalogItems = <T extends { id: number }>({
  caption,
  mode,
  page: { items, meta },
  isBusy,
  columns,
  renderCard,
}: Props<T>) => (
  <>
    {mode === "table" && items.length > 0 && (
      <Table
        caption={caption}
        columns={columns}
        rows={items}
        getRowKey={({ id }) => id}
        isBusy={isBusy}
      />
    )}
    {mode === "grid" && (
      <ul
        aria-busy={isBusy}
        className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4"
      >
        {items.map((item) => (
          <li key={item.id}>{renderCard(item)}</li>
        ))}
      </ul>
    )}
    <Pagination meta={meta} />
  </>
);

export default CatalogItems;
