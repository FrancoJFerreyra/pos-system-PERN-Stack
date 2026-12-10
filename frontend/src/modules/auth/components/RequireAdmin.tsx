import { Navigate, Outlet } from "react-router";
import { useAuthStore } from "../store/auth.store";

/** Renders its child routes only for an admin; else goes home. */
const RequireAdmin = () => {
  const isAdmin = useAuthStore((state) => state.user?.role === "ADMIN");
  return isAdmin ? <Outlet /> : <Navigate to="/" replace />;
};

export default RequireAdmin;
