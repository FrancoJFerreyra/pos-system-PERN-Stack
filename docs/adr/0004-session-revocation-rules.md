# ADR 0004: Session revocation and when a session ends

Status: accepted (2026-12-09)

## Context

Sessions are a chain of single-use refresh tokens that share a `sessionId`
(see [architecture](../architecture.md#4-authentication-and-sessions)). Several
events can make a session untrustworthy, and the client needs a clear rule for
when a failure means "signed out" and when it only means "try again".

## Decision

Server side, a whole session is revoked when:

- a refresh token that was already used is presented again (reuse means two
  copies exist and one may be stolen), or two requests race to use the same
  token and one loses;
- the user logs out;
- an admin blocks, deletes or changes the role of the user, or resets their
  password;
- an admin replaces or removes the user's card (a first card revokes nothing);
- the user changes their own password, which revokes their **other** sessions
  and keeps the current one.

Client side, only a `401` from the refresh endpoint ends the session (clears the
access token, the cart and the query cache). A network failure or a 5xx keeps the
session and the cart and lets the caller retry later.

## Consequences

- A stolen refresh token stops working as soon as either party uses it a second
  time; the legitimate user is signed out and logs in again.
- There is no grace window for a refresh whose response was lost: the retry
  looks like reuse. Tabs are covered by `navigator.locks`; a flaky network is the
  accepted cost.
- Reuse is not logged yet, so suspected theft leaves no audit trail.
- A card is a credential: whoever holds a replaced or lost card must not stay
  logged in, which is why changing a card revokes sessions.
- On page load, `restore()` still treats any refresh failure as anonymous. This
  is a known gap to revisit with offline support.
