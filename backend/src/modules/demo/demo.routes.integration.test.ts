import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { app } from "@/app.js";
import { DEMO_ACCOUNTS } from "./demo-accounts.js";

describe("GET /api/demo", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("publishes the demo accounts, without a session, in demo mode", async () => {
    vi.stubEnv("DEMO_MODE", "true");

    const response = await request(app).get("/api/demo").expect(200);

    expect(response.body).toEqual({
      data: {
        enabled: true,
        accounts: DEMO_ACCOUNTS.map(({ username, password, role }) => ({
          username,
          password,
          role,
        })),
      },
    });
  });

  it("publishes nothing outside demo mode", async () => {
    vi.stubEnv("DEMO_MODE", "false");

    const response = await request(app).get("/api/demo").expect(200);

    expect(response.body).toEqual({ data: { enabled: false, accounts: [] } });
  });
});
