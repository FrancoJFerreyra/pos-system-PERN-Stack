# ADR 0001: A single open cash session, enforced by the database

Status: accepted (2026-12-04)

## Context

Every payment must be traceable to a cash session so the drawer can be reconciled
at closing time. The system runs one register, so two open sessions would make it
impossible to know which drawer holds the money.

## Decision

A partial unique index on `cash_sessions(status) WHERE status = 'OPEN'` allows at
most one open session. The service also checks first, to answer the common case
with a clear 409.

## Consequences

- Concurrent requests cannot open two sessions; a check in application code alone
  could not guarantee that.
- Prisma's schema language does not declare this index here, so it lives as
  hand-written SQL in the migration.
- Supporting several registers later means adding a register id to the index.
