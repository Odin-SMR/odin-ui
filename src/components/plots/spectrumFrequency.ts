import { formatMeasurement } from "./displayNumbers";
import { finite } from "./scientificValues";

export const HZ_PER_GHZ = 1e9;

export const formatFrequency = (hertz: unknown, reference: number | null = null, unit = "") =>
  formatMeasurement(finite(hertz) ? (hertz - (reference ?? 0)) / HZ_PER_GHZ : null, unit);

/** Shift the decimal exponent before converting the editable GHz text to a
 * number, so closely spaced channels round only once in the native Hz unit. */
export function parseFrequencyInput(text: string): number {
  const parts = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(?:e([+-]?\d+))?$/i.exec(text.trim());
  return parts ? Number(`${parts[1]}e${Number(parts[2] ?? 0) + 9}`) : NaN;
}

export function frequencyInput(hertz: number): string {
  const ghz = String(hertz / HZ_PER_GHZ);
  if (parseFrequencyInput(ghz) === hertz) return ghz;
  const [mantissa, exponent] = hertz.toExponential().split("e");
  return `${mantissa}e${Number(exponent) - 9}`;
}
