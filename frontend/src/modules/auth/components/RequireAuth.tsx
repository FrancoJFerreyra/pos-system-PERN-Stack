import { Navigate, Outlet } from "react-router";
import Loader from "@/shared/components/loader/Loader";
import { useRestoreSession } from "../hooks/useRestoreSession";

/** Renders its child routes only for a signed-in user. */
const RequireAuth = () => {
  const status = useRestoreSession();

  if (status === "loading") {
    return <Loader className="h-screen" />;
  }

  return status === "authenticated" ? (
    <Outlet />
  ) : (
    <Navigate to="/login" replace />
  );
};

export default RequireAuth;
