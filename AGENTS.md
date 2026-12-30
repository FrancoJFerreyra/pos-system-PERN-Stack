# AGENTS.md

POS system (PERN stack) built as a **modular monolith**. This is a public portfolio repo used to show engineering skill to recruiters: code is read by humans, so prefer clear, consistent, well-named code over clever code. `README.md` is the recruiter-facing document; this file is for agents working in the repo.

## Layout

- `backend/` — Express 5 + TypeScript + Prisma 7 (Postgres). Entry: `src/index.ts` (only starts the server; the Express app is built in `src/app.ts` so tests can import it).
- `frontend/` — React 19 + Vite + TypeScript + Tailwind v4. Entry: `src/main.tsx`.
- `docker-compose.yml` (+ `docker-compose.override.yml`, auto-applied) — postgres, backend, frontend.
- Three separate yarn projects: root (husky only), `backend/`, `frontend/`. Install each one independently.
- No CI config exists; all verification is local.

## Commands (verified)

- root: `yarn install` — installs the husky hooks (`.husky/pre-commit`).
- backend: `yarn test` (Vitest: `test:unit` needs nothing, `test:integration` needs Postgres reachable via `DATABASE_URL`; it uses/creates database `<name>-test`) · `yarn dev` (`tsx watch src/index.ts`; the server boots without Postgres but every query fails until the DB is reachable) · `yarn build` (`tsc && tsc-alias`) · `yarn knip` (unused-export check; ignores the generated Prisma client via `knip.json`).
- backend/prisma: `npx prisma generate` · `npx prisma migrate dev` (run from `backend/`; config is `backend/prisma7.config.ts`).
- frontend: `yarn test` (Vitest + Testing Library on jsdom, needs Node 22; `yarn test:watch`) · `yarn dev` (Vite, `strictPort`, port from `VITE_PORT`) · `yarn lint` (ESLint flat config) · `yarn build` (`tsc -b && vite build`; passes, with a chunk-size warning).
- docker: `docker compose up --build` → dev (frontend :5173, backend :3000, pg :5432) · `docker compose -f docker-compose.yml up --build -d` → prod (one image from the root `Dockerfile`, Express serves the web app, :80) · `docker compose exec backend npx prisma migrate dev` → create a migration.
- Pre-commit runs **prettier only** (`lint-staged`) in `backend/` and `frontend/`. Nothing lints or typechecks in the hook, so format your own files or the hook will rewrite them.

## Frontend test coverage

- Frontend tests cover only part of the app (`*.test.ts(x)` files show which); a green run says nothing about the rest, so check untested screens by hand.

## Frontend tests

- Tests sit next to their subject (`*.test.ts(x)`), query by role and accessible name, and drive the UI with `user-event`.
- `src/test/setup.ts` loads the real English locales (add a namespace there when a test needs it) and stubs the browser APIs jsdom lacks.

## Backend conventions

- Module slice: `src/modules/<feature>/{routes,controller,service,repository,schemas,types}.ts`. Routers are mounted in `src/app.ts` under `/api/<resource>`. Keep a module's data access inside its own repository; do not query another module's model directly.
- Validation middleware mutates the request: `validateBody` puts the parsed result on `req.body.data` (controllers destructure `const { data } = req.body`), `validateQuery` stores it on `req.validatedQuery`. Never read raw `req.body` fields.
- Relations are opt-in per resource via `?populate=category` (comma-separated). Allowed names are declared per module (`createPopulateQuerySchema`) and converted to a Prisma `include` by `buildIncludeQuery`.
- Errors: throw `DomainError` subclasses from `src/lib/errors.ts`; Prisma codes are translated in `src/lib/prisma-errors.ts` (P2002→409, P2003→400, P2025→404); `src/middlewares/error-handler.ts` must remain the last middleware.
- `module: NodeNext` → relative imports must keep the `.js` extension. `@/*` maps to `src/*` and is rewritten at build time by `tsc-alias`.
- Prisma 7: the `datasource` block in `prisma/schema.prisma` has **no** `url` — it comes from `DATABASE_URL` via `prisma7.config.ts` (which dotenv-loads `backend/.env`). The client is generated to `backend/src/generated/prisma` (the `prisma-client` provider) and **is committed to git**: regenerate and commit it after any schema change (prettier ignores it, so commit the generator output as is), because the prod image copies the repo over the generated output and would otherwise ship a stale client.
- Use the shared client from `src/lib/prisma.ts` (driver adapter `@prisma/adapter-pg`); never instantiate `PrismaClient` elsewhere.
- Lists answer `{ data, meta: { page, pageSize, pageCount, total } }` (`?page`, `?pageSize`, default 20, max 100): extend `paginationQuerySchema`, return `{ items, total }` from the repository and wrap it with `paginate` in the service (`docs/adr/0008-lists-are-always-paginated.md`).
- The update verb is **PUT** (`router.put("/:id")`). The code is the contract; keep the README in sync with it.
- Status codes come from `src/utils/http.ts`: create → 200 (controllers use `SUCCESS_STATUS_CODES.GET`; the `CREATE` member is 201 and unused), update → 201, delete → 200.

## Frontend conventions

- Feature folders: `src/modules/catalog/<feature>/{pages,components,hooks,types,schemas,utils}`; reusable UI in `src/shared/components`, each component keeping its styles in a sibling `*.variants.ts` built with `tailwind-variants`.
- No native `<select>` or `<input type="date">`: use `shared/components/select/Select` (or `FormSelect`) and `shared/components/date-picker/DatePicker`, built on Ark UI as in [Tark UI](https://www.tarkui.com/).
- All server data goes through `src/shared/hooks/useResource.ts` (React Query v5 + axios). Expose one hook per resource following `.../hooks/useProducts.ts`. It calls `/api/${resource}`, expects/returns the `{ data }` envelope (lists add `meta`: `useList` reads the first page, `useInfiniteList` + `LoadMoreButton` follow the pages, `usePage` reads one), and normalizes failures into `ApiError`.
- Lists shown as rows use `shared/components/table/Table` with `shared/components/pagination/Pagination` below. The page lives in the URL (`?page=2`): read it with `usePageParam`, pass it to `usePage`, and drop `PAGE_PARAM` when a filter changes. Products and categories draw that page as a grid or a table; the choice is kept per user in `modules/catalog/store/viewMode.store.ts`.
- Routing is centralised in `src/router.tsx`; register new pages there as children of the `MainLayout` route (`src/shared/components/layout/MainLayout.tsx`, the sidebar shell). Add a sidebar entry there and a `nav.*` key in the `common` locales when a page needs navigation. Non-catalog features live beside `catalog/` (e.g. `src/modules/cart`).
- i18n: locale JSON lives in `frontend/public/locales/{en,es}/`; the namespaces `common`, `products`, `categories`, `cart`, `cash`, `auth`, `users`, `permissions`, `sales` and `dashboard` are declared in `frontend/i18next.ts` — a new namespace must be added there or its strings never load. No hardcoded user-facing strings.
- Every delete asks first through `src/shared/hooks/useConfirmDelete.ts` (SweetAlert2).
- Tailwind v4 is CSS-first: theme tokens are in `src/css/theme.css` (e.g. `bg-ui-primary`, `text-ui-primary-foreground`), `@apply` classes in `src/css/components.css`. There is no JS tailwind config.
- Money: currency is EUR; the API and database store **integer cents**, while the product form works in decimal euros. `toCents(euros)` converts to cents (accepts a number or a decimal string) and `formatToCurrency(cents)` renders minor units via dinero.js.

## Runtime and env gotchas

- `backend/.env` points at database `pos-system`, while docker compose creates database `postgres` (`POSTGRES_DB`). Running the backend on the host against the compose DB requires creating that database or editing the URL.
- The dev container command is `npx prisma generate && npx prisma migrate deploy && yarn dev`, so migrations apply automatically on container start.
- `frontend/.env`: `VITE_API_URL=http://localhost:3000`, `VITE_PORT=5173` (also in the root `.env`, consumed by the compose override).
- CORS allows only the origins listed in `CORS_ORIGINS` (comma-separated), with credentials; with none set, only same-origin callers get through (`docs/adr/0005-cors-allowlist.md`).

- Orders are created only when fully paid (`docs/adr/0002-orders-are-created-paid.md`); sales share-lock the open cash session inside the same transaction.
- Closing a cash session locks its row `FOR UPDATE` before summing cash payments; expected cash is never exposed while it is open (`docs/adr/0003-blind-cash-count.md`).
- Cash sessions: only one can be `OPEN`, enforced by a hand-written partial unique index in the migration (`docs/adr/0001-single-open-cash-session.md`); keep it when changing the `CashSession` model.

- `/api/users` is admin only: `authenticate` then `requireRole("ADMIN")`. User responses never include hashes. Business routes use `requirePermission`; the web app hides what a role lacks (`useCan`, `RequirePermission`, `RequireAdmin`).

- Changing a user locks rows `FOR NO KEY UPDATE`, revokes sessions, then writes, in that order; a plain `FOR UPDATE` deadlocks with token rotation. Updates and deletes first take one advisory lock, so they run one at a time; "one active admin remains" depends on it, so anything that can remove an admin must take it. Other modules end sessions through `modules/auth/session.service.ts`.

- Refunds live in the orders module (`docs/adr/0009-refunds-by-line-under-the-blind-count.md`): `total` never changes, `refundedTotal` adds up under a check constraint, and `frontend/src/modules/sales/utils/refund.utils.ts` mirrors the server proration.

- Dashboard reports (`backend/src/modules/orders/report.*`, `docs/adr/0013-dashboard-counts-for-all-money-by-permission.md`): counts need `orders:view`, money needs `reports:view`; never add amounts to `/api/reports/sales`, cashiers read it.

- Card money (`docs/adr/0012-card-money-follows-the-sale.md`): a refused online sale returns its card charge before answering, a queued one (`chargedAt`) keeps it, and a 5xx never refunds. Tests replace `@/lib/stripe.js` with `backend/tests/fake-stripe.ts`.

- Role permissions (`<resource>:view|manage`, `refunds` has only `manage`, `reports` only `view`) live in `modules/permissions`: defaults in code, a `role_permissions` row only after an admin changes a role, ADMIN always has all. The `user` of login, refresh and `/me` carries them. Unknown body fields are ignored, not rejected, except in order payments and card payment intents, whose schemas are strict.

- Demo mode (`DEMO_MODE=true`, `docs/adr/0015-public-demo-resets-itself.md`): `modules/demo` wipes and reseeds the business data on startup and hourly when it is over 24 h old. A new business table must be added to `lockDatabase` and `deleteData` in `demo-seed.ts`.

- Production serves web and API from one origin (`docs/adr/0014-one-service-serves-web-and-api.md`); `docker compose config` prints the root `.env` secrets, so pass `--env-file /dev/null`.

- On startup, while no active admin exists, one is created from `ADMIN_USERNAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD`; the server refuses to start if they are missing or invalid. Users are soft deleted (`deletedAt`).

## Known rough edges (verified in code — don't copy the pattern)

- Most of the frontend has no automated tests; its regressions are only caught by lint, typecheck and manual runs.

## Project skills (`.agents/skills/`)

Load the matching `SKILL.md` before the work it covers:

- `add-crud-module` — new resource: backend slice, migration, frontend feature.
- `api-contract-check` — anything crossing the HTTP boundary (Express ↔ `useResource`).
- `code-quality-defaults` — implementation/refactor quality bar.
- `create-react-component` — components, variants, form fields.
- `ark-ui-components` — any UI: Ark UI based shared components, no raw HTML form tags.
- `i18n` — locale keys and namespaces.
- `reuse-by-composition` — before duplicating UI or helpers.
- `server-side-filtering` — list filters, `populate`, query params.
- `frontend-design` — generic aesthetic guidance (third-party; see its `LICENSE.txt`).

## Local AI assets (not part of the application)

- `backend/generated/` is a stale, gitignored Prisma output; import from `@/generated/prisma/*`.
- `.atl/` is local runtime state — ignore it.
