# ADR 0013: The dashboard shows counts to all and money by permission

Status: accepted (2026-12-28)

## Context

The dashboard charts what the shop sells. Whoever counts the drawer must not
learn the expected cash (ADR 0003), and the money taken today comes close to it.
Cashiers have `orders:view`, so that permission cannot cover the money.

## Decision

- `GET /api/reports/sales` needs `orders:view` and answers only counts: the five
  products with most units, and the sales by day and by hour of the month.
- `GET /api/reports/revenue` needs the new `reports:view` (managers by default)
  and answers the money taken today by hour and this month by day.
- Figures are net. A refund is taken off when it is made, not when the sale was,
  so a day can be negative. The top five takes off the units given back.
- The number of sales is not net: a refunded sale was still a sale.
- Days start at midnight in the time zone the client sends by name.
- Reports live in the orders module, which owns the tables they read.

## Consequences

- Neither report splits the money by payment method.
- Order totals stay visible with `orders:view` (ADR 0003), so a cashier could
  still add up the sales one by one.
- A MANAGER whose permissions an admin had already changed does not get
  `reports:view` until it is granted.
- The charts use ApexCharts, which is free only for organizations under
  2 million USD a year in revenue, budget or funding.
