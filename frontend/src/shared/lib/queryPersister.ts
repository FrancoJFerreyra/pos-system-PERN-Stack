import type { Query } from "@tanstack/react-query";
import type {
  PersistedClient,
  Persister,
} from "@tanstack/react-query-persist-client";
import { openDB } from "idb";

// Its own database: the queue of sales (`pos-system`) has its own versioning.
const DB_NAME = "pos-system-cache";
const DB_VERSION = 1;
const STORE = "query-cache";
const KEY = "client";

/** How long a saved cache may be restored; older ones are dropped. */
export const CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

const openCacheDb = () =>
  openDB(DB_NAME, DB_VERSION, {
    upgrade: (db) => db.createObjectStore(STORE),
  });

/** One connection per operation, as in the sale queue. */
const withDb = async <T>(
  operation: (db: Awaited<ReturnType<typeof openCacheDb>>) => Promise<T>,
) => {
  const db = await openCacheDb();
  try {
    return await operation(db);
  } finally {
    db.close();
  }
};

/** Keeps the query cache in IndexedDB, which holds objects without serializing. */
export const queryCachePersister = {
  // Saving is best effort: the library does not catch a failure here, and the
  // app works the same without a saved copy (no IndexedDB, or no room left).
  persistClient: async (client) => {
    await withDb((db) => db.put(STORE, client, KEY)).catch(() => undefined);
  },
  restoreClient: () =>
    withDb((db) => db.get(STORE, KEY) as Promise<PersistedClient | undefined>),
  removeClient: async () => {
    await withDb((db) => db.delete(STORE, KEY));
  },
} satisfies Persister;

/**
 * What a sale needs to start without a connection: the products it can sell and
 * the open register. Everything else is fetched again and never kept.
 */
const OFFLINE_KEYS = [
  ["products", "active"],
  ["cash-sessions", "open"],
];

export const isOfflineCatalogQuery = ({ queryKey, state }: Query) =>
  state.status === "success" &&
  OFFLINE_KEYS.some((key) => key.every((part, i) => queryKey[i] === part));
