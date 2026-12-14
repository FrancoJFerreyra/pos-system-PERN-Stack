import { describe, expect, it } from "vitest";
import { dayRangeToInstants } from "./date.utils";

// Europe/Madrid: UTC+1 in winter, UTC+2 in summer (see vitest.config.ts).
describe("dayRangeToInstants", () => {
  it("covers whole local days, the last one included", () => {
    expect(dayRangeToInstants("2026-01-10", "2026-01-12")).toEqual({
      from: "2026-01-09T23:00:00.000Z",
      to: "2026-01-12T23:00:00.000Z",
    });
  });

  it("keeps local midnight across a daylight saving change", () => {
    expect(dayRangeToInstants("2026-03-29", "2026-03-29")).toEqual({
      from: "2026-03-28T23:00:00.000Z",
      to: "2026-03-29T22:00:00.000Z",
    });
  });

  it("leaves out the side that has no day", () => {
    expect(dayRangeToInstants("2026-01-10", "")).toEqual({
      from: "2026-01-09T23:00:00.000Z",
    });
    expect(dayRangeToInstants("", "2026-01-10")).toEqual({
      to: "2026-01-10T23:00:00.000Z",
    });
    expect(dayRangeToInstants("", "")).toEqual({});
  });

  it.each(["0002-01-10", "2026-02-30", "2026-13-01", "2026-1-5", "today"])(
    "ignores %s",
    (day) => {
      expect(dayRangeToInstants(day, day)).toEqual({});
    },
  );
});
