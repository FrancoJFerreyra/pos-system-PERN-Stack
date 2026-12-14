import { tv } from "tailwind-variants";

export const datePicker = tv({
  slots: {
    root: "flex w-full flex-col gap-1",
    control: "relative w-full",
    actions: "absolute inset-y-0 right-0 flex items-center gap-1 pr-3",
    iconButton:
      "cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground",
    positioner: "z-50",
    content:
      "w-72 rounded-xl border-2 border-input bg-ui-surface p-3 shadow-lg outline-none",
    header: "mb-2 flex items-center justify-between",
    viewTrigger:
      "cursor-pointer rounded-lg px-2 py-1 font-semibold hover:bg-ui-primary/30",
    table: "w-full border-collapse text-center text-sm",
    weekDay: "py-1 font-medium text-muted-foreground",
    cell: [
      "flex h-9 w-full cursor-pointer items-center justify-center rounded-lg",
      "hover:bg-ui-primary/30 data-[focus]:ring-2 data-[focus]:ring-ui-primary",
      "data-[today]:font-bold data-[today]:underline data-[outside-range]:opacity-40",
      "data-[selected]:bg-ui-primary data-[selected]:text-ui-primary-foreground",
    ],
  },
});
