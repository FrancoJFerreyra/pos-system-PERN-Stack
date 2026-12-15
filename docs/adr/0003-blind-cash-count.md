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

- Sales that start while a close is waiting can still take the shared lock ahead
  of it. With nonstop concurrent sales the close can exceed the transaction
  timeout and fail; nothing is changed and it can be retried. A single register
  does not produce that load.
- A typing mistake is recorded as a difference. The UI asks to confirm the
  typed amount to reduce that risk.
- Orders of a session that is still open carry no payment data (method, amount,
  tendered) for any role except ADMIN, including through `?populate=payments`
  and the order detail; once the session is closed everyone sees them.
  Order totals stay visible, because sales are listed by status and date.
- Accepted limit: an ADMIN can also close a register, so an admin can work out
  the expected cash. Refunds are not built; when they are, they need either a
  supervisor who sees payments or a rule scoped to a single sale.
  [ADR 0009](0009-refunds-by-line-under-the-blind-count.md) settles it.
- The repository converts the `bigint` values to numbers, because JSON cannot
  carry them.
