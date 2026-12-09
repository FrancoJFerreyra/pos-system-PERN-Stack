import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "../i18next";
import { ThemeProvider } from "./shared/contexts/ThemeProvider.tsx";
import { RouterProvider } from "react-router/dom";
import router from "./router.tsx";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./shared/lib/queryClient";
import { Toaster } from "sonner";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <RouterProvider router={router} />
      </ThemeProvider>
      <Toaster position="top-right" richColors />
    </QueryClientProvider>
  </StrictMode>,
);
