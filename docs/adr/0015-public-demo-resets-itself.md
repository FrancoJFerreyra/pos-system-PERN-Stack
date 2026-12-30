# ADR 0015: The public demo resets itself

Status: accepted (2026-12-29)

## Context

A demo reachable from a link is shared by strangers, who can change or delete
whatever their accounts allow. The free host sleeps when idle, so a scheduled
job alone would not run.

## Decision

- Everything here applies only with `DEMO_MODE=true`.
- The login page publishes a manager and a cashier account (`GET /api/demo`).
  Admin is not published, so visitors cannot manage users or permissions.
- Those accounts cannot change their own password (403).
- The server resets the data when the demo accounts are older than 24 hours or
  missing, checking before it listens and then every hour.
- The reset refuses databases that are not demo databases.

## Consequences

- Data can be up to 25 hours old, and a reset signs visitors out of their work.
- The first request after a stale sleep waits for the reset.
- A failed reset is logged and retried later; the server keeps serving.
- Between resets, one visitor can still spoil the shared data for the others.
