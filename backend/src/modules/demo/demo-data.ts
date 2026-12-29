/**
 * The content of the public demo, generated in memory: no database here, so it
 * can be checked on its own. The same `now` always yields the same data.
 */
import type {
  CashMovementType,
  PaymentMethod,
} from "@/generated/prisma/enums.js";
import {
  calculateLinePricing,
  calculateOrderTotals,
  type LinePricing,
  type OrderTotals,
} from "../orders/order.pricing.js";
import { calculateRefundShare } from "../orders/refund.pricing.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";

const SHOP_TIME_ZONE = "Europe/Madrid";
/** Today plus the 34 days before it. */
const DAYS = 35;
const OPENING_FLOAT = 15_000;
const CARD_SHARE = 0.55;
const REFUNDS = 10;
const SEED = 2026;

const MINUTE = 60_000;
/** Minutes after midnight, shop time. */
const OPENS_AT = 8 * 60 + 45;
const FIRST_SALE_AT = 9 * 60;
const LAST_SALE_BEFORE = 21 * 60;
const CLOSES_AT = 21 * 60 + 15;

const [MANAGER, CASHIER] = DEMO_ACCOUNTS;
type DemoUsername = (typeof DEMO_ACCOUNTS)[number]["username"];

/** Name, price in cents, whole-percent tax and how often it is picked. */
type CatalogEntry = [
  name: string,
  price: number,
  taxRate: number,
  weight: number,
];

const CATALOG: Record<string, { prefix: string; products: CatalogEntry[] }> = {
  Bakery: {
    prefix: "BAK",
    products: [
      ["Baguette", 110, 4, 40],
      ["Butter Croissant", 140, 10, 32],
      ["Sourdough Loaf", 320, 4, 4],
      ["Chocolate Muffin", 180, 10, 3],
      ["Cinnamon Roll", 210, 10, 2],
    ],
  },
  "Dairy & Eggs": {
    prefix: "DAI",
    products: [
      ["Whole Milk 1L", 105, 4, 28],
      ["Free Range Eggs (12)", 295, 4, 5],
      ["Greek Yogurt", 89, 10, 4],
      ["Manchego Cheese 250g", 620, 4, 2],
      ["Salted Butter 200g", 245, 10, 3],
    ],
  },
  Drinks: {
    prefix: "DRI",
    products: [
      ["Mineral Water 1.5L", 65, 10, 25],
      ["Takeaway Coffee", 150, 10, 22],
      ["Orange Juice 1L", 240, 10, 4],
      ["Cola Can", 90, 21, 5],
      ["Craft Beer", 230, 21, 3],
    ],
  },
  Pantry: {
    prefix: "PAN",
    products: [
      ["Spaghetti 500g", 135, 10, 4],
      ["Tomato Sauce", 175, 10, 3],
      ["Extra Virgin Olive Oil 1L", 895, 4, 2],
      ["Ground Coffee 250g", 385, 10, 3],
      ["Basmati Rice 1kg", 260, 10, 2],
    ],
  },
  Snacks: {
    prefix: "SNA",
    products: [
      ["Potato Chips", 165, 10, 5],
      ["Dark Chocolate Bar", 195, 10, 4],
      ["Roasted Almonds", 340, 10, 2],
      ["Oat Cookies", 210, 10, 3],
      ["Gummy Bears", 120, 10, 2],
    ],
  },
  Household: {
    prefix: "HOU",
    products: [
      ["Dish Soap", 215, 21, 2],
      ["Paper Towels", 290, 21, 3],
      ["AA Batteries (4)", 450, 21, 1],
      ["Laundry Detergent", 780, 21, 1],
      ["Trash Bags", 185, 21, 2],
    ],
  },
};

const REFUND_REASONS = [
  "Damaged packaging",
  "Wrong product",
  "Past its best-before date",
  "Customer changed their mind",
];

type DemoProduct = {
  category: string;
  name: string;
  sku: string;
  price: number;
  taxRate: number;
  weight: number;
};

type DemoLine = LinePricing & {
  sku: string;
  name: string;
  quantity: number;
  unitPrice: number;
  taxRate: number;
};

type DemoRefund = {
  at: Date;
  sessionIndex: number;
  by: DemoUsername;
  reason: string;
  total: number;
  lines: {
    lineIndex: number;
    quantity: number;
    subtotal: number;
    tax: number;
  }[];
};

export type DemoSale = OrderTotals & {
  clientId: string;
  at: Date;
  sessionIndex: number;
  seller: DemoUsername;
  lines: DemoLine[];
  payment: { method: PaymentMethod; amount: number; tendered?: number };
  refund?: DemoRefund;
};

type DemoMovement = {
  type: CashMovementType;
  amount: number;
  reason: string;
  at: Date;
  by: DemoUsername;
};

type DemoSession = {
  openedAt: Date;
  /** `null` while open, like `closing`. */
  closedAt: Date | null;
  openedBy: DemoUsername;
  openingFloat: number;
  movements: DemoMovement[];
  closing: {
    countedCash: number;
    expectedCash: number;
    difference: number;
  } | null;
};

export type DemoData = {
  categories: string[];
  products: DemoProduct[];
  sessions: DemoSession[];
  sales: DemoSale[];
};

/** Mulberry32: tiny, seeded, and good enough for made-up shopping. */
const createRandom = (seed: number) => {
  let state = seed;
  const next = () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed);
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296;
  };
  const between = (min: number, max: number) =>
    min + Math.floor(next() * (max - min + 1));
  const pick = <T>(items: T[]) => items[between(0, items.length - 1)]!;
  const uuid = () =>
    "xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx".replace(/x/g, () =>
      between(0, 15).toString(16),
    );
  return { next, between, pick, uuid };
};

type Random = ReturnType<typeof createRandom>;

const wallClockFormat = new Intl.DateTimeFormat("en", {
  timeZone: SHOP_TIME_ZONE,
  hourCycle: "h23",
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "numeric",
  second: "numeric",
});

/** What the shop's clock reads at `instant`, expressed as if it were UTC. */
const toWallClock = (instant: number) => {
  const parts = Object.fromEntries(
    wallClockFormat
      .formatToParts(instant)
      .map(({ type, value }) => [type, Number(value)]),
  );
  return Date.UTC(
    parts.year!,
    parts.month! - 1,
    parts.day!,
    parts.hour!,
    parts.minute!,
    parts.second!,
  );
};

/** A day of the shop's calendar, `daysAgo` before the one `now` falls on. */
const shopDay = (now: Date, daysAgo: number) => {
  const today = new Date(toWallClock(now.getTime()));
  const date = new Date(
    Date.UTC(
      today.getUTCFullYear(),
      today.getUTCMonth(),
      today.getUTCDate() - daysAgo,
    ),
  );
  /** The instant the shop's clock reads `minutes` after that midnight. */
  const at = (minutes: number) => {
    const wall = date.getTime() + minutes * MINUTE;
    const guess = wall - (toWallClock(wall) - wall);
    return new Date(wall - (toWallClock(guess) - guess));
  };
  const isWeekend = date.getUTCDay() === 0 || date.getUTCDay() === 6;
  return { at, isWeekend };
};

/** An instant of the given day between two times, to the second. */
const timeBetween = (
  random: Random,
  day: ReturnType<typeof shopDay>,
  from: number,
  before: number,
) =>
  new Date(
    day.at(from).getTime() + random.between(0, (before - from) * 60 - 1) * 1000,
  );

const buildProducts = (): DemoProduct[] =>
  Object.entries(CATALOG).flatMap(([category, { prefix, products }]) =>
    products.map(([name, price, taxRate, weight], index) => ({
      category,
      name,
      price,
      taxRate,
      weight,
      sku: `${prefix}-${String(index + 1).padStart(3, "0")}`,
    })),
  );

const pickProducts = (
  random: Random,
  products: DemoProduct[],
  count: number,
) => {
  const left = [...products];
  return Array.from({ length: count }, () => {
    let ticket = random.next() * left.reduce((sum, p) => sum + p.weight, 0);
    const index = left.findIndex((product) => (ticket -= product.weight) < 0);
    return left.splice(index, 1)[0]!;
  });
};

/** Exact money, or the next note or coin that covers the sale. */
const tenderFor = (random: Random, total: number) => {
  const unit = random.pick([1, 100, 500, 1000, 2000]);
  return Math.ceil(total / unit) * unit;
};

const buildSale = (
  random: Random,
  products: DemoProduct[],
  sale: { at: Date; sessionIndex: number },
): DemoSale => {
  const lineCount = random.pick([1, 1, 2, 2, 3, 4]);
  const lines = pickProducts(random, products, lineCount).map(
    ({ sku, name, price: unitPrice, taxRate }): DemoLine => {
      const quantity = random.pick([1, 1, 1, 2, 2, 3]);
      return {
        sku,
        name,
        quantity,
        unitPrice,
        taxRate,
        ...calculateLinePricing({ unitPrice, quantity, taxRate }),
      };
    },
  );
  const totals = calculateOrderTotals(lines);
  const { total } = totals;
  const payment: DemoSale["payment"] =
    random.next() < CARD_SHARE
      ? { method: "CARD", amount: total }
      : {
          method: "CASH",
          amount: total,
          tendered: tenderFor(random, total),
        };

  return {
    ...sale,
    ...totals,
    clientId: random.uuid(),
    seller: random.next() < 0.8 ? CASHIER.username : MANAGER.username,
    lines,
    payment,
  };
};

const buildMovements = (
  random: Random,
  day: ReturnType<typeof shopDay>,
  daysAgo: number,
): DemoMovement[] => {
  const movement = (
    type: CashMovementType,
    amount: number,
    reason: string,
  ): DemoMovement => ({
    type,
    amount,
    reason,
    at: timeBetween(random, day, FIRST_SALE_AT, LAST_SALE_BEFORE),
    by: random.pick([MANAGER.username, CASHIER.username]),
  });
  const movements: DemoMovement[] = [];
  if (daysAgo % 3 === 1) {
    movements.push(movement("IN", 5000, "Small change from the bank"));
  }
  if (daysAgo % 4 === 2) {
    movements.push(
      movement("OUT", random.between(12, 30) * 100, "Paid the bread delivery"),
    );
  }
  return movements;
};

const buildSessionsAndSales = (
  random: Random,
  products: DemoProduct[],
  now: Date,
) => {
  const sessions: DemoSession[] = [];
  const sales: DemoSale[] = [];

  for (let daysAgo = DAYS - 1; daysAgo >= 0; daysAgo--) {
    const day = shopDay(now, daysAgo);
    const isToday = daysAgo === 0;
    const sessionIndex = sessions.length;
    // Early in the morning the register was opened "just now", but still today.
    const openedAt = isToday
      ? new Date(
          Math.max(
            day.at(0).getTime(),
            Math.min(day.at(OPENS_AT).getTime(), now.getTime()),
          ),
        )
      : day.at(OPENS_AT);

    sessions.push({
      openedAt,
      closedAt: isToday ? null : day.at(CLOSES_AT),
      openedBy:
        isToday || daysAgo % 5 !== 0 ? CASHIER.username : MANAGER.username,
      openingFloat: OPENING_FLOAT,
      movements: buildMovements(random, day, daysAgo).filter(
        ({ at }) => at <= now,
      ),
      closing: null,
    });

    const count = random.between(14, 22) + (day.isWeekend ? 8 : 0);
    const times = Array.from({ length: count }, () =>
      timeBetween(random, day, FIRST_SALE_AT, LAST_SALE_BEFORE),
    )
      .filter((at) => at <= now)
      .sort((a, b) => a.getTime() - b.getTime());
    for (const at of times) {
      sales.push(buildSale(random, products, { at, sessionIndex }));
    }
  }

  return { sessions, sales };
};

/**
 * When the goods came back: some while the session of the sale was still going,
 * others the next morning, out of that day's drawer.
 */
const scheduleRefund = (
  random: Random,
  sale: DemoSale,
  sessions: DemoSession[],
  now: Date,
  nextDay: boolean,
) => {
  const next = sessions[sale.sessionIndex + 1];
  if (nextDay && next) {
    const at = new Date(
      next.openedAt.getTime() + random.between(20, 90) * MINUTE,
    );
    if (at <= (next.closedAt ?? now) && at <= now) {
      return { at, sessionIndex: sale.sessionIndex + 1 };
    }
  }
  const sameDayEnd = sessions[sale.sessionIndex]!.closedAt ?? now;
  const later = sale.at.getTime() + random.between(10, 90) * MINUTE;
  return {
    at: new Date(Math.min(later, sameDayEnd.getTime(), now.getTime())),
    sessionIndex: sale.sessionIndex,
  };
};

/** Gives back everything, or one unit of a sale that had more than one. */
const addRefunds = (
  random: Random,
  sales: DemoSale[],
  sessions: DemoSession[],
  now: Date,
) => {
  const candidates = sales.filter(
    ({ lines }) => lines.length > 1 || lines[0]!.quantity > 1,
  );
  const step = Math.floor(candidates.length / REFUNDS);

  for (let index = 0; index < REFUNDS; index++) {
    // Counted from the newest sale, so this month always has some.
    const sale = candidates[candidates.length - 1 - index * step]!;
    const returned =
      index % 2 === 0
        ? sale.lines.map(({ quantity }, lineIndex) => ({ lineIndex, quantity }))
        : [{ lineIndex: 0, quantity: 1 }];
    const lines = returned.map(({ lineIndex, quantity }) => {
      const line = sale.lines[lineIndex]!;
      const share = (amount: number) =>
        calculateRefundShare({ amount, quantity: line.quantity }, 0, quantity);
      return {
        lineIndex,
        quantity,
        subtotal: share(line.lineSubtotal),
        tax: share(line.lineTax),
      };
    });

    sale.refund = {
      ...scheduleRefund(random, sale, sessions, now, index % 3 === 0),
      by: MANAGER.username,
      reason: random.pick(REFUND_REASONS),
      total: lines.reduce((sum, { subtotal, tax }) => sum + subtotal + tax, 0),
      lines,
    };
  }
};

/** Counts each closed drawer: what it should hold, now and then a bit off. */
const closeSessions = (
  random: Random,
  sessions: DemoSession[],
  sales: DemoSale[],
) => {
  const cash = sessions.map(({ openingFloat, movements }) =>
    movements.reduce(
      (net, { type, amount }) => net + (type === "IN" ? amount : -amount),
      openingFloat,
    ),
  );
  for (const { sessionIndex, payment, refund } of sales) {
    if (payment.method !== "CASH") continue;
    cash[sessionIndex]! += payment.amount;
    if (refund) cash[refund.sessionIndex]! -= refund.total;
  }

  sessions.forEach((session, index) => {
    if (!session.closedAt) return;
    const expectedCash = cash[index]!;
    const difference =
      index % 4 === 2 ? random.pick([-250, -100, -20, -5, 10, 50, 200]) : 0;
    session.closing = {
      expectedCash,
      difference,
      countedCash: expectedCash + difference,
    };
  });
};

export const buildDemoData = (now: Date): DemoData => {
  const random = createRandom(SEED);
  const products = buildProducts();
  const { sessions, sales } = buildSessionsAndSales(random, products, now);
  addRefunds(random, sales, sessions, now);
  closeSessions(random, sessions, sales);

  return { categories: Object.keys(CATALOG), products, sessions, sales };
};
