# POS System

A point-of-sale (POS) platform for small and medium-sized retailers, built from the ground up as a modular monolith. This project is based on my professional experience developing POS systems, and it is designed to practice and demonstrate modern full-stack development practices, architectural decisions, and end-to-end implementation.

The system is built with a modern PERN stack (PostgreSQL, Express, React, Node.js) and fully containerized with Docker.

## Goals

- Demonstrate end-to-end development of a production-like application.
- Apply modular monolith architecture with clear domain boundaries.
- Implement robust data validation and business rules.
- Use PostgreSQL as the primary database with Prisma ORM.
- Containerize the development environment with Docker Compose.
- Establish a foundation for future features: inventory, audit trail, and observability.

## Tech Stack

- **Backend:** Node.js, Express 5, TypeScript, Zod, Prisma 7.
- **Frontend:** React 19, Vite, TypeScript, Tailwind CSS v4, React Query, ApexCharts, i18next (en/es).
- **Database:** PostgreSQL.
- **Containerization:** Docker, Docker Compose.
- **Package Manager:** npm or yarn.

## Architecture

The application follows a **modular monolith** architecture. Each module encapsulates its own domain logic, data access, and API routes, while sharing common infrastructure and configuration.

For how each flow works and why (sessions, permissions, cash sessions, orders, the frontend auth layer), read [docs/architecture.md](docs/architecture.md). Decision records are in [docs/adr](docs/adr).

Current modules:

- **Catalog:** Products and categories.
- **Auth:** Password and card login, rotating refresh tokens, session revocation.
- **Users and permissions:** User administration and a per-role permission matrix.
- **Orders:** Order creation with server-side pricing and tax.
- **Cash sessions:** Opening the cash register, recording cash put in or taken out, and closing it with a blind drawer count.
- **Refunds:** Returning units of a sale in cash or card, recording who did it and how much was kept.
- **History:** Sales and cash sessions, filtered by status and date, with who sold, opened and closed.
- **Card payments:** Stripe in test mode, with refunds back to the card.
- **Reports:** Best sellers, sales and revenue for the dashboard.
- **Offline sales:** Sales charged without a connection are queued and sent later without duplicates.
- **Demo:** Sample data that resets itself, for a public demo.
- **Shared:** Configuration, database, utilities.

An inventory module is planned.

## Features (MVP)

- Login with password or employee card.
- User administration and role permissions, with screens filtered to match.
- Product CRUD.
- Category CRUD.
- Sales history with sale detail, and cash session history with each drawer count.
- Relations loaded on demand with `?populate=category`.
- Navigation sidebar layout and i18n (English and Spanish).
- Input validation with Zod.
- Domain errors with consistent HTTP responses.
- RESTful API endpoints.
- PostgreSQL database with Prisma ORM.
- Dockerized development environment.

## Getting Started

### Prerequisites

- Node.js 22.12+ (required by Vitest; matches the Docker images).
- npm or yarn.
- Docker and Docker Compose.

### Application Setup

Start the Frontend, Backend, and PostgreSQL containers using Docker Compose.

**Development** (hot-reload enabled via bind mounts):

```bash
docker compose up --build
```

**Production** (one optimized image serving the API and the web app, detached mode). Set `POSTGRES_PASSWORD` (letters and digits), `JWT_SECRET`, `CARD_REF_SECRET` and the `ADMIN_*` variables first; none has a default:

```bash
docker compose -f docker-compose.yml up --build -d
```

When updating an installation made with the earlier two-container setup, set `POSTGRES_PASSWORD` to the password its data volume was created with (`postgres` unless you changed it) and add `--remove-orphans`, so the old web container frees port 80.

Once the containers are running:

- Frontend (dev): `http://localhost:5173`
- Backend API (dev): `http://localhost:3000`
- Web app and API (production): `http://localhost` (change the port with `HTTP_PORT`)

### Initial Administrator

While no active administrator exists, the backend creates one on startup from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` (at least 8 characters), and refuses to start without them. The development setup defaults to `admin` / `admin12345`; production has no defaults, so set the three variables before starting it. When running the backend on the host, add them to `backend/.env`.

### Authentication Settings

`JWT_SECRET` (at least 32 characters) signs access tokens and the backend refuses to start without it. The refresh cookie is `Secure` unless `COOKIE_SECURE=false`. `CARD_REF_SECRET` (at least 32 characters) keys the stored card hashes and is also required; changing it invalidates every registered card. Development has defaults for all three; production needs its own secrets.

Card payments go through Stripe in **test mode** only: set `STRIPE_SECRET_KEY` (an `sk_test_…` key from the Stripe dashboard) for the backend and `VITE_STRIPE_PUBLISHABLE_KEY` (`pk_test_…`) for the frontend. The backend refuses any other kind of key, and a card sale is stored only once Stripe reports its payment intent as paid; use Stripe's test card `4242 4242 4242 4242`. If the sale is refused after the card was charged, the money is returned, and card refunds go back through Stripe ([ADR 0012](docs/adr/0012-card-money-follows-the-sale.md)).

`CORS_ORIGINS` lists, comma separated, the origins of the web app that may call the API and send the refresh cookie (`http://localhost:5173` in development). Production serves both from one origin and needs none. Unset, no cross-origin caller is accepted.

### Public Demo

With `DEMO_MODE=true` the login page offers a manager and a cashier account, and the server fills the shop with about a month of sample sales. The data resets when it is more than 24 hours old, and those accounts cannot change their password. The reset refuses a database that holds other data ([ADR 0015](docs/adr/0015-public-demo-resets-itself.md)). To reset by hand from `backend/`, run `yarn demo:reset`.

Turning demo mode off does not remove those accounts, and their passwords are public: delete or block both before using the shop for real.

### Deploying to Render and Neon

[`render.yaml`](render.yaml) describes one free Render web service, with the database on Neon ([ADR 0014](docs/adr/0014-one-service-serves-web-and-api.md)):

1. Create a Neon project in Frankfurt and copy its pooled and direct connection strings.
2. In Render, choose **New > Blueprint** and select this repository.
3. Fill in `DATABASE_URL` (pooled), `DIRECT_DATABASE_URL` (direct), the `ADMIN_*` variables and the Stripe test keys, which may stay empty.
4. After the first deploy, check `TRUST_PROXY_HOPS` as the ADR explains.

The free service sleeps after 15 minutes without traffic and takes about a minute to wake up. Migrations run on every start.

### Database Migrations

Production applies pending migrations when it starts, and so does the development container. To create one, run this inside the running backend container:

```bash
docker compose exec backend npx prisma migrate dev
```

The application will be available at:

- Frontend: `http://localhost:5173` (or your configured port).
- Backend: `http://localhost:3000` (or your configured port).

## Project Structure

```text
pos-system/
  backend/
    prisma/                  # schema and migrations
    src/
      modules/
        products/            # routes, controller, service, repository, schemas, types
        categories/
        orders/
        cash-sessions/
        auth/
        users/
        permissions/
        card-payments/
        demo/                # sample data and its scheduled reset
      common/                # shared HTTP and validation helpers
      lib/                   # domain errors, Prisma client and error mapping
      middlewares/           # validation and error handling
      utils/
  frontend/
    src/
      modules/
        catalog/             # products and categories features
        cart/
        cash-register/
        sales/               # sales and cash session history
        auth/
        users/
        permissions/
      shared/                # reusable components, hooks, contexts
  Dockerfile                 # production image: API and web app
  docker-compose.yml
  render.yaml
  README.md
```

## API Endpoints (Current)

All routes are mounted under `/api`.

### Pagination

Every list (`products`, `categories`, `users`, `orders`, `cash-sessions`) answers `{ "data": [...], "meta": { "page", "pageSize", "pageCount", "total" } }`. Ask for a page with `?page=2&pageSize=20` (page from 1; the default size is 20 and the maximum 100; anything else answers 400). Filters apply before counting, so `total` is the number of matching rows. See [ADR 0008](docs/adr/0008-lists-are-always-paginated.md).

### Authentication

- `POST /api/auth/login` — Log in with `{ "username", "password" }`. Answers `{ accessToken, user }` and sets the refresh token as an `httpOnly` cookie. Any failure is the same 401.

- `POST /api/auth/login/card` — Log in with `{ "cardRef" }`, the 8 to 64 digits a keyboard-type card reader sends. Only cashiers and managers; admins use their password.

  Both logins share a limit of 10 failed attempts per address every 15 minutes, answering 429 beyond it.

- `POST /api/auth/refresh` — Trade the refresh cookie for a new access token and a new cookie. Each refresh token works once; presenting a used one revokes the whole session. The 8-hour deadline is not extended.
- `POST /api/auth/logout` — Revoke the session of the refresh cookie and clear it. Needs no access token and succeeds even with nothing to close.
- `GET /api/auth/me` — The current user. Requires `Authorization: Bearer <accessToken>`.
- `PUT /api/auth/me/password` — Change your password with `{ "currentPassword", "newPassword" }` (8 to 128 characters). Your other sessions are revoked; a wrong current password answers 400 and counts toward the failed-attempt limit.

The access token lasts 15 minutes and a session 8 hours. Revoking a session or blocking a user applies on the next request. Every endpoint below requires `Authorization: Bearer <accessToken>`: a missing or invalid token answers 401 and a role without the permission answers 403. Permissions are read on each request, so an admin's change applies at once. `GET` needs `<resource>:view` and `POST`, `PUT` and `DELETE` need `<resource>:manage` (orders: `POST` needs `orders:manage`; cash sessions: `POST` needs `cash:manage`).

### Users and permissions

Admin only.

- `GET /api/users` and `GET /api/users/:id` — List users or get one. Responses never include hashes, only `hasCard`.
- `POST /api/users` — Create a user from `{ "username", "email", "password", "name", "lastname", "role", "cardRef"? }`.
- `PUT /api/users/:id` — Change any of those fields except the password, plus `blocked`. `"cardRef": null` removes the card.
- `PUT /api/users/:id/password` — Set another user's password with `{ "password" }`.
- `DELETE /api/users/:id` — Soft delete.
- `GET /api/permissions` — The permissions of every role.
- `PUT /api/permissions/:role` — Replace the permissions of `CASHIER` or `MANAGER` with `{ "permissions": [...] }`.

At least one active admin always remains, and nobody blocks, demotes or deletes themselves.

### Products

- `GET /api/products` — List products, paginated. Filters: `name`, `sku`, `categoryId`, `isActive`, `minPrice`, `maxPrice` and `ids` (`?ids=1,5,9`, up to 100: the products a client already holds, inactive ones included; unknown ids are skipped).
- `GET /api/products/:id` — Get a product by ID.
- `POST /api/products` — Create a new product.
- `PUT /api/products/:id` — Update a product.
- `DELETE /api/products/:id` — Delete a product.

### Categories

- `GET /api/categories` — List all categories.
- `GET /api/categories/:id` — Get a category by ID.
- `POST /api/categories` — Create a new category.
- `PUT /api/categories/:id` — Update a category.
- `DELETE /api/categories/:id` — Delete a category.

### Orders

- `GET /api/orders` — List orders, newest first. Filter with `?status=PENDING|PAID|CANCELLED`, `?from=&to=` (ISO 8601 instants, `from` inclusive, `to` exclusive; `from` after `to` answers 400, and a date with no time is rejected) and `?cashSessionId=`.
- `GET /api/orders/:id` — Get an order by ID.
- `POST /api/orders` — Register a paid sale from `{ "clientId", "lines": [{ "productId", "quantity" }], "payments": [...] }`. A payment is `{ "method": "CARD", "amount", "paymentIntentId" }` or `{ "method": "CASH", "amount", "tendered" }`, in cents. `clientId` is a UUID chosen by the client, which makes the request safe to retry: sending the same sale again returns the stored one, and reusing the id for a different sale, or one stored for another user, answers 409 (`DuplicateSaleError`). A sale charged offline also sends `cashSessionId` and `chargedAt` (both or neither, and `chargedAt` inside that session) and may send a `unitPrice` per line, the price the customer was shown. If the session has already closed, the sale joins it: its cash moves the expected cash and the difference, and the order carries `syncedLateAt` ([ADR 0010](docs/adr/0010-sales-charged-offline-join-their-session.md)).
- `GET /api/orders/:id/refundable` — What is left to refund: units by line, and the amount available by `CASH` and `CARD`. Needs `refunds:manage`.
- `POST /api/orders/:id/refunds` — Refund units with `{ "lines": [{ "orderLineId", "quantity" }], "payments": [{ "method", "amount" }], "reason" }`. The payments must add up to the refund total, which the server computes, and no method can give back more than it received (400). The card part is returned through Stripe; if Stripe does not answer, nothing is stored (503). Needs `refunds:manage` and an open cash session (409). The sale stays `PAID`: it carries `refundedTotal` and `netTotal` (what was kept), and `?populate=refunds` lists each refund with its user, reason and lines ([ADR 0009](docs/adr/0009-refunds-by-line-under-the-blind-count.md)).

Orders are stored only once fully paid ([ADR 0002](docs/adr/0002-orders-are-created-paid.md)): payments must add up exactly to the total (otherwise 400) and a cash session must be open (otherwise 409). `PENDING` and `CANCELLED` are reserved for a future payment gateway.

Each line stores a snapshot of the product name, SKU, price and tax rate, so later product edits never change past orders. Product prices are net: tax is added on top using the product `taxRate` (whole percent), rounded half-up per line. Use `?populate=lines,payments,refunds,user` to include them in list and detail responses; `user` is the seller (`id`, `username`, `name`, `lastname` only), empty for orders from before sellers were recorded. While a cash session is open, its orders come without `payments` for every role except ADMIN, even with `?populate=payments` ([ADR 0003](docs/adr/0003-blind-cash-count.md)).

### Reports

Both need `?timeZone=`, an IANA name such as `Europe/Madrid`: days start at midnight there ([ADR 0013](docs/adr/0013-dashboard-counts-for-all-money-by-permission.md)).

- `GET /api/reports/sales` — This month in counts: `topProducts` (the five with most units, net of refunds), `byDay` and `byHour`. Needs `orders:view`.
- `GET /api/reports/revenue` — Money taken in cents, net of refunds: `today` by hour and `month` by day, each with its `total`. Needs `reports:view`.

### Cash sessions

- `GET /api/cash-sessions/:id` — One session with its count (`expectedCash` and `difference` are empty while it is open). Needs `cash:view`; `?populate=openedBy,closedBy` adds the users.
- `GET /api/cash-sessions` — List cash sessions, newest first. `?status=OPEN` returns the current one; `?from=&to=` keep the sessions opened in that range. Needs `cash:view`; `orders:manage` is also enough when asking for `?status=OPEN`, so a sale can find the session.
- `POST /api/cash-sessions` — Open a session with `{ "openingFloat" }` in cents. Only one session can be open; a second one is rejected with 409.
- `POST /api/cash-sessions/:id/close` — Close a session with `{ "countedCash" }` in cents. Every session records who opened it (`openedById`) and who closed it (`closedById`, empty while open); `?populate=openedBy,closedBy` on the list adds those users (`id`, `username`, `name`, `lastname` only). The response adds `expectedCash` (opening float plus cash payments, plus cash put in, minus cash taken out and cash refunded) and `difference` (counted minus expected). An unknown session answers 404 and an already closed one 409.
- `POST /api/cash-sessions/:id/movements` — Record cash put into or taken out of the drawer with `{ "type": "IN" | "OUT", "amount", "reason" }` (cents; reason up to 200 characters). Needs `cash:manage` and an open session (409 once closed). Movements are never edited or deleted, and a withdrawal has no cap: refusing one would reveal the expected cash.
- `GET /api/cash-sessions/:id/movements` — The movements of a session, newest first; `?populate=user` adds who recorded each. Needs `cash:view`.

Closing is final and any difference is recorded. The count is blind: the expected cash is only revealed once the session is closed. See [ADR 0001](docs/adr/0001-single-open-cash-session.md) and [ADR 0003](docs/adr/0003-blind-cash-count.md).

Prices are stored and returned as integer cents in 32-bit columns, so amounts (product price, opening float, order total) are capped at 2147483647; a line quantity is capped at 10000. Relations are opt-in, for example `GET /api/products?populate=category`.

## Validation

All API inputs are validated using **Zod** schemas to ensure type safety and data integrity. Validation errors are returned with clear messages for debugging and client-side handling.

## Domain Errors

> The API does not expose raw database or framework errors. Business and persistence failures are translated into typed **domain errors** with predictable HTTP status codes and JSON payloads.

The backend defines a hierarchy of errors in `backend/src/lib/errors.ts`, all extending `DomainError`:

| Error                       | HTTP | When                                                                            |
| --------------------------- | ---- | ------------------------------------------------------------------------------- |
| `ValidationError`           | 400  | Request body or query fails Zod validation, or an order total exceeds the limit |
| `UnauthorizedError`         | 401  | Wrong credentials, or a missing, expired or revoked session                     |
| `ResourceNotFoundError`     | 404  | A product, category or cash session ID does not exist                           |
| `ForeignKeyConstraintError` | 400  | A product references a non-existent category                                    |
| `TooManyRequestsError`      | 429  | Too many failed logins from the same address                                    |
| `UniqueConstraintError`     | 409  | Duplicate SKU or category name, or a cash session is already open               |
| `ConflictError`             | 409  | A sale without an open cash session, or closing a session already closed        |

Additional error types (e.g. connection failures, timeouts) are defined for future use.

**How it works:**

1. Services throw domain errors for business cases (e.g. `GET /products/:id` when the record is missing).
2. `backend/src/lib/prisma-errors.ts` maps Prisma error codes (`P2002`, `P2003`, `P2025`, …) to the matching domain error.
3. The global error handler (`backend/src/middlewares/error-handler.ts`) serializes any `DomainError` and responds with the correct status code.

Example response (`404 Not Found`):

```json
{
  "name": "ResourceNotFoundError",
  "code": 404,
  "message": "Resource 'Product' was not found.",
  "data": { "resource": "Product", "query": { "id": 999 } }
}
```

## Database

- PostgreSQL is used as the primary database.
- Prisma ORM manages schema definitions, migrations, and type-safe queries.
- The database is fully containerized for reproducible local development.

## Testing

The frontend uses [Vitest](https://vitest.dev) and [Testing Library](https://testing-library.com) on jsdom: pure logic, hooks and components, driven through what the user sees. No backend needed.

```bash
cd frontend
yarn test        # once
yarn test:watch  # on every change
```

The backend uses [Vitest](https://vitest.dev) with two levels:

- **Unit** (`*.test.ts`): services with a mocked repository, schemas and error mapping. No database needed.
- **Integration** (`*.integration.test.ts`): the real Express app through [supertest](https://github.com/forwardemail/supertest) against a dedicated Postgres database. It is derived from `DATABASE_URL` by appending `-test` (override with `TEST_DATABASE_URL`), created and migrated automatically, and emptied before each test. Destructive helpers refuse to run on any database whose name does not end in `-test`.

```bash
cd backend
yarn test              # everything
yarn test:unit         # fast, no database
yarn test:integration  # requires Postgres to be running
```

## Development Guidelines

- Each module should encapsulate its own domain logic.
- Avoid direct cross-module database access; use service interfaces or events.
- Write tests for critical business logic and API endpoints.
- Document architectural decisions in ADRs (Architecture Decision Records).

## Next Steps

- Add an audit trail of sales, cash movements and user sessions.
- Add an inventory module.
- Implement observability (logging, metrics, tracing).

## Contributing

This project is primarily for learning and portfolio purposes. Contributions, suggestions, and feedback are welcome via issues or pull requests.

## License

This project is open source and available under the MIT License.
