import { Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navigate, Outlet } from "react-router";
import { useRestoreSession } from "../hooks/useRestoreSession";

/** Renders its child routes only for a signed-in user. */
const RequireAuth = () => {
  const { t } = useTranslation("common");
  const status = useRestoreSession();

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
