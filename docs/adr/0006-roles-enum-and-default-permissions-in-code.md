# ADR 0006: Roles are an enum; default permissions live in code

Status: accepted (2026-12-07)

## Context

The system needs three kinds of user and a way for an admin to decide which
screens the others can use. A full role system (a `Role` table, custom roles,
role-to-user assignment) is a lot of machinery for a single-register POS.

## Decision

- `Role` is a database enum: `CASHIER`, `MANAGER`, `ADMIN`. There is no `Role`
  entity and no custom roles.
- Permissions are `<resource>:view|manage` over `products`, `categories`,
  `orders` and `cash`. `manage` implies `view`.
- Default permissions per role are constants in code
  (`permission.catalog.ts`). A `role_permissions` row exists only after an admin
  changes that role; without a row the defaults apply.
- `ADMIN` always has every permission and cannot be edited (403).
- Permissions are read on every request, not stored in the token.

## Consequences

- Adding a role is a code change and a migration, not data. That is the accepted
  price for the simplicity.
- Changing the defaults in code affects every role that has no stored row, and
  none that has one.
- Names that no longer exist in the catalog are dropped when read.
- An admin's change applies on the next request of every user of that role.
- The cost is one extra read per request; it is acceptable at this scale.
- Business routes are protected by these permissions. The frontend also hides
  what a role may not use ([ADR 0007](0007-ui-permissions-and-card-assignment.md)),
  but the backend is the only enforcement.
