/**
 * The accounts anyone may use in the public demo. Their passwords are public on
 * purpose; no admin is listed, so visitors cannot manage users or permissions.
 */
export const DEMO_ACCOUNTS = [
  {
    username: "demo-manager",
    password: "demo-manager-123",
    email: "demo-manager@example.com",
    name: "Marta",
    lastname: "Vidal",
    role: "MANAGER",
  },
  {
    username: "demo-cashier",
    password: "demo-cashier-123",
    email: "demo-cashier@example.com",
    name: "Diego",
    lastname: "Santos",
    role: "CASHIER",
  },
] as const;
