import { Navigate, Outlet } from "react-router";
import type { Permission } from "@/shared/types/auth";
import { useCan } from "../hooks/useCan";

type Props = {
  permissions: Permission[];
};

/** Renders its child routes only with these permissions; else goes home. */
const RequirePermission = ({ permissions }: Props) => {
  const allowed = useCan(...permissions);
  return allowed ? <Outlet /> : <Navigate to="/" replace />;
};

export default RequirePermission;
