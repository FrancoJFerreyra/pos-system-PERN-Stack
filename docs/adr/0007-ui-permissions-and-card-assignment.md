# ADR 0007: The UI mirrors permissions; the API enforces them

Status: accepted (2026-12-10)

## Context

The API already rejects what a role may not do (ADR 0006). The web app still
showed every screen to everyone, so users reached actions that could only fail.
Admins also needed a way to give an employee a card without exposing its number.

## Decision

- Navigation, routes and write controls are filtered with the `permissions` of
  the signed-in user. A control without permission is hidden, not disabled.
- A view that reads another resource also requires that permission: the product
  form needs `categories:view`. `modules/auth/viewPermissions.ts` declares what
  each view needs.
- Opening a forbidden URL redirects to the dashboard; there is no "access
  denied" screen.
- The users and permissions screens depend on the `ADMIN` role, like their
  endpoints.
- A card is assigned by passing it through the reader in the user form. The
  number is never typed or displayed.
- The permission matrix is saved one role at a time with an explicit button.

## Consequences

- The filtering is usability only; it protects nothing by itself.
- The UI reads the permissions it got at login or refresh, so an admin's change
  shows up within 15 minutes while the API applies it at once. Until then a user
  can see a control that now answers 403.
- Assigning a card needs a reader on the admin's terminal.
