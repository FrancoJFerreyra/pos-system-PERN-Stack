import { isDemoMode } from "@/lib/demo-mode.js";
import { userService } from "../users/user.service.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";
import { resetDemoData } from "./demo-seed.js";

const MAX_DATA_AGE_MS = 24 * 60 * 60 * 1000;
const CHECK_INTERVAL_MS = 60 * 60 * 1000;

type Options = {
  reset?: () => Promise<void>;
  now?: () => Date;
};

/** A reset recreates the demo accounts, so their age is the data's age. */
async function isStale(now: Date) {
  const accounts = await Promise.all(
    DEMO_ACCOUNTS.map(({ username }) => userService.findByUsername(username)),
  );
  return accounts.some(
    (user) =>
      !user || now.getTime() - user.createdAt.getTime() > MAX_DATA_AGE_MS,
  );
}

/**
 * Keeps the public demo fresh: resolves once stale data has been replaced, then
 * checks again periodically. Checking the age, not the clock time, covers a
 * host that sleeps when idle and so misses scheduled jobs.
 */
export async function startDemoReset({
  reset = resetDemoData,
  now = () => new Date(),
}: Options = {}) {
  if (!isDemoMode()) return;

  let running = false;
  const resetIfStale = async () => {
    if (running) return;
    running = true;
    try {
      if (await isStale(now())) await reset();
    } catch (error) {
      // The shop keeps serving what it has; the next check tries again.
      console.error("Demo reset failed:", error);
    } finally {
      running = false;
    }
  };

  await resetIfStale();
  return setInterval(resetIfStale, CHECK_INTERVAL_MS).unref();
}
