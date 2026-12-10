import type { Role } from "@/shared/types/auth";
import type { EntityDefault } from "@/shared/types/api";

export type User = EntityDefault & {
  username: string;
  email: string;
  name: string;
  lastname: string;
  role: Role;
  blocked: boolean;
  /** The card number itself is never sent back. */
  hasCard: boolean;
};
