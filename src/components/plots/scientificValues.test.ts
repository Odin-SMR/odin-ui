import { scaleLinear } from "@visx/scale";
import { describe, expect, it } from "vitest";
import { numericAxis } from "./scientificValues";

describe("numeric axis labels and positions", () => {
  it("uses the scale's nice interior ticks on an ordinary interval", () => {
    const scale = scaleLinear<number>({ domain: [121, 794] });
    const axis = numericAxis(scale, 4, 558);
    expect(axis.reference).toBeNull();
    expect(axis.ticks.map(tick => tick.value)).toEqual(scale.ticks(4));
    expect(axis.ticks.map(tick => Number(tick.label))).toEqual(axis.ticks.map(tick => tick.value));
    expect(scale.domain()).toEqual([121, 794]);
  });
  it.each([12, 20e6])("retains distinct four-digit ticks across a %d Hz band near 544 GHz", (width) => {
    const centre = 544_300_000_000;
    const axis = numericAxis(scaleLinear<number>({ domain: [centre - width / 2, centre + width / 2] }), 5, 238);
    expect(axis.reference).toBe(centre);
    expect(axis.referenceLabel).toBe("5.443e11");
    expect(axis.ticks.length).toBeGreaterThanOrEqual(3);
    expect(new Set(axis.ticks.map(tick => tick.label)).size).toBe(axis.ticks.length);
    expect(axis.ticks.map(tick => Number(tick.label) + centre)).toEqual(axis.ticks.map(tick => tick.value));
  });
  it.each([238, 320])("uses an evenly spaced family when long labels crowd a %ipx plot", width => {
    const scale = scaleLinear<number>({ domain: [544300000000, 544301200000] });
    const { ticks } = numericAxis(scale, 5, width);
    expect(ticks.length).toBeGreaterThanOrEqual(3);
    const step = ticks[1].value - ticks[0].value;
    for (let i = 2; i < ticks.length; i++) expect(ticks[i].value - ticks[i - 1].value).toBe(step);
  });

  it("positions offset ticks before re-adding a reference near the precision of a double", () => {
    const low = 544300000000;
    const span = 2 ** -13;
    const axis = numericAxis(scaleLinear<number>({ domain: [low, low + span], range: [0, 320] }), 5, 320);
    expect(axis.reference).toBe(low);
    expect(axis.ticks.length).toBeGreaterThanOrEqual(2);
    for (const tick of axis.ticks) {
      expect(axis.scale(tick.coordinate)).toBeCloseTo(Number(tick.label) / span * 320, 8);
    }
  });

  it("uses round GHz marks for a broad band and preserves native Hz positions at sub-Hz zoom", () => {
    const centre = 544_300_000_000;
    const broad = numericAxis(scaleLinear<number>({ domain: [543e9, 545e9] }), 5, 550, 1e9);
    expect(broad.reference).toBeNull();
    expect(broad.ticks.map(tick => tick.label)).toEqual(["543", "543.5", "544", "544.5", "545"]);
    const span = 2 ** -13;
    const narrow = numericAxis(scaleLinear<number>({ domain: [centre, centre + span], range: [0, 320] }), 5, 320, 1e9);
    expect(narrow.referenceLabel).toBe("544.3");
    expect(narrow.reference).toBe(centre);
    expect(narrow.ticks.length).toBeGreaterThanOrEqual(2);
    for (const tick of narrow.ticks) {
      expect(tick.value).toBe(centre + Number(tick.label) * 1e9);
      expect(narrow.scale(tick.coordinate)).toBeCloseTo(Number(tick.label) * 1e9 / span * 320, 8);
    }
  });

  it("expresses an arbitrary high-precision reference as a sum of short terms", () => {
    const centre = 544_312_345_678;
    const axis = numericAxis(scaleLinear<number>({ domain: [centre - 6, centre + 6] }), 5, 230);
    expect(axis.referenceLabel).toMatch(/ [−+] /);
    const terms = axis.referenceLabel!.replace(/ − /g, " + -").split(" + ");
    for (const term of [...terms, ...axis.ticks.map(tick => tick.label)]) {
      expect(term.replace(/e.*/, "").replace(/[-.]/g, "").replace(/^0+|0+$/g, "").length).toBeLessThanOrEqual(4);
    }
    expect(terms.reduce((sum, term) => sum + Number(term), 0)).toBe(axis.reference);
    expect(axis.ticks.length).toBeGreaterThanOrEqual(3);
    expect(axis.ticks.map(tick => Number(tick.label) + axis.reference!)).toEqual(axis.ticks.map(tick => tick.value));
  });
});
