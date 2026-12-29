import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { userService } from "@/modules/users/user.service.js";
import { startDemoReset } from "./demo-reset.js";

// The real modules need a database; only the lookup and the reset matter here.
vi.mock("@/modules/users/user.service.js", () => ({
  userService: { findByUsername: vi.fn() },
}));
vi.mock("./demo-seed.js", () => ({ resetDemoData: vi.fn() }));

const HOUR = 60 * 60 * 1000;
const NOW = new Date("2026-01-10T12:00:00Z");
const findByUsername = vi.mocked(userService.findByUsername);

const seededAt = (createdAt: Date | null) =>
  findByUsername.mockResolvedValue(
    (createdAt && { createdAt }) as Awaited<
      ReturnType<typeof userService.findByUsername>
    >,
  );
const ago = (hours: number) => new Date(NOW.getTime() - hours * HOUR);

describe("startDemoReset", () => {
  const reset = vi.fn(async () => {});
  const start = () => startDemoReset({ reset, now: () => new Date() });

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
    vi.stubEnv("DEMO_MODE", "true");
    vi.spyOn(console, "error").mockImplementation(() => {});
    reset.mockReset().mockResolvedValue(undefined);
    seededAt(ago(1));
  });

  afterEach(() => {
    vi.clearAllTimers();
    vi.useRealTimers();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    findByUsername.mockReset();
  });

  it("does nothing outside demo mode, now or later", async () => {
    vi.stubEnv("DEMO_MODE", "false");
    seededAt(null);

    await start();
    await vi.advanceTimersByTimeAsync(48 * HOUR);

    expect(reset).not.toHaveBeenCalled();
    expect(findByUsername).not.toHaveBeenCalled();
  });

  it("resets before returning when never seeded", async () => {
    seededAt(null);
    let finished = false;
    reset.mockImplementation(async () => {
      await Promise.resolve();
      finished = true;
    });

    await start();

    expect(finished).toBe(true);
    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("resets when a single demo account is missing", async () => {
    findByUsername.mockResolvedValueOnce(null);

    await start();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("resets data older than 24 hours", async () => {
    seededAt(ago(25));

    await start();

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("keeps fresh data until it turns stale", async () => {
    seededAt(ago(22));

    await start();
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(reset).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(2 * HOUR);
    expect(reset).toHaveBeenCalled();
  });

  it("logs a failed reset and tries again later", async () => {
    seededAt(null);
    reset.mockRejectedValueOnce(new Error("refused"));

    await expect(start()).resolves.not.toThrow();
    expect(console.error).toHaveBeenCalledWith(
      "Demo reset failed:",
      expect.any(Error),
    );

    await vi.advanceTimersByTimeAsync(HOUR);
    expect(reset).toHaveBeenCalledTimes(2);
  });

  it("survives a failing staleness lookup", async () => {
    findByUsername.mockRejectedValue(new Error("no database"));

    await expect(start()).resolves.not.toThrow();

    expect(reset).not.toHaveBeenCalled();
    expect(console.error).toHaveBeenCalled();
  });

  it("never overlaps itself", async () => {
    await start();
    seededAt(null);
    let finish = () => {};
    reset.mockImplementation(
      () => new Promise<void>((resolve) => (finish = resolve)),
    );

    await vi.advanceTimersByTimeAsync(3 * HOUR);
    expect(reset).toHaveBeenCalledTimes(1);

    finish();
    await vi.advanceTimersByTimeAsync(HOUR);
    expect(reset).toHaveBeenCalledTimes(2);
  });

  it("does not keep the process alive", async () => {
    vi.useRealTimers();

    const timer = await start();

    expect(timer?.hasRef()).toBe(false);
    clearInterval(timer);
  });
});
