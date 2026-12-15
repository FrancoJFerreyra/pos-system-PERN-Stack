/** Largest amount in cents that fits the `Int` (32-bit) money columns. */
export const MAX_AMOUNT_IN_CENTS = 2_147_483_647;

/** Largest id the `Int` primary keys can hold. */
export const MAX_ID = 2_147_483_647;

/** Ids a single `?ids=` filter may name. */
export const MAX_IDS_PER_QUERY = 100;

/** Cap per order line; anything above it is treated as a typing mistake. */
export const MAX_LINE_QUANTITY = 10_000;

/** Generous cap for how many payments can settle a single order. */
export const MAX_PAYMENTS_PER_ORDER = 10;

/** Why cash was moved or a sale refunded. */
export const MAX_REASON_LENGTH = 200;

export const MAX_PERSON_NAME_LENGTH = 100;

export const MIN_PASSWORD_LENGTH = 8;

/** Keeps a huge body from turning password hashing into a CPU sink. */
export const MAX_PASSWORD_LENGTH = 128;

/** Digits a keyboard-type reader sends for an employee card. */
export const MIN_CARD_REF_DIGITS = 8;
export const MAX_CARD_REF_DIGITS = 64;

/** Failed logins allowed per address within the window. */
export const MAX_FAILED_LOGINS = 10;
export const FAILED_LOGIN_WINDOW_MS = 15 * 60 * 1000;
