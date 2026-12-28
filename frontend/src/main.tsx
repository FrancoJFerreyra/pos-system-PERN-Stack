import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "../i18next";
import { ThemeProvider } from "./shared/contexts/ThemeProvider.tsx";
import { RouterProvider } from "react-router/dom";
import router from "./router.tsx";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { queryClient } from "./shared/lib/queryClient";
import {
  CACHE_MAX_AGE,
  isOfflineCatalogQuery,
  queryCachePersister,
} from "./shared/lib/queryPersister";
import i18n from "i18next";
import { toast, Toaster } from "sonner";
import { registerServiceWorker } from "./shared/lib/registerServiceWorker";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={{
        persister: queryCachePersister,
        maxAge: CACHE_MAX_AGE,
        dehydrateOptions: { shouldDehydrateQuery: isOfflineCatalogQuery },
      }}
    >
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
      <Toaster position="top-right" richColors />
    </PersistQueryClientProvider>
  </StrictMode>,
);

registerServiceWorker((applyUpdate) =>
  toast(i18n.t("common:update.message"), {
    duration: Infinity,
    action: { label: i18n.t("common:update.reload"), onClick: applyUpdate },
  }),
);
