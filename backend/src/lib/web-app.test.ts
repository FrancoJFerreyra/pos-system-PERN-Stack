import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import type { Express } from "express";
import request from "supertest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

const INDEX = "<!doctype html><title>web app</title>";

describe("web app served by the API", () => {
  let dir: string;
  let app: Express;
  let apiOnly: Express;

  const loadApp = async () => {
    vi.resetModules();
    return (await import("../app.js")).app;
  };

  beforeAll(async () => {
    dir = await mkdtemp(path.join(tmpdir(), "web-dist-"));
    await mkdir(path.join(dir, "assets"));
    await writeFile(path.join(dir, "index.html"), INDEX);
    await writeFile(path.join(dir, "sw.js"), "// worker");
    await writeFile(path.join(dir, "manifest.webmanifest"), "{}");
    await writeFile(path.join(dir, "assets", "index-abc123.js"), "// app");

    vi.stubEnv("WEB_DIST_DIR", "");
    vi.stubEnv("TRUST_PROXY_HOPS", "");
    apiOnly = await loadApp();
    vi.stubEnv("WEB_DIST_DIR", dir);
    vi.stubEnv("TRUST_PROXY_HOPS", "2");
    app = await loadApp();
  });

  afterAll(async () => {
    vi.unstubAllEnvs();
    await rm(dir, { recursive: true, force: true });
  });

  it.each(["/", "/login", "/products/update/7"])(
    "answers %s with the app",
    async (url) => {
      const response = await request(app).get(url);

      expect(response.status).toBe(200);
      expect(response.text).toBe(INDEX);
    },
  );

  it.each(["/api", "/api/nope", "/api/demo/nope"])(
    "answers unknown %s with a JSON 404",
    async (url) => {
      const response = await request(app).get(url);

      expect(response.status).toBe(404);
      expect(response.body.name).toBe("ResourceNotFoundError");
    },
  );

  it("still serves the API", async () => {
    const response = await request(app).get("/api/demo");

    expect(response.status).toBe(200);
    expect(response.type).toBe("application/json");
  });

  it("does not answer a missing file with the app", async () => {
    const response = await request(app).get("/assets/index-gone.js");

    expect(response.status).toBe(404);
    expect(response.text).not.toBe(INDEX);
  });

  it.each(["/sw.js", "/manifest.webmanifest", "/", "/login"])(
    "makes the browser revalidate %s",
    async (url) => {
      const response = await request(app).get(url);

      expect(response.headers["cache-control"]).toBe("no-cache");
    },
  );

  it("caches hashed assets for good", async () => {
    const response = await request(app).get("/assets/index-abc123.js");

    expect(response.headers["cache-control"]).toBe(
      "public, max-age=31536000, immutable",
    );
  });

  it("trusts the configured number of proxies", () => {
    expect(app.get("trust proxy")).toBe(2);
    expect(apiOnly.get("trust proxy")).toBe(0);
  });

  it("serves no web app without WEB_DIST_DIR", async () => {
    const page = await request(apiOnly).get("/login");
    const unknown = await request(apiOnly).get("/api/nope");

    expect(page.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(unknown.type).toBe("text/html");
  });
});
