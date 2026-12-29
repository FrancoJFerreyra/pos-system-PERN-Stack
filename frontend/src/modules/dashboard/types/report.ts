/** `GET /api/reports/sales`: this month in units and counts, never amounts. */
export type SalesReport = {
  topProducts: { name: string; quantity: number }[];
  byDay: { day: number; count: number }[];
  byHour: { hour: number; count: number }[];
};

/** `GET /api/reports/revenue`: cents taken, net of refunds. */
export type RevenueReport = {
  today: { total: number; byHour: { hour: number; amount: number }[] };
  month: { total: number; byDay: { day: number; amount: number }[] };
};
