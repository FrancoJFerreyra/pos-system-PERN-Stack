# Technical architecture

This document explains how the system works and why it was built that way. It is
meant to be read top to bottom once, then used as a reference. Decisions with a
real trade-off have their own record in [`docs/adr/`](adr/); this document links
to them instead of repeating them.

Setup, environment variables and the endpoint list live in the
[README](../README.md). Conventions for contributors live in
[`AGENTS.md`](../AGENTS.md).

## Contents

1. [Big picture](#1-big-picture)
2. [Data model](#2-data-model)
3. [Request lifecycle](#3-request-lifecycle)
4. [Authentication and sessions](#4-authentication-and-sessions)
5. [Users and permissions](#5-users-and-permissions)
6. [Cash sessions](#6-cash-sessions)
7. [Orders and payments](#7-orders-and-payments)
8. [Frontend](#8-frontend)
9. [Known limitations](#9-known-limitations)
10. [Decision records](#10-decision-records)

## 1. Big picture

A modular monolith: one Express process, one PostgreSQL database, one React
single-page app. Each backend feature is a vertical slice under
`backend/src/modules/<feature>/`:

```
routes -> controller -> service -> repository -> Prisma -> PostgreSQL
              (HTTP)     (rules)    (queries)
```

- **routes** declare the path, the middleware chain and the handler.
- **controller** translates HTTP to a service call and back. No rules.
- **service** holds the business rules and decides where transactions begin.
- **repository** is the only place that talks to Prisma for its own tables. A
  module never queries another module's model: it calls that module's service
  (for example, orders call `cashSessionService.lockOpenSession`).

Why a monolith: one register, one database, one team. A slice per feature keeps
the boundaries visible without paying for a network between them.

Money is stored as **integer cents** everywhere (currency EUR). The frontend
converts at the edge.

## 2. Data model

```mermaid
erDiagram
    User ||--o{ RefreshToken : "has sessions"
    Category ||--o{ Product : groups
    Product ||--o{ OrderLine : "snapshotted into"
    Order ||--|{ OrderLine : contains
    Order ||--|{ Payment : "settled by"
    CashSession ||--o{ Payment : "receives"
    RolePermission }o--|| User : "applies to a role"
```

(`RolePermission` is keyed by the `Role` enum, not by a foreign key; the link in
the diagram is conceptual.)

| Table                                        | What it holds                                     | Worth knowing                                                                                                                   |
| -------------------------------------------- | ------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `users`                                      | Account, role, hashes                             | `role` is an enum (`CASHIER`, `MANAGER`, `ADMIN`). Soft deleted through `deletedAt`. The card number is stored only as an HMAC. |
| `refresh_tokens`                             | One row per issued refresh token                  | Only the SHA-256 hash is stored. Rows of one login share a `sessionId`.                                                         |
| `role_permissions`                           | Permissions of a role after an admin changed them | No row means the defaults in code apply. ADMIN never has a row.                                                                 |
| `products`, `categories`                     | Catalog                                           | Deleting a category sets `categoryId` to null.                                                                                  |
| `orders`, `order_lines`                      | A completed sale                                  | Lines copy name, SKU, price and tax rate: later catalog edits do not rewrite history.                                           |
| `payments`                                   | Money received for an order                       | Each payment points at the cash session that was open.                                                                          |
| `refunds`, `refund_lines`, `refund_payments` | Units of a sale given back and how                | Append only. `orders.refundedTotal` adds them up, within a check constraint.                                                    |
| `cash_sessions`                              | A drawer from opening to closing                  | Closing figures are empty while `OPEN`.                                                                                         |
| `cash_movements`                             | Cash put in or taken out outside a sale           | Append only, with who recorded it and why.                                                                                      |

The partial unique index that allows only one `OPEN` cash session is written by
hand in a migration because Prisma's schema language cannot express it
([ADR 0001](adr/0001-single-open-cash-session.md)).

## 3. Request lifecycle

Every API request crosses the same chain, in `backend/src/app.ts` and each
module's router:

1. **CORS** (`cors` with an allowlist, see [section 4.7](#47-cors-and-the-cookie)).
2. **`express.json()`** parses the body.
3. **`authenticate`** (all routes except login, refresh, logout) turns the
   `Authorization: Bearer` header into `req.auth`.
4. **`requirePermission` / `requireRole`** decide whether that user may do this.
5. **`validateBody` / `validateQuery`** (Zod). The parsed result replaces the
   input: controllers read `req.body.data` and `req.validatedQuery`, never the
   raw body. Unknown body fields are dropped, not rejected.
6. **controller -> service -> repository**.
7. **`errorHandler`** (always last). Services throw `DomainError` subclasses
   from `src/lib/errors.ts`; Prisma error codes are translated in
   `src/lib/prisma-errors.ts` (`P2002` -> 409, `P2003` -> 400, `P2025` -> 404).
   Anything else is a 500 with a generic message.

Because Express 5 forwards rejected promises from async handlers to the error
handler, middleware and controllers simply `throw`.

Status codes come from `src/utils/http.ts`, and the handlers answer: read 200,
**create 200**, update 201, delete 200 (the `CREATE = 201` constant exists but no
handler uses it; the code is the contract). Responses use a `{ data }`
envelope.

## 4. Authentication and sessions

### 4.1 Two tokens, two jobs

|               | Access token                              | Refresh token                                  |
| ------------- | ----------------------------------------- | ---------------------------------------------- |
| Format        | JWT (HS256, `jose`)                       | 32 random bytes, base64url, opaque             |
| Lifetime      | 15 minutes                                | single use; the session lasts 8 hours in total |
| Lives in      | JavaScript memory only                    | `httpOnly` cookie                              |
| Sent          | `Authorization: Bearer` on every API call | automatically, only to `/api/auth/*`           |
| Server stores | nothing                                   | SHA-256 hash, one row per token                |

The access token is short because it cannot be revoked by itself. The refresh
token is long-lived but can only be used at one endpoint, only once, and is
revocable because it is a database row.

The access token carries only `sub` (user id) and `sid` (session id). The user
and role are re-read from the database on each request, so blocking a user or
changing a role applies on the next call, not when the token expires.

### 4.2 Login

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database
    B->>A: POST /api/auth/login {username, password}
    A->>D: find user by username
    A->>A: scrypt verify (decoy hash if user unknown)
    A->>D: read role permissions
    A->>D: BEGIN; SELECT user ... FOR SHARE (unchanged?)
    A->>D: INSERT refresh_token (new sessionId, expires = now + 8h)
    A->>D: COMMIT
    A-->>B: 200 {accessToken, user+permissions} + Set-Cookie refresh_token
```

Details that matter:

- **One generic error.** Unknown user, wrong password and blocked user all
  answer `401 Invalid credentials.` A decoy hash is verified when the user does
  not exist so both paths take about the same time.
- **Passwords** use `scrypt` with a random salt, stored as `salt:key`, and are
  compared in constant time.
- **The `FOR SHARE` lock.** Verifying a password is slow, so the user may have
  changed in the meantime. The transaction re-checks that password, card, role
  and blocked state are still what was verified, and holds a share lock so a
  concurrent change (password reset, block) waits for the session to be
  created and then revokes it. Without it a session could appear right after
  its revocation.
- **Card login** (`/login/card`) takes the 8-64 digits a keyboard-type reader
  types, computes an HMAC with `CARD_REF_SECRET` and looks the user up by it.
  Only `CASHIER` and `MANAGER` can use it: a card alone proves little, so an
  admin session needs a password. The HMAC key lives outside the database
  because card numbers are guessable digits; a plain hash could be brute forced
  from a leaked table.
- **Rate limit.** 10 failed attempts per address per 15 minutes on both logins
  and on the password change (only failures count). Counters are in memory, per
  process.

### 4.3 Authenticating a request

`authenticate` (`modules/auth/auth.service.ts`):

1. Verify the JWT signature, algorithm and expiry.
2. In parallel, load the user (not soft deleted) and look for a **live token**
   of that session: a row of the same `sessionId` and user that is neither
   revoked nor expired.
3. Missing user, blocked user or no live token -> `401 Authentication required.`

A session therefore ends the moment its rows are revoked, even if the access
token has minutes left.

### 4.4 Refresh and rotation

```mermaid
sequenceDiagram
    participant B as Browser
    participant A as API
    participant D as Database
    B->>A: POST /api/auth/refresh (cookie)
    A->>D: find token by hash
    alt not found / expired / user blocked
        A-->>B: 401
    else already revoked (reuse)
        A->>D: revoke the whole session
        A-->>B: 401
    else valid
        A->>D: read permissions (before touching tokens)
        A->>D: BEGIN; UPDATE token SET revokedAt WHERE id AND revokedAt IS NULL
        alt 0 rows (lost a race)
            A->>D: revoke the whole session
            A-->>B: 401
        else 1 row
            A->>D: INSERT new token (same sessionId, same expiresAt)
            A->>D: COMMIT
            A-->>B: 200 new accessToken + new cookie
        end
    end
```

- **Each refresh token works once.** Using it revokes it and issues the next
  one with the same `sessionId`.
- **Reuse means theft.** If a revoked token comes back, two copies exist and
  one may be stolen, so the whole session is revoked
  ([ADR 0004](adr/0004-session-revocation-rules.md)).
- **Atomic claim.** The revocation is one `UPDATE ... WHERE revokedAt IS NULL`.
  Of two simultaneous requests with the same token only one sees `count = 1`;
  the other is treated as reuse.
- **No sliding expiry.** The new token inherits the old `expiresAt`: a session
  never lasts more than 8 hours, a work shift.
- **Permissions are read first.** If reading them failed after the rotation, a
  retry would present a used token and look like theft.

### 4.5 Logout and revocation

`POST /api/auth/logout` needs no access token. It finds the session of the
cookie and revokes every token of it, then clears the cookie. It succeeds even
with nothing to close.

Revocation takes `SELECT ... FOR UPDATE` on the session's rows first, then
updates. The lock waits for any rotation in flight so the update also sees the
token that rotation just added; without it a fresh token could survive.

Sessions are also revoked by the users module (see section 5): block, delete,
role change, password reset, replacing or removing a card. Changing **your own**
password revokes your _other_ sessions and keeps the current one.

### 4.6 Lock order and why `NO KEY UPDATE`

Token rotation inserts a row that references `users` through a foreign key,
which takes a `FOR KEY SHARE` lock on the user row. A user change that took a
plain `FOR UPDATE` on that row would conflict with it and deadlock. User
changes therefore lock `FOR NO KEY UPDATE`, which is compatible with
`FOR KEY SHARE`. Changes also revoke sessions **before** writing, to keep the
same lock order as a rotation.

### 4.7 CORS and the cookie

The refresh cookie travels with `credentials`, which a wildcard origin cannot
carry. CORS therefore uses an allowlist from `CORS_ORIGINS`, read per request;
unset means only same-origin callers get through
([ADR 0005](adr/0005-cors-allowlist.md)).

Cookie attributes: `httpOnly` (no script can read it), `SameSite=Strict` (not
sent on requests started by other sites), `Path=/api/auth` (not attached to the
rest of the API), `Secure` unless `COOKIE_SECURE=false` for local HTTP.

### 4.8 Startup checks and the initial admin

`index.ts` refuses to start if `JWT_SECRET` or `CARD_REF_SECRET` is shorter than
32 characters. If no active admin exists it creates one from `ADMIN_USERNAME`,
`ADMIN_EMAIL` and `ADMIN_PASSWORD`; invalid or missing values stop the server.
If the database is unreachable at that moment the server still boots and logs
the error (the bootstrap is skipped).

## 5. Users and permissions

### 5.1 Roles and permissions

Roles are a fixed enum, not a table
([ADR 0006](adr/0006-roles-enum-and-default-permissions-in-code.md)).
Permissions have the form `<resource>:<action>` with resources `products`,
`categories`, `orders`, `cash` and actions `view`, `manage`. `manage` implies
`view` (normalized on write and on read). `refunds` only has `manage`: refunds
are seen with the sale.

| Role      | Default permissions                                                |
| --------- | ------------------------------------------------------------------ |
| `CASHIER` | `products:view`, `categories:view`, `orders:view`, `orders:manage` |
| `MANAGER` | all nine                                                           |
| `ADMIN`   | all nine, not configurable                                         |

An admin can change `CASHIER` and `MANAGER` through `PUT /api/permissions/:role`.
That writes a `role_permissions` row; until then the defaults in code apply.
Changing `ADMIN` answers 403.

`requirePermission(p)` loads the role's permissions on **every request**, so a
change applies to the next call. One exception: `GET /api/cash-sessions` is also
allowed with `orders:manage` when the query is `?status=OPEN`, because the cart
must find the open session to sell against it.

### 5.2 Managing users

`/api/users` is admin only (`authenticate` then `requireRole("ADMIN")`).
Responses never include hashes, only `hasCard`.

Every update and delete runs in a transaction that:

1. takes **one global advisory lock** (`pg_advisory_xact_lock`), so user
   changes run one at a time;
2. reads the active admin ids;
3. locks the target row `FOR NO KEY UPDATE`;
4. applies the rules, revokes sessions if needed, then writes.

Rules enforced there:

- **At least one active admin always remains.** "Remains" is computed from rows
  read under the advisory lock, so two admins demoting each other at the same
  time cannot both succeed. Anything that can remove an admin must take that
  lock first.
- Nobody blocks, demotes or deletes **themselves**.
- An admin cannot reset **their own** password through the admin endpoint (403);
  they use `PUT /api/auth/me/password`, which proves the current password.
- An `ADMIN` cannot hold a card; switching a user to admin clears it.
- Sessions are revoked on block, delete, role change, password reset, and when a
  card is replaced or removed. Assigning a first card revokes nothing
  ([ADR 0004](adr/0004-session-revocation-rules.md)).
- Delete is a **soft delete**: username and email stay reserved, the card is
  freed.

Unknown body fields are ignored on every route; making sure the client sends
the right fields is the client's job.

## 6. Cash sessions

A cash session is a drawer: it opens with a float, receives cash and card
payments while open, and closes with a count.

- **One open session at a time**, guaranteed by the partial unique index
  ([ADR 0001](adr/0001-single-open-cash-session.md)). The service also checks
  first to answer the common case with a clear `409`.
- **Opening** needs `cash:manage` and an `openingFloat` in cents.
- **Blind close** ([ADR 0003](adr/0003-blind-cash-count.md)): the cashier sends
  only `countedCash`. In one transaction the server locks the session row
  `FOR UPDATE`, sums the cash payments and movements, computes
  `expectedCash = openingFloat + cashSales + cashIn - cashOut - cashRefunds` and
  `difference = countedCash - expectedCash`, and stores all three. Expected
  cash and difference are empty while the session is open, so nobody can type
  back the expected figure instead of counting.
- **Manual movements** need `cash:manage` and an open session, which they
  share-lock like a sale does, so the close waits for them. A withdrawal has no
  cap: an "insufficient cash" error would give away the expected figure.
- Closing is final. A difference is recorded, never blocks the close.
- Expected cash and difference are `BIGINT` (a float plus many sales can exceed
  32 bits); the repository converts them to numbers because JSON cannot carry
  `bigint`.

### Concurrency between selling and closing

```
Sale (many at once)                    Close (one)
BEGIN                                  BEGIN
SELECT open session FOR SHARE          SELECT session FOR UPDATE   <- waits for sales
INSERT order + payments                SUM cash payments           <- sees them all
COMMIT                                 UPDATE session, status=CLOSED
                                       COMMIT
```

Share locks are compatible with each other, so sales run side by side. The
exclusive lock of the close waits for those in flight, and sales that start
after it find no open session. The trade-off (a close can starve under
nonstop sales) is in ADR 0003.

## 7. Orders and payments

`POST /api/orders` (needs `orders:manage`) receives `lines` (`productId`,
`quantity`) and `payments` together. The client never sends prices.

1. **Price on the server.** Products are loaded; each line gets a snapshot:
   name, SKU, unit price, tax rate. An unknown product is 404, an inactive one
   is 400.
2. **Arithmetic with `dinero.js`.** Prices are net; tax is the whole-percent
   `taxRate` added on top, rounded half-up **per line**, so lines always add up
   to the order total.
3. **Check the payments.** The sum of payment amounts must equal the total
   exactly, and the total must fit a 32-bit column.
4. **Write in one transaction.** Share-lock the open cash session (409 if none
   is open), then create the order (already `PAID`), its lines and its
   payments, each payment tied to that session.

Payment shape: `CARD` carries only `amount` (strict object: a card is charged
exactly). `CASH` carries `amount` and `tendered` (what the customer handed
over, at least `amount`); change is `tendered - amount`. The drawer total counts
`amount`, not `tendered`.

Orders exist only when fully paid, so there are no abandoned pending orders and
no double-payment to guard against
([ADR 0002](adr/0002-orders-are-created-paid.md)). `PENDING` and `CANCELLED` are
reserved for a future payment gateway.

Reading: `GET /api/orders` and `/:id` need `orders:view`; relations are opt-in
with `?populate=lines,payments,user`; while the register of a sale is open, only
ADMIN receives its `payments`.

### 7.1 Refunds

`POST /api/orders/:id/refunds` takes units and a split between cash and card
([ADR 0009](adr/0009-refunds-by-line-under-the-blind-count.md)). In one
transaction it share-locks the open session, locks the order row
`FOR NO KEY UPDATE`, checks units and per-method limits against what was already
refunded, and writes the refund while raising `refundedTotal`. Line amounts are
prorated cumulatively, so partial refunds add up to what was sold. The card part
is returned through Stripe as the last step of that transaction
([ADR 0012](adr/0012-card-money-follows-the-sale.md)).

## 8. Frontend

React 19, Vite, Tailwind v4, React Query, Zustand, React Router. Server data goes
through `shared/hooks/useResource.ts`, which calls `/api/<resource>`, expects the
`{ data }` envelope and normalizes failures into `ApiError`. Lists are paginated
([ADR 0008](adr/0008-lists-are-always-paginated.md)): `useList` reads the first
page and `useInfiniteList` follows the pages, which the screens end with a
`LoadMoreButton`. The cart is persisted, so on entering it (and after a rejected
sale) `useCartRefresh` asks the API for the cart's own products with
`?ids=`, tells the employee what changed price or is no longer available, and
only then updates the cart.

### 8.1 Where the session lives

| State                                                           | Where                                          | Why                                                                                      |
| --------------------------------------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------- |
| Access token                                                    | module variable in `shared/lib/accessToken.ts` | Memory only: no script can read a long-lived credential from storage. A reload drops it. |
| Refresh token                                                   | `httpOnly` cookie                              | Not readable from JavaScript.                                                            |
| `status` (`loading` / `authenticated` / `anonymous`) and `user` | Zustand `auth.store.ts`                        | Drives routing.                                                                          |
| Cart                                                            | Zustand with `persist` (local storage)         | Survives a reload; cleared on logout.                                                    |

### 8.2 Restoring the session after a reload

The token is gone after a reload, but the cookie remains. `RequireAuth` calls
`useRestoreSession`, which runs `restore()` once while `status` is `loading`: it
calls `/api/auth/refresh`. Success -> `authenticated`; failure -> `anonymous` and
a redirect to `/login`. While `loading`, a spinner shows so the user does not
flash the login page.

### 8.3 The 401 interceptor

`shared/lib/apiClient.ts` attaches the bearer token to every request. On a `401`
from a non-auth route, once per request (`retried` flag):

1. call `refreshSession()` (shared: concurrent 401s await one request, because
   each refresh token works once);
2. success -> retry the original request with the new token;
3. the refresh itself answers `401` -> the session is over: `notifySessionLost()`
   clears the state, the cart and the query cache;
4. any other failure (network, 5xx) -> keep the session and the cart and let
   the caller see the error. Only a 401 proves the session ended
   ([ADR 0004](adr/0004-session-revocation-rules.md)).

`/api/auth/*` routes are excluded: a 401 there means wrong credentials, not an
expired token. The refresh and login calls use a separate bare axios instance so
a failed refresh cannot try to refresh itself.

### 8.4 Several tabs

Tabs share one cookie that rotates on every use. Two tabs refreshing at once
would present a used token and revoke the session. Two mechanisms:

- **`navigator.locks`** (`shared/lib/authSession.ts`): refreshes take turns
  across tabs. Without it (insecure contexts) a tab only guards against itself.
- **`BroadcastChannel`** (`shared/lib/authChannel.ts`): tabs announce `login`
  and `logout`. A logout in one tab ends the session in all. A login in one tab
  makes the others adopt it; if it was a different user, the previous user's
  cart and cache are discarded and the tab goes to `loading` to restore.

### 8.5 Login view and card reader

The screen is split in two: a tap-card prompt on the left, username and password
on the right. A keyboard-type reader types digits and then Enter, so
`useCardReader` listens on `window`:

- keys typed in an input, select or textarea are left to that field, so typing
  a password never triggers a card read;
- digits accumulate in a buffer; each digit restarts a 150 ms idle timer, and a
  stalled burst is abandoned so the "reading" state clears;
- `Enter` with 8-64 digits calls `loginWithCard`; `Enter` with anything else
  shows the invalid-card error;
- the hook is enabled only while the session is known to be `anonymous`, so a
  card login cannot race the initial restore.

### 8.6 Route guards and filtering by permission

`router.tsx` puts `/login` outside the guard and every other page under
`RequireAuth` > `MainLayout`. Inside it, `RequirePermission` wraps each group of
routes and `RequireAdmin` wraps `/users` and `/permissions`; both redirect to the
dashboard. What each view needs is declared once, in
`modules/auth/viewPermissions.ts`, and read by the router, the sidebar and the
buttons that lead to a view through the `useCan` hook:

| Screen                | To open it                           | To change something |
| --------------------- | ------------------------------------ | ------------------- |
| Dashboard, counts     | `orders:view`                        | -                   |
| Dashboard, money      | `reports:view`                       | -                   |
| Products / Categories | `<resource>:view`                    | `<resource>:manage` |
| Product form          | `products:manage`, `categories:view` | -                   |
| Cart                  | `orders:manage`, `products:view`     | -                   |
| Cash register         | `cash:view`                          | `cash:manage`       |
| Sales history         | `orders:view`                        | `refunds:manage`    |
| Cash history          | `orders:view`, `cash:view`           | -                   |
| Users, Permissions    | `ADMIN` role                         | `ADMIN` role        |

This is a **usability** layer; the real authorization is the backend. Hiding a
screen from a role does not protect the data behind it
([ADR 0007](adr/0007-ui-permissions-and-card-assignment.md)).

### 8.7 Users and permissions screens

- `modules/users`: list, create, edit, block, reset password and delete (with a
  confirmation). On your own account the role, block, reset and delete controls
  are hidden, matching the API rules in section 5.2.
- A card is assigned from the user form by passing it through the reader
  (`CardField`, reusing `useCardReader`).
- `modules/permissions`: one card per role with `view` / `manage` checkboxes,
  coupled the way the API normalizes them, saved with a button. `ADMIN` is
  read-only.

### 8.8 History screens

`modules/sales` holds the history screens. `/sales` lists sales and
opens one in a modal, where a sale can be refunded. `/sales/cash-history` is a subpage of sales, reached from
its "Cash history" button, and each session there to `/sales/cash-history/:id`,
with the drawer count and that session's sales. The filters
live in the URL, so going back keeps them. Days are picked in the browser's time
zone and sent as instants: `from` is that day's midnight and `to` the midnight
after the last day. A sale of an open register comes without payments for every
role except ADMIN, and the detail says so
([ADR 0003](adr/0003-blind-cash-count.md)).

## 9. Known limitations

Open items, stated honestly:

- **Most of the frontend has no automated tests.** Its regressions are caught
  only by lint, typecheck and manual runs. The backend has Vitest unit and
  integration tests.
- **`navigator.locks` needs a secure context.** Over plain HTTP the tab
  coordination falls back to a per-tab guard, so two tabs can still stampede the
  refresh. Whether the target desktop runtime (Tauri) provides a secure context
  was **not verified**.
- **`restore()` treats any refresh failure as anonymous**, including a network
  error or a 503. The interceptor keeps the session on such errors, but a page
  reload during an outage lands on the login screen. This needs revisiting if
  offline support is added.
- **No retry grace window** on refresh: a lost refresh response forces a new
  login. Accepted because the lock covers tabs.
- **Rate limit counters are in memory**, per process and reset on restart.
- **A burst of simultaneous logins slows a password change** and, at extreme
  load, a transaction can hit the 5 s Prisma timeout (`P2028`). Documented, not
  mitigated.
- **A late Enter (more than 150 ms after the last digit)** from a card reader is
  dropped silently; it cannot be told apart from typing.
- **Reuse of a refresh token is not logged**, so there is no audit trail of
  suspected theft.
- **Closing a cash session can starve** under nonstop concurrent sales (see ADR
  0003); a single register does not produce that load.
- **Permission changes reach the UI late**: it reads the permissions received at
  login or refresh, so a change shows up within 15 minutes. The API applies it
  at once.
- **Form labels are not linked to their inputs** in the shared form fields, so
  assistive technology does not associate them.

## 10. Decision records

| ADR                                                            | Decision                                                  |
| -------------------------------------------------------------- | --------------------------------------------------------- |
| [0001](adr/0001-single-open-cash-session.md)                   | One open cash session, enforced by a partial unique index |
| [0002](adr/0002-orders-are-created-paid.md)                    | Orders are created only when fully paid                   |
| [0003](adr/0003-blind-cash-count.md)                           | Cash sessions close with a blind count                    |
| [0004](adr/0004-session-revocation-rules.md)                   | Session revocation and when a session ends                |
| [0005](adr/0005-cors-allowlist.md)                             | CORS allowlist instead of a same-origin proxy             |
| [0006](adr/0006-roles-enum-and-default-permissions-in-code.md) | Roles as an enum; default permissions in code             |
| [0007](adr/0007-ui-permissions-and-card-assignment.md)         | The UI mirrors permissions; the API enforces them         |
