# ADR 0011: The app shell is precached by a service worker

Status: accepted (2026-12-28)

## Context

Sales can be charged offline (ADR 0010) and the catalogue and the open register
are kept on the device. None of that helps if the browser cannot load the app
itself once the network is gone.

## Decision

- A service worker (`frontend/src/sw.ts`, built with `vite-plugin-pwa` in
  `injectManifest` mode) precaches the built files and the locales with Workbox.
  The precache list, with hashes, is generated on every build.
- Any page address is answered with `index.html`, so reloading or opening a deep
  link works without a network. `/api/*` is never answered by the worker: data
  offline comes from the persisted query cache, not from HTTP caching.
- A new version waits until the user accepts it from a toast. A reload would
  drop the sale in progress, so it is never forced.
- nginx serves `sw.js` and `manifest.webmanifest` with `Cache-Control: no-cache`,
  so a stale worker cannot hold an old app in place.

## Consequences

- The first visit needs a connection; the worker is active from the second load.
- Deploying a release changes the precache; users get it after accepting the
  toast, and the old caches are removed when the new worker activates.
- Locales are listed in the build glob: a new namespace under `public/locales`
  is precached without further changes.
- Verified in a real browser against `vite preview`; the production nginx image
  has not been exercised.
