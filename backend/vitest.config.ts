import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";
import { getTestDatabaseUrl } from "./tests/test-database.js";

const alias = [
  {
    find: /^@\//,
    replacement: fileURLToPath(new URL("./src/", import.meta.url)),
  },
];

export default defineConfig({
  test: {
    // Integration files share one database, so files must not run concurrently.
    // (Vitest only honours this option at the root, not per project.)
    fileParallelism: false,
    projects: [
      {
        resolve: { alias },
        test: {
          name: "unit",
          include: ["src/**/*.test.ts"],
          exclude: ["src/**/*.integration.test.ts"],
        },
      },
      {
        resolve: { alias },
        test: {
          name: "integration",
          include: ["src/**/*.integration.test.ts"],
          globalSetup: ["tests/global-setup.ts"],
          env: {
            DATABASE_URL: getTestDatabaseUrl(),
            JWT_SECRET: "integration-tests-secret-at-least-32-chars",
            COOKIE_SECURE: "true",
            CARD_REF_SECRET: "integration-tests-card-secret-32-chars",
          },
        },
      },
    ],
  },
});
