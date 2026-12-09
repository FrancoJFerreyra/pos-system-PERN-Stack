export type Role = "CASHIER" | "MANAGER" | "ADMIN";

export interface AuthUser {
  id: number;
  username: string;
  email: string;
  name: string;
  lastname: string;
  role: Role;
  permissions: string[];
}

/** What login, card login and refresh answer inside the `{ data }` envelope. */
export interface AuthSession {
  accessToken: string;
  user: AuthUser;
}
