# ADR 0014: one service serves the web app and the API in production

Status: accepted (2026-12-29)

## Context

The refresh cookie is `SameSite=Strict`, so the web app and the API must be on
the same site. The first deployment target is a free tier (one Render web
service, Postgres on Neon). Two services on `onrender.com` are two different
sites, and the earlier production compose file did not point the web app at the
API nor run any migration.

## Decision

The root `Dockerfile` builds both projects into one image. When `WEB_DIST_DIR`
is set, Express serves the built web app from the API's origin, and unknown
`/api` paths answer a JSON 404. The container runs `prisma migrate deploy`
before starting, through `DIRECT_DATABASE_URL` when `DATABASE_URL` is pooled.
The production compose file uses the same image. `TRUST_PROXY_HOPS` says how
many proxies are in front, so the login rate limit counts each visitor apart.

## Consequences

- Production needs no `CORS_ORIGINS` and no `VITE_API_URL`. Development keeps
  two origins and ADR 0005.
- Node serves the static files, without nginx in front.
- Migrations run on every start, which is safe for a single instance only.
- Render does not document its hop count. The first deployment used `2`, and
  failed logins from one address were spread over several counters, which points
  to a proxy address being counted. The value is now `3`. To check it, send a few failed logins,
  each with a different `X-Forwarded-For`: `X-RateLimit-Remaining` must keep
  going down (otherwise lower the value). Then try once from another network:
  it must start from the full limit (otherwise raise it).
