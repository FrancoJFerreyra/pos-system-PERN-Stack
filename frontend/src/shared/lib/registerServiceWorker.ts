import { registerSW } from "virtual:pwa-register";

/**
 * Registers the worker that keeps the app available without a network. When a
 * new version is ready it does not replace the running one by itself: the page
 * decides when, because a reload would drop the sale being made.
 */
export const registerServiceWorker = (
  onUpdateReady: (apply: () => void) => void,
) => {
  const update = registerSW({
    onNeedRefresh: () => onUpdateReady(() => void update(true)),
  });
};
