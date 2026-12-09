import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { app } from "@/app.js";

const allowed = "http://localhost:5173";

const preflight = (origin: string) =>
  request(app)
    .options("/api/auth/refresh")
    .set("Origin", origin)
    .set("Access-Control-Request-Method", "POST");

describe("CORS", () => {
  const previous = process.env.CORS_ORIGINS;

  beforeEach(() => {
    process.env.CORS_ORIGINS = `${allowed}, http://localhost`;
  });

  afterEach(() => {
    if (previous === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = previous;
  });

  it("echoes a listed origin and allows credentials", async () => {
    const response = await preflight(allowed);

    expect(response.headers["access-control-allow-origin"]).toBe(allowed);
    expect(response.headers["access-control-allow-credentials"]).toBe("true");
  });

  it("accepts every origin of the comma-separated list", async () => {
    const response = await preflight("http://localhost");

    expect(response.headers["access-control-allow-origin"]).toBe(
      "http://localhost",
    );
  });

  it("sends no CORS headers to an origin that is not listed", async () => {
    const response = await preflight("http://evil.example");

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
    expect(
      response.headers["access-control-allow-credentials"],
    ).toBeUndefined();
  });

  it("allows no cross-origin caller when the variable is unset", async () => {
    delete process.env.CORS_ORIGINS;

    const response = await preflight(allowed);

    expect(response.headers["access-control-allow-origin"]).toBeUndefined();
  });

  it("still answers requests that carry no Origin header", async () => {
    const response = await request(app).get("/api/products");

    expect(response.status).toBe(401);
  });
});
