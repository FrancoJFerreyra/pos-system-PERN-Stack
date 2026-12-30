import { tv } from "tailwind-variants";

export const iconToggleGroup = tv({
  slots: {
    root: "flex gap-1 rounded-2xl border-2 border-card-border p-1",
    item: [
      "flex size-9 cursor-pointer items-center justify-center rounded-xl",
      "transition-colors hover:bg-ui-primary/10",
      "outline-none focus-visible:ring-2 focus-visible:ring-ring",
      "data-[state=on]:bg-ui-primary data-[state=on]:text-ui-primary-foreground",
    ],
  },
});
