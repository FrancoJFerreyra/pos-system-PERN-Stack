# ADR 0002: Orders are created only when fully paid

Status: accepted (2026-12-04)

## Context

The cart lives in the browser until the customer pays. Storing a `PENDING` order
first and paying it later would leave orphan orders behind every abandoned
checkout and would need protection against paying the same order twice.

## Decision

`POST /api/orders` receives the lines and the payments together. The order, its
lines and its payments are written in one transaction, already `PAID`. The
transaction takes a share lock on the open cash session.

## Consequences

- A cancelled or rejected checkout stores nothing.
- Sales run concurrently, but cannot slip into a session that is being closed.
- Payments belong to the order aggregate, so they live in the orders module.
- `PENDING` and `CANCELLED` stay reserved for a payment gateway, where an order
  has to wait for an external confirmation.
