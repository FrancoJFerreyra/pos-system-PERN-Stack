import { useEffect } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet } from "react-router";
import { useAuthStore } from "../store/auth.store";

/** Renders its child routes only for a signed-in user. */
const RequireAuth = () => {
  const { t } = useTranslation("common");
  const status = useAuthStore((state) => state.status);
  const restore = useAuthStore((state) => state.restore);

  // Concurrent calls (StrictMode runs effects twice) share one refresh request.
  useEffect(() => {
    if (status === "loading") void restore();
  }, [status, restore]);

  if (status === "loading") {
    return (
      <div
        role="status"
        className="flex h-screen items-center justify-center gap-2"
      >
        <Loader2 className="size-5 animate-spin" />
        {t("loading")}
      </div>
    );
  }

  return status === "authenticated" ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace />
  );
};

export default RequireAuth;
