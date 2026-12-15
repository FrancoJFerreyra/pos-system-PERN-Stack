# ADR 0009: Refunds are by line and keep the count blind

Status: accepted (2026-12-14)

## Context

A sale is stored already paid (ADR 0002) and the drawer is counted blind
(ADR 0003). Refunds have to take money back out without rewriting what was sold,
without giving back more than was received, and without letting whoever counts
work out the expected cash.

## Decision

- A refund returns units of lines. The server computes the amounts from the
  sale, taking each as the difference of two cumulative shares of the line, so
  partial refunds add up to it exactly.
- The caller splits the total between cash and card, never giving back by one
  method more than the sale received by it and has not returned.
- `orders.total` never changes. `orders.refundedTotal` accumulates what was
  given back, with a database check keeping it between 0 and `total`.
- Each refund stores who made it, why, when, and the session the money left
  from, which may not be the sale's. It needs that session open.
- Selling, moving cash and refunding share-lock the open session; refunds of one
  sale also lock its row, so they cannot return a unit twice.
- `refunds:manage` (managers by default) is needed to refund. It reveals what is
  left by method **for that sale only**. Order reads keep the rule of ADR 0003:
  payment and refund methods of an open session are for ADMIN alone.

## Consequences

- Whoever can refund can learn how each sale of the open session was paid, by
  asking sale by sale. Adding those up gives the expected cash, so the count is
  not blind to them: the rule protects it from who cannot refund. Accepted:
  managers supervise the register, and the cashier who counts it cannot refund.
- A role given `refunds:manage` gets that too, cashiers included.
- The web app repeats the proration to split the total before sending it; the
  API rejects a split that does not match its own figure.
- Refunds are never edited or deleted.
- A MANAGER whose permissions an admin had already changed does not get
  `refunds:manage` until it is granted.
