import { tv } from "tailwind-variants";

export const pagination = tv({
  slots: {
    root: "flex flex-wrap items-center justify-center gap-2",
    item: [
      "flex size-10 items-center justify-center rounded-xl",
      "border-2 border-card-border text-sm font-semibold",
      "transition-colors hover:bg-ui-primary/10",
      "outline-none focus-visible:border-ui-primary",
      "aria-[current=page]:border-ui-primary aria-[current=page]:bg-ui-primary aria-[current=page]:text-ui-primary-foreground",
      "disabled:pointer-events-none disabled:opacity-40",
    ],
    ellipsis: "flex w-6 justify-center",
  },
});
