import react, { reactCompilerPreset } from "@vitejs/plugin-react";
import babel from "@rolldown/plugin-babel";
import { defineConfig, loadEnv } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { VitePWA } from "vite-plugin-pwa";
import path from "path";

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const port = Number(env.VITE_PORT) || 5173;
  return {
    server: {
      port,
      strictPort: true,
      host: true,
    },
    plugins: [
      react(),
      babel({ presets: [reactCompilerPreset()] }),
      tailwindcss(),
      VitePWA({
        // Our own worker (`src/sw.ts`) with Workbox's precache inside it.
        strategies: "injectManifest",
        srcDir: "src",
        filename: "sw.ts",
        // A new version waits for the page to ask for it; see `registerServiceWorker`.
        registerType: "prompt",
        manifest: {
          name: "POS System",
          short_name: "POS",
          start_url: "/",
          display: "standalone",
          background_color: "#ffffff",
          theme_color: "#ffffff",
          icons: [
            {
              src: "/favicon.svg",
              sizes: "any",
              type: "image/svg+xml",
              purpose: "any",
            },
          ],
        },
        injectManifest: {
          // The locales are fetched at run time, so the build does not see them.
          globPatterns: ["**/*.{js,css,html,svg}", "locales/**/*.json"],
        },
      }),
    ],
    resolve: {
      alias: {
        "@": path.resolve(import.meta.dirname, "./src"),
      },
    },
  };
});
