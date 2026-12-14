import { tv } from "tailwind-variants";

export const select = tv({
  slots: {
    root: "flex w-full flex-col gap-1",
    trigger:
      "flex w-full items-center justify-between gap-2 text-left cursor-pointer",
    positioner: "z-50",
    content:
      "max-h-60 w-(--reference-width) overflow-y-auto rounded-xl border-2 border-input bg-ui-surface p-1 shadow-lg outline-none",
    item: "flex cursor-pointer items-center justify-between rounded-lg px-3 py-2 data-[highlighted]:bg-ui-primary/30",
  },
});
