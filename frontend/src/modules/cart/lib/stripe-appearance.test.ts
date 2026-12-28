import { afterEach, describe, expect, it, vi } from "vitest";
import { getCardAppearance } from "./stripe-appearance";

const stubCanvas = (pixel: number[]) => {
  const context = {
    fillStyle: "",
    fillRect: vi.fn(),
    getImageData: () => ({ data: Uint8ClampedArray.from(pixel) }),
  };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as unknown as ReturnType<HTMLCanvasElement["getContext"]>,
  );
  return context;
};

describe("getCardAppearance", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.documentElement.removeAttribute("style");
  });

  it("hands Stripe the theme colors as rgb, which it can read", () => {
    document.documentElement.style.setProperty(
      "--ui-primary",
      "oklch(0.585 0.135 254)",
    );
    const context = stubCanvas([68, 126, 191, 255]);

    const { variables, rules } = getCardAppearance();

    expect(context.fillStyle).toBe("oklch(0.585 0.135 254)");
    expect(variables?.colorPrimary).toBe("rgb(68, 126, 191)");
    expect(rules?.[".Input:focus"].borderColor).toBe("rgb(68, 126, 191)");
  });

  it("leaves Stripe's own dark colors when a theme color is missing", () => {
    stubCanvas([0, 0, 0, 255]);

    const appearance = getCardAppearance();

    expect(appearance.theme).toBe("night");
    expect(appearance.variables).not.toHaveProperty("colorPrimary");
  });
});
