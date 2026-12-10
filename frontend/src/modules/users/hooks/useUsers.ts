import { useResource } from "@/shared/hooks/useResource";
import type { User } from "../types/user";

const USERS_RESOURCE = "users" as const;

export const useUsers = (options?: Parameters<typeof useResource<User>>[1]) =>
  useResource<User>(USERS_RESOURCE, options);

/** An admin sets someone else's password: `PUT /users/:id/password`. */
export const useResetPassword = (
  id: number,
  options?: Parameters<typeof useResource<null>>[1],
) =>
  useResource<null>(`${USERS_RESOURCE}/${id}`, options).useUpdate("password");
