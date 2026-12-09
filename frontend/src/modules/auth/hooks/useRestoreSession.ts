import { useEffect } from "react";
import { useAuthStore } from "../store/auth.store";

/** Tries the refresh cookie once while the session state is unknown. */
export const useRestoreSession = () => {
  const status = useAuthStore((state) => state.status);
  const restore = useAuthStore((state) => state.restore);

  // Concurrent calls (StrictMode runs effects twice) share one refresh request.
  useEffect(() => {
    if (status === "loading") void restore();
  }, [status, restore]);

  return status;
};
