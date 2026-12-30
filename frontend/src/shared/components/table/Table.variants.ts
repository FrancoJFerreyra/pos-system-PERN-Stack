import { tv } from "tailwind-variants";

export const table = tv({
  slots: {
    root: "w-full overflow-x-auto rounded-md bg-card shadow-lg shadow-black/30",
    table: "w-full border-collapse text-left transition-opacity",
    header: "border-b-2 border-card-border",
    headerCell: "whitespace-nowrap px-4 py-3 text-sm font-semibold",
    row: [
      "border-b border-card-border last:border-b-0",
      "has-focus-visible:bg-ui-primary/20",
    ],
    cell: "px-4 py-3",
  },
  variants: {
    align: {
      start: { headerCell: "text-left", cell: "text-left" },
      end: { headerCell: "text-right", cell: "text-right" },
    },
    clickable: {
      true: { row: "cursor-pointer hover:bg-ui-primary/10" },
    },
    busy: {
      true: { table: "opacity-60" },
    },
  },
  defaultVariants: {
    align: "start",
  },
});

export type TableAlign = keyof typeof table.variants.align;
