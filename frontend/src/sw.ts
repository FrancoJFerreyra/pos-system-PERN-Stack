import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
  type PrecacheEntry,
} from "workbox-precaching";
import { NavigationRoute, registerRoute } from "workbox-routing";

// The app compiles with the DOM types, which clash with the worker ones, so
// the few members of the worker scope used here are declared by hand.
type WorkerScope = {
  __WB_MANIFEST: (string | PrecacheEntry)[];
  skipWaiting: () => Promise<void>;
  addEventListener: (
    type: "message",
    listener: (event: { data?: { type?: string } }) => void,
  ) => void;
};
// The build looks for the literal `self.__WB_MANIFEST` to fill in the file list.
declare const self: WorkerScope;

// The built files and the locales, listed with their hashes at build time.
precacheAndRoute(self.__WB_MANIFEST);
// Drops what an older version of the worker precached.
cleanupOutdatedCaches();

// Any page address is answered with the app, so a reload works without a
// network. The API is never part of this: its answers are not the app's.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/api\//],
  }),
);

// A new worker waits until the page asks it to take over, so a sale in
// progress is never interrupted by a reload nobody asked for.
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") void self.skipWaiting();
});
