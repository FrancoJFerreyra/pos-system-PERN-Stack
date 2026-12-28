import type { Appearance } from "@stripe/stripe-js";

/** Converts any CSS color, such as the theme's `oklch()`, to `rgb()`. */
const toRgb = (color: string) => {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return undefined;
  context.fillStyle = color;
  context.fillRect(0, 0, 1, 1);
  const [red, green, blue] = context.getImageData(0, 0, 1, 1).data;
  return `rgb(${red}, ${green}, ${blue})`;
};

/** Drops the colors that could not be read, so Stripe keeps its own. */
const defined = (values: Record<string, string | undefined>) =>
  Object.fromEntries(
    Object.entries(values).filter(
      (entry): entry is [string, string] => entry[1] !== undefined,
    ),
  );

/**
 * The app's look for the Payment Element. Its fields live in Stripe's iframe,
 * out of reach of our CSS, so the theme is read here and handed over.
 */
export const getCardAppearance = (): Appearance => {
  const theme = getComputedStyle(document.documentElement);
  const color = (token: string) => {
    const value = theme.getPropertyValue(token).trim();
    return value ? toRgb(value) : undefined;
  };
  const primary = color("--ui-primary");
  const input = color("--input");

  return {
    theme: "night",
    variables: defined({
      colorPrimary: primary,
      colorBackground: color("--card"),
      colorText: color("--foreground"),
      colorTextSecondary: color("--muted-foreground"),
      colorTextPlaceholder: color("--muted-foreground"),
      colorDanger: color("--error"),
      fontFamily: "ui-sans-serif, system-ui, sans-serif",
      borderRadius: "12px",
    }),
    rules: {
      // Same shape as `.input-field` in `css/components.css`.
      ".Input": {
        ...defined({ backgroundColor: input, borderColor: input }),
        borderWidth: "2px",
        boxShadow: "none",
        padding: "8px 12px",
      },
      ".Input:focus": {
        ...defined({ borderColor: primary }),
        boxShadow: "none",
        outline: "none",
      },
      ".Input--invalid": {
        ...defined({ borderColor: color("--error") }),
        boxShadow: "none",
      },
    },
  };
};
