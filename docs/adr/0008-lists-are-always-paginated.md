# ADR 0008: Lists are always paginated

Status: accepted (2026-12-11)

## Context

Every list endpoint returned all its rows in one response. Orders and cash
sessions only grow, so a sales history would get slower and heavier with every
sale. Some lists (products, categories) had no defined order either, which makes
pages unreliable.

## Decision

- Products, categories, users, orders and cash sessions answer
  `{ data, meta: { page, pageSize, pageCount, total } }`.
- `?page` (from 1, default 1) and `?pageSize` (default 20, at most 100) are read
  by one shared schema (`paginationQuerySchema`). A value outside the range
  answers 400 instead of being clamped, so a client never gets a page size it
  did not ask for.
- Page numbers, not cursors: a back-office needs "page 2 of 15" and jumps. The
  cost is that a sale that lands while someone pages can repeat or skip a row.
- Each repository reads the page and the total in one transaction and orders by
  a unique column (`id`, with `createdAt`/`openedAt` first for history), so pages
  never overlap.
- Lists whose callers need a single row (the open cash session) have their own
  repository method instead of reading a page.

## Consequences

- A client that wants every row has to follow the pages. The category select of
  the product form and the cart do that on the web app.
- Changing the envelope is a contract change: the API and the web app change in
  the same release.
