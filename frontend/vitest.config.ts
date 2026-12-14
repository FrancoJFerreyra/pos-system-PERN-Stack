import { defineConfig, mergeConfig } from "vitest/config";
import viteConfig from "./vite.config.ts";

// Tests run through the app's own Vite config, so they exercise the code the
// React Compiler produces.
export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: {
      environment: "jsdom",
      setupFiles: "./src/test/setup.ts",
      restoreMocks: true,
      // Day ranges depend on the local zone; one with DST keeps them honest.
      env: { TZ: "Europe/Madrid" },
    },
  }),
);
