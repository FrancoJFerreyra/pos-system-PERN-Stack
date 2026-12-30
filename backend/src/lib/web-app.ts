import path from "node:path";
import express, { Router } from "express";
import { ResourceNotFoundError } from "@/lib/errors.js";

const ONE_YEAR_SECONDS = 365 * 24 * 60 * 60;

/**
 * Serves the built web app from the API's own origin, which the SameSite
 * refresh cookie needs. Mount it after the API routes.
 */
export const serveWebApp = (dir: string) => {
  const root = path.resolve(dir);
  const assets = path.join(root, "assets") + path.sep;
  const router = Router();

  // Without this an unknown endpoint would answer with the app's HTML.
  router.use("/api", (req, _res, next) => {
    next(new ResourceNotFoundError("route", { path: req.originalUrl }));
  });

  router.use(
    express.static(root, {
      redirect: false,
      setHeaders: (res, file) => {
        // Vite hashes the names under /assets. Everything else keeps its name
        // across deploys, and a stale worker or page would keep the old app.
        res.setHeader(
          "Cache-Control",
          file.startsWith(assets)
            ? `public, max-age=${ONE_YEAR_SECONDS}, immutable`
            : "no-cache",
        );
      },
    }),
  );

  router.use((req, res, next) => {
    // A path with an extension is a missing file, not a page of the app.
    const isPage =
      (req.method === "GET" || req.method === "HEAD") &&
      !path.extname(req.path) &&
      req.accepts("html");
    if (!isPage) return next();
    res.sendFile("index.html", {
      root,
      cacheControl: false,
      headers: { "Cache-Control": "no-cache" },
    });
  });

  return router;
};
