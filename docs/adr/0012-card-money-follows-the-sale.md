# ADR 0012: Card money follows the sale

Status: accepted (2026-12-28)

## Context

A card is charged by Stripe before the order exists, because orders are created
paid (ADR 0002). The order can still be refused afterwards: the register closed,
a price moved, a product was deactivated. The customer would then have paid for
nothing. Refunds had the opposite gap: a card refund was recorded (ADR 0009) but
no money went back to the card.

## Decision

- When `POST /api/orders` refuses a sale (a 4xx from the order itself), it first
  returns the money of its cards. If that fails, it answers 503 instead of the
  refusal, so the client keeps the sale and sends it again.
- A failure on our side (5xx) returns nothing: the sale may still be accepted
  later with the same intent. The web app queues a card sale after any answer
  that is not a refusal.
- A sale charged offline or sent from the queue (it carries `chargedAt`) keeps
  its money when refused. Its customer already left with the products, so it
  stays among the refused sales for someone to resolve.
- An intent whose charge was refunded no longer pays for a sale. Stripe keeps
  reporting it as `succeeded`, so its charge is checked too.
- A card refund calls Stripe inside the refund's transaction, after every other
  check. If Stripe does not return the money, nothing is stored. Each refund
  payment keeps the intent and the Stripe refund id.
- Stripe calls carry an idempotency key. For a refund it is made of the intent,
  what was already refunded and the amount, so repeating a refund that Stripe
  made but the database did not save returns that same refund.
- Card sales from before Stripe have no intent: their refunds are only recorded.

## Consequences

- The sale and the open session stay locked while Stripe answers, up to about
  four seconds. Closing the register waits for it.
- If Stripe refunds but the answer or the commit is lost, and the retry asks for
  a different amount, Stripe makes a second refund. It can never exceed the
  charge, but the first one has to be reconciled in the Stripe dashboard. The
  same applies once Stripe forgets the key, after at least 24 hours.
- A request stopped before the order is looked at (an invalid body, a revoked
  permission) returns no money. The web app queues it on 401 and 403; an invalid
  body would be a bug in the client.
- Discarding a refused sale in the web app does not refund its card; that is
  done from the Stripe dashboard.
