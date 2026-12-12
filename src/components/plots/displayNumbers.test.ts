import { describe, expect, it } from "vitest";
import { formatAltitude, formatCoordinate, formatCount, formatMeasurement } from "./displayNumbers";

describe("scientific display precision", () => {
  it.each([
    [12.34567, "12.35"], [-0.001234567, "-0.001235"], [123456, "123500"],
    [0, "0"], [-0, "-0"], [0.000002, "0.000002"], [7.123456e-10, "7.123e-10"],
    [544_307_654_321, "5.443e11"], [Number.MAX_VALUE, "1.798e308"],
  ] as const)("formats %s as %s", (value, label) => {
    expect(formatMeasurement(value)).toBe(label);
  });

  it("displays altitude in kilometres and coordinates with two fractional digits", () => {
    expect(formatAltitude(13_245.951)).toBe("13.25 km");
    expect(formatAltitude(0)).toBe("0 km");
    expect(formatCoordinate(159.87654, "°")).toBe("159.88°");
    expect(formatCoordinate(-4)).toBe("-4.00");
    expect(formatCoordinate(-0)).toBe("-0.00");
    for (const missing of [null, undefined, NaN, Infinity, "0"]) {
      expect(formatAltitude(missing)).toBe("Missing");
      expect(formatCoordinate(missing, "°")).toBe("Missing");
    }
  });

  it("adds units only to finite measurements", () => {
    expect(formatMeasurement(12.34567, " m")).toBe("12.35 m");
    for (const value of [null, undefined, NaN, Infinity, "12"]) {
      expect(formatMeasurement(value, " m")).toBe("Missing");
    }
  });
});

it("marks rounded counts while preserving exact small and negative counts", () => {
  expect(formatCount(12345)).toBe("≈12,350");
  expect(formatCount(-12345)).toBe("≈-12,350");
  expect(formatCount(12000)).toBe("12,000");
  expect(formatCount(0)).toBe("0");
  expect(formatCount(null)).toBe("Missing");
});
