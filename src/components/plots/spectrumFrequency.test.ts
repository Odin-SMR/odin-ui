import { describe, expect, it } from "vitest";
import { formatFrequency, frequencyInput, parseFrequencyInput } from "./spectrumFrequency";

describe("spectrum frequency display", () => {
  it("shows GHz and subtracts a large reference before converting a small difference", () => {
    expect(formatFrequency(544_312_345_678, null, " GHz")).toBe("544.3 GHz");
    expect(formatFrequency(544_300_000_003, 544_300_000_000, " GHz")).toBe("3e-9 GHz");
    expect(formatFrequency(null, null, " GHz")).toBe("Missing");
  });

  it("round-trips adjacent representable range bounds through the editable GHz field", () => {
    const lower = 544_300_000_000;
    const upper = lower + 2 ** -14;
    expect(frequencyInput(lower)).toBe("544.3");
    expect(parseFrequencyInput(frequencyInput(lower))).toBe(lower);
    expect(parseFrequencyInput(frequencyInput(upper))).toBe(upper);
    expect(parseFrequencyInput(" 544.30000000000006 ")).toBe(upper);
    expect(parseFrequencyInput("5.443e2")).toBe(lower);
    expect(parseFrequencyInput("0.000000001")).toBe(1);
    expect(parseFrequencyInput("")).toBeNaN();
    expect(parseFrequencyInput("0x10")).toBeNaN();
  });
});
