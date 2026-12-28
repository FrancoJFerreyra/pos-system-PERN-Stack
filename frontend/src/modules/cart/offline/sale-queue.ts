import { openDB, type DBSchema } from "idb";
import type { QueuedSale } from "./sale-queue.types";

const DB_NAME = "pos-system";
/** Raise it when a store or index changes, and migrate in `upgrade`. */
const DB_VERSION = 1;
const SALES_STORE = "queued-sales";
const BY_CHARGED_AT = "by-chargedAt";

interface PosDb extends DBSchema {
  [SALES_STORE]: {
    key: string;
    value: QueuedSale;
    indexes: { [BY_CHARGED_AT]: string };
  };
}

const openPosDb = () =>
  openDB<PosDb>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      const sales = db.createObjectStore(SALES_STORE, { keyPath: "clientId" });
      sales.createIndex(BY_CHARGED_AT, "chargedAt");
    },
  });

/**
 * A connection is opened per operation and closed after it: an open one would
 * block a later version upgrade from another tab.
 */
const withDb = async <T>(
  operation: (db: Awaited<ReturnType<typeof openPosDb>>) => Promise<T>,
) => {
  const db = await openPosDb();
  try {
    return await operation(db);
  } finally {
    db.close();
  }
};

/** Saves the sale; queuing the same `clientId` again replaces it, never duplicates. */
export const enqueueSale = (sale: QueuedSale) =>
  withDb((db) => db.put(SALES_STORE, sale));

/** Every queued sale, the one charged first first. */
export const listQueuedSales = () =>
  withDb((db) => db.getAllFromIndex(SALES_STORE, BY_CHARGED_AT));

export const removeQueuedSale = (clientId: string) =>
  withDb((db) => db.delete(SALES_STORE, clientId));

/** Marks a queued sale as refused by the server; a sale not queued is ignored. */
export const rejectQueuedSale = (clientId: string, rejection: string) =>
  withDb(async (db) => {
    const transaction = db.transaction(SALES_STORE, "readwrite");
    const sale = await transaction.store.get(clientId);
    if (sale) {
      await transaction.store.put({ ...sale, rejection });
    }
    await transaction.done;
  });

/** Lets the sync send a refused sale again; a sale not queued is ignored. */
export const clearQueuedSaleRejection = (clientId: string) =>
  withDb(async (db) => {
    const transaction = db.transaction(SALES_STORE, "readwrite");
    const sale = await transaction.store.get(clientId);
    if (sale) {
      const retried = { ...sale };
      delete retried.rejection;
      await transaction.store.put(retried);
    }
    await transaction.done;
  });
