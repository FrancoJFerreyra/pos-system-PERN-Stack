import "fake-indexeddb/auto";
import { QueryClient } from "@tanstack/react-query";
import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";
import { isOfflineCatalogQuery, queryCachePersister } from "./queryPersister";

const saved = {
  timestamp: 1,
  buster: "",
  clientState: { mutations: [], queries: [] },
};

describe("queryCachePersister", () => {
  beforeEach(() => {
    globalThis.indexedDB = new IDBFactory();
  });

  it("restores nothing when nothing was saved", async () => {
    expect(await queryCachePersister.restoreClient()).toBeUndefined();
  });

  it("restores what it saved", async () => {
    await queryCachePersister.persistClient(saved);

    expect(await queryCachePersister.restoreClient()).toEqual(saved);
  });

  it("does not fail when the cache cannot be saved", async () => {
    globalThis.indexedDB = undefined as unknown as IDBFactory;

    await expect(
      queryCachePersister.persistClient(saved),
    ).resolves.toBeUndefined();
  });

  it("forgets what it saved once removed", async () => {
    await queryCachePersister.persistClient(saved);

    await queryCachePersister.removeClient();

    expect(await queryCachePersister.restoreClient()).toBeUndefined();
  });
});

describe("isOfflineCatalogQuery", () => {
  const queryFor = (key: unknown[], succeeded = true) => {
    const client = new QueryClient();
    if (succeeded) client.setQueryData(key, {});
    else
      void client.prefetchQuery({
        queryKey: key,
        queryFn: () => new Promise(() => {}),
      });
    return client.getQueryCache().find({ queryKey: key })!;
  };

  it.each([[["products", "active", "pages"]], [["cash-sessions", "open"]]])(
    "keeps %j",
    (key) => {
      expect(isOfflineCatalogQuery(queryFor(key))).toBe(true);
    },
  );

  it.each([
    [["products", "history"]],
    [["orders", "history:{}"]],
    [["users"]],
    [["cash-sessions", "detail", 3]],
  ])("leaves out %j", (key) => {
    expect(isOfflineCatalogQuery(queryFor(key))).toBe(false);
  });

  it("leaves out a query that has not succeeded", () => {
    expect(
      isOfflineCatalogQuery(queryFor(["products", "active", "pages"], false)),
    ).toBe(false);
  });
});
