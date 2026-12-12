import { scaleLinear } from "@visx/scale";
import { formatMeasurement } from "./displayNumbers";

export const finite = (value: unknown): value is number =>
  typeof value === "number" && Number.isFinite(value);

/** Display bounds only; source samples are never changed. */
export function displayDomain(values: number[]): [number, number] {
  if (!values.length) return [0, 1];
  let low = Infinity, high = -Infinity;
  for (const value of values) { low = Math.min(low, value); high = Math.max(high, value); }
  if (low === high) {
    const padding = Math.max(Math.abs(low) * 1e-6, 0.5);
    return [low - padding, high + padding];
  }
  return [low, high];
}

// Stored bounds are 1-based and inclusive. Never infer a subband boundary.
export function bandMembership(bounds: (number | null)[][] | undefined, channels: number) {
  if (!bounds || bounds.length !== 2 || !bounds[0].length
    || bounds[0].length !== bounds[1].length || !channels) return null;
  const bands = Array<number>(channels).fill(-1);
  for (let band = 0; band < bounds[0].length; band++) {
    const start = bounds[0][band], end = bounds[1][band];
    if (start === -1 && end === -1) continue;
    if (!finite(start) || !finite(end) || !Number.isInteger(start) || !Number.isInteger(end)
      || start < 1 || end < start || end > channels) return null;
    for (let channel = start - 1; channel < end; channel++) {
      if (bands[channel] !== -1) return null;
      bands[channel] = band;
    }
  }
  return bands.every((band) => band >= 0) ? bands : null;
}

export const exactValue = (value: unknown, unit = "") =>
  finite(value) ? `${Object.is(value, -0) ? "-0" : String(value)}${unit}` : "Missing";

type AxisTick = { value: number; coordinate: number; label: string; anchor: "start" | "middle" | "end" };

/** Tick coordinates and their labels are in display units. The reference
 * and absolute tick values stay in the scale's original data units. */
export function numericAxis(scale: ReturnType<typeof scaleLinear<number>>, count: number, plotWidth?: number, sourceUnitsPerDisplayUnit = 1) {
  const [minimum, maximum] = scale.domain();
  const span = maximum - minimum;
  const centre = minimum + span / 2;
  const referenceTerms: string[] = [];
  let reference = 0;
  const displayScale = () => scale.copy().domain([
    (minimum - reference) / sourceUnitsPerDisplayUnit,
    (maximum - reference) / sourceUnitsPerDisplayUnit,
  ]);
  const result = (ticks: AxisTick[]) => ({
    // Place marks in offset coordinates. Adding a large reference before
    // scaling can shift a mark by an entire pixel or more at extreme zoom.
    scale: displayScale(),
    ticks, reference: referenceTerms.length ? reference : null,
    referenceLabel: referenceTerms.length ? referenceTerms.join("") : null,
  });
  let best = result([]);
  // Each added term captures up to four more significant digits of the
  // centre. The sum is the actual offset used for mapping ticks back to data.
  for (let part = 0; part <= 5; part++) {
    const relative = displayScale();
    for (let budget = count; budget >= 1; budget--) {
      const ticks: AxisTick[] = [];
      let previousEnd = -Infinity;
      const candidates = relative.ticks(budget);
      for (const coordinate of candidates) {
        const value = coordinate * sourceUnitsPerDisplayUnit + reference;
        const label = formatMeasurement(coordinate);
        if (!finite(value) || value < minimum || value > maximum || Number(label) !== coordinate) break;
        if (ticks.length && value <= ticks[ticks.length - 1].value) break;
        let anchor: AxisTick["anchor"] = "middle";
        if (plotWidth !== undefined) {
          const px = (coordinate * sourceUnitsPerDisplayUnit - (minimum - reference)) / span * plotWidth;
          const width = 7.5 * label.length;
          if (px - width / 2 < 0) anchor = "start";
          else if (px + width / 2 > plotWidth) anchor = "end";
          const start = px - (anchor === "start" ? 0 : anchor === "end" ? width : width / 2);
          if (start < 0 || start < previousEnd + 8 || start + width > plotWidth) break;
          previousEnd = start + width;
        }
        ticks.push({ value, coordinate, label, anchor });
      }
      // Keep the entire regular interval, or try a coarser one.
      if (ticks.length !== candidates.length) continue;
      if (ticks.length >= Math.min(3, count)) return result(ticks);
      if (ticks.length > best.ticks.length) best = result(ticks);
    }
    const residual = centre - reference;
    const term = Number(residual.toPrecision(4));
    if (!finite(term) || term === 0 || !finite(reference + term) || reference + term === reference) break;
    reference += term;
    const displayedTerm = term / sourceUnitsPerDisplayUnit;
    referenceTerms.push(referenceTerms.length
      ? `${term < 0 ? " − " : " + "}${formatMeasurement(Math.abs(displayedTerm))}` : formatMeasurement(displayedTerm));
  }
  return best;
}

export function saveJson(value: unknown, filename: string, encode = (input: unknown) => JSON.stringify(input, null, 2)) {
  const objectUrl = URL.createObjectURL(new Blob([encode(value)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = objectUrl; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1000);
}
