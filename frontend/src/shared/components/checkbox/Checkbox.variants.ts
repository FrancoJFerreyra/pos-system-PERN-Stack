import { tv } from "tailwind-variants";

export const checkbox = tv({
  slots: {
    root: "inline-flex items-center gap-2 cursor-pointer data-[disabled]:cursor-not-allowed data-[disabled]:opacity-60",
    control:
      "flex size-4 items-center justify-center rounded border-2 border-input bg-ui-surface data-[state=checked]:border-ui-primary data-[state=checked]:bg-ui-primary data-[focus-visible]:outline-2 data-[focus-visible]:outline-offset-2 data-[focus-visible]:outline-ui-primary",
    indicator: "size-3 text-ui-primary-foreground",
  },
});
