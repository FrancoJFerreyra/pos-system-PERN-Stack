# ADR 0003: Cash sessions close with a blind count

Status: accepted (2026-12-05)

## Context

Closing a session reconciles the drawer: what should be there against what is
actually there. A cashier who sees the expected figure first can type it back
instead of counting.

## Decision

- The cashier submits only the counted cash. Expected cash (opening float plus
  the amount of every cash payment) and the difference are computed and stored
  at that moment, and are empty while the session is open.
- Any difference is recorded; it never blocks closing. Closing is final.
- The closing transaction locks the session row `FOR UPDATE` before adding up
  the payments. Sales hold the same row `FOR SHARE`, so the close waits for
  those in progress, and later ones find no open session.
- Expected cash and difference are `BIGINT`: a float plus many sales can exceed
  a 32-bit column, which would leave the session impossible to close.

## Consequences

- A typing mistake is recorded as a difference. The UI asks to confirm the
  typed amount to reduce that risk.
- The order list still lets someone add up sales by hand. Hiding it needs
  authentication and roles, which do not exist yet.
- The repository converts the `bigint` values to numbers, because JSON cannot
  carry them.
