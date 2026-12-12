const measurement = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4, useGrouping: false });
const scientific = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4, notation: "scientific" });

/** Format a measurement for display only. Scales, queries and exports use the original number. */
export function formatMeasurement(value: unknown, unit = ""): string {
  if (typeof value !== "number" || !Number.isFinite(value)) return "Missing";
  const magnitude = Math.abs(value);
  const label = magnitude >= 1e7 || (magnitude > 0 && magnitude < 1e-6)
    ? scientific.format(value).replace("E", "e")
    : measurement.format(value);
  return label + unit;
}

const degrees = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2, maximumFractionDigits: 2, useGrouping: false,
});

export function formatCoordinate(value: unknown, unit = ""): string {
  return typeof value === "number" && Number.isFinite(value) ? degrees.format(value) + unit : "Missing";
}

export function formatAltitude(metres: unknown): string {
  return formatMeasurement(typeof metres === "number" ? metres / 1000 : null, " km");
}

const counts = new Intl.NumberFormat("en-US", { maximumSignificantDigits: 4 });

/** A rounded count must not look like an exact inventory or scan total. */
export function formatCount(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "Missing";
  const label = counts.format(value);
  return Number(label.replace(/,/g, "")) === value ? label : `≈${label}`;
}
