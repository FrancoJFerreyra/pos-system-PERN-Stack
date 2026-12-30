/** A published account of the public demo. */
export type DemoAccount = {
  username: string;
  password: string;
  role: "MANAGER" | "CASHIER";
};

/** What `GET /api/demo` answers. */
export type DemoInfo = {
  enabled: boolean;
  accounts: DemoAccount[];
};
