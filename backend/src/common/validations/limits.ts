/** Largest amount in cents that fits the `Int` (32-bit) money columns. */
export const MAX_AMOUNT_IN_CENTS = 2_147_483_647;

/** Largest id the `Int` primary keys can hold. */
export const MAX_ID = 2_147_483_647;

/** Cap per order line; anything above it is treated as a typing mistake. */
export const MAX_LINE_QUANTITY = 10_000;

/** Generous cap for how many payments can settle a single order. */
export const MAX_PAYMENTS_PER_ORDER = 10;
