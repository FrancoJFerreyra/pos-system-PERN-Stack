import type { Permission } from "@/shared/types/auth";
import { useAuthStore } from "../store/auth.store";

/**
 * Whether the signed-in user holds every given permission. It only decides what
 * to show: the API enforces permissions on its own.
 */
export const useCan = (...required: Permission[]) =>
  useAuthStore((state) =>
    required.every((permission) =>
      state.user?.permissions.includes(permission),
    ),
  );
