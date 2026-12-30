import { tv } from "tailwind-variants";

export const demoAccounts = tv({
  slots: {
    root: "flex w-full max-w-sm flex-col gap-3 text-center text-sm",
    title: "text-base font-semibold",
    account: "flex-col gap-1",
    credentials: "text-xs font-normal break-all",
    note: "text-xs",
  },
});
