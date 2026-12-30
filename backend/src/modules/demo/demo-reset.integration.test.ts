import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { prisma } from "@/lib/prisma.js";
import { resetDatabase } from "../../../tests/reset-database.js";
import { createUser } from "../../../tests/users.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";
import { startDemoReset } from "./demo-reset.js";

const HOUR = 60 * 60 * 1000;
const reset = vi.fn(async () => {});

const seed = () =>
  Promise.all(DEMO_ACCOUNTS.map(({ username }) => createUser(username)));

const startIn = async (hours: number) => {
  const timer = await startDemoReset({
    reset,
    now: () => new Date(Date.now() + hours * HOUR),
  });
  clearInterval(timer);
};

describe("demo reset staleness", () => {
  beforeEach(async () => {
    await resetDatabase();
    reset.mockClear();
    vi.stubEnv("DEMO_MODE", "true");
  });
  afterEach(() => vi.unstubAllEnvs());
  afterAll(() => prisma.$disconnect());

  it("is stale on a database that was never seeded", async () => {
    await startIn(0);

    expect(reset).toHaveBeenCalledTimes(1);
  });

  it("is fresh right after the demo accounts are created", async () => {
    await seed();

    await startIn(23);

    expect(reset).not.toHaveBeenCalled();
  });

  it("is stale a day after the demo accounts were created", async () => {
    await seed();

    await startIn(25);

    expect(reset).toHaveBeenCalledTimes(1);
  });
});
