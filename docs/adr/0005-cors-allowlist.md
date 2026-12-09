# ADR 0005: CORS allowlist instead of a same-origin proxy

Status: accepted (2026-12-09)

## Context

The refresh token is an `httpOnly` cookie sent with `credentials`. A browser
refuses credentialed responses from `Access-Control-Allow-Origin: *`, and the
API previously answered with a wildcard. The web app and the API run on
different origins in development (`:5173` and `:3000`), so the cookie needs
explicit CORS support. The alternative was a same-origin proxy so that no CORS
is needed.

## Decision

`CORS_ORIGINS` holds a comma-separated list of allowed origins. The `cors`
middleware reads it on every request and allows an origin only if it is in the
list, with `credentials: true`. Unset means no cross-origin caller is accepted.

## Consequences

- Each deployment must list its web origin (`http://localhost:5173` in
  development, `http://localhost` in the production compose file).
- Reading the variable per request lets tests and environments change it
  without rebuilding the app.
- A request from an unlisted origin gets no CORS headers, so the browser blocks
  the response. A preflight from a foreign origin answers 401 without CORS
  headers; this is harmless.
- A same-origin proxy would remove the setting but adds a moving part to every
  environment. It can replace this later without changing the API.
