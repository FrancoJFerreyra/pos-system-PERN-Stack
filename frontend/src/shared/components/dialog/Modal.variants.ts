import { tv } from "tailwind-variants";

export const modal = tv({
  slots: {
    backdrop: "fixed inset-0 bg-black/60",
    positioner: "fixed inset-0 flex items-center justify-center p-4",
    content: "w-full max-w-md",
    title: "text-xl font-semibold",
  },
});
