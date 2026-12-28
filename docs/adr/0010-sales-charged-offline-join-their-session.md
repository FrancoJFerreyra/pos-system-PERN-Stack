# ADR 0010: A sale charged offline joins the session it was charged in

Status: accepted (2026-12-28)

## Context

A sale charged without a connection waits on the device and reaches the server
later, maybe after the register was closed. Orders are created paid against the
open session (ADR 0002), and closing stores the expected cash and the difference
once (ADR 0003). Ignoring such a sale would leave expected cash that never
matches the money in the drawer; putting it in whatever session is open would
move money between counts.

## Decision

- `POST /api/orders` accepts, together, `cashSessionId` and `chargedAt`, and per
  line an optional `unitPrice`. The first two name where and when the sale was
  taken; `unitPrice` is the price the customer was shown, which wins over the
  catalogue price at sync time. `unitPrice` without `cashSessionId` is a 400.
- The order is created with `createdAt = chargedAt`. `chargedAt` has to fall
  between the session's opening and its closing (or now, if still open); a sale
  outside that window is a 409, so it cannot be dropped into any closed session.
- If the session is already closed, the sale is added to it: its cash payments
  increase `expectedCash` and lower `difference` by the same amount, and the
  order stores `syncedLateAt`, the moment it arrived, so a manager can see why a
  closed figure changed.
- A closed session is locked `FOR UPDATE` for this; an open one is share-locked
  like any sale. The lock is chosen up front: going from share to exclusive
  would deadlock two late sales of one session.
- The request hash covers the new fields, but an absent field is left out, so a
  sale stored before them hashes as it did.

## Consequences

- A closed session's figures can change after closing. `countedCash` never does.
- The price is trusted from the client for these sales. Whoever can sell can
  send any `unitPrice` for a session whose window contains `chargedAt`. Accepted
  for the offline case; the totals and payments must still add up, and the
  seller and time are recorded.
- A cashier can add a late sale to an earlier session only within its window.
  There is no maximum delay.
