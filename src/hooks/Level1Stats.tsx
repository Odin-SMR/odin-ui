import { useEffect, useState, type RefObject } from "react";
import { z } from "zod";
import { FREQMODE_COLOURS, FREQMODE_INFO_TEXT } from "../definitions";

import { migrationCalendarSchema } from "../odinApi/migration";

const integerRangeError = "Timeline counts cannot be displayed exactly outside the JavaScript safe integer range.";
const exactInteger = z.number().int().refine(Number.isSafeInteger, integerRangeError);
const calendarYear = exactInteger.refine((year) => year >= 1 && year <= 9999, "The observation year must be within 1–9999.");
const calendarMonth = exactInteger.refine((month) => month >= 1 && month <= 12, "Timeline months must be within 1–12.");
const ValuePair = z.tuple([exactInteger, exactInteger.nullable()]);
const DataSchema = z.record(z.array(ValuePair));
function validatePeriods(axes: number[], data: Record<string, [number, number | null][]>, ctx: z.RefinementCtx, axisName: string) {
  const axisPeriods = new Set<number>();
  axes.forEach((period, index) => {
    if (axisPeriods.has(period)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: [axisName, index], message: "Timeline axes contain a duplicate period." });
    axisPeriods.add(period);
  });
  for (const [mode, pairs] of Object.entries(data)) {
    const observed = new Set<number>();
    pairs.forEach(([period], index) => {
      if (observed.has(period)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["Data", mode, index, 0], message: "Timeline data contain a duplicate period." });
      if (!axisPeriods.has(period)) ctx.addIssue({ code: z.ZodIssueCode.custom, path: ["Data", mode, index, 0], message: "Timeline data contain a period outside the declared axes." });
      observed.add(period);
    });
  }
}
export const totalTimelineSchema = z.object({ Data: DataSchema, Years: z.array(calendarYear) })
  .superRefine((data, ctx) => validatePeriods(data.Years, data.Data, ctx, "Years"));
export const yearTimelineSchema = z.object({ Data: DataSchema, Months: z.array(calendarMonth), Year: calendarYear })
  .superRefine((data, ctx) => validatePeriods(data.Months, data.Data, ctx, "Months"));
export type TotalResponse = z.infer<typeof totalTimelineSchema>;
export type YearResponse = z.infer<typeof yearTimelineSchema>;
export type DayResponse = { Year: number; Month: number; Days: number[]; Data: YearResponse["Data"] };
export type TimelineResponse = TotalResponse | YearResponse | DayResponse;
export type CalendarData = z.infer<typeof migrationCalendarSchema>;
export const monthId = (year: number, month: number) => `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}`;
export function monthDays(year: number, month: number) {
  const end = new Date(`${monthId(year, month)}-01T00:00:00Z`);
  end.setUTCMonth(end.getUTCMonth() + 1, 0);
  return Array.from({ length: end.getUTCDate() }, (_, i) => i + 1);
}
export function dailyTimeline(calendar: CalendarData, year: number, month: number): DayResponse {
  const Days = monthDays(year, month);
  const prefix = monthId(year, month);
  const sums = new Map<string, Map<number, bigint | null>>();
  for (const { Date: date, FreqMode, NumScan } of calendar.Data) {
    const day = Number(date.slice(-2));
    if (date.slice(0, 7) !== prefix || !Days.includes(day)) throw new Error("Calendar returned a day outside the requested month.");
    if ((FreqMode !== null && !Number.isSafeInteger(FreqMode)) || (NumScan !== null && !Number.isSafeInteger(NumScan))) throw new Error(integerRangeError);
    const key = String(FreqMode);
    const byDay = sums.get(key) ?? new Map<number, bigint | null>();
    const prior = byDay.get(day) ?? null;
    byDay.set(day, NumScan === null ? prior : (prior ?? 0n) + BigInt(NumScan));
    sums.set(key, byDay);
  }
  const Data: DayResponse["Data"] = {};
  for (const [mode, days] of sums) {
    Data[mode] = Array.from(days, ([day, sum]) => {
      const value = sum === null ? null : Number(sum);
      if (value !== null && !Number.isSafeInteger(value)) throw new Error(integerRangeError);
      return [day, value];
    });
  }
  return { Year: year, Month: month, Days, Data };
}
export type TimelineCount = number | null;
export type GroupedRow = { group: number } & Record<string, TimelineCount>;
export type TimelineSegment = { group: number; key: string; value: number; start: number; end: number };
export type TimelineMissing = { group: number; key: string };
export type TimelineStack = {
  segments: TimelineSegment[]; missing: TimelineMissing[];
  domain: [number, number]; error: string | null;
};

export const timelineGroups = (data: TimelineResponse) => "Years" in data ? data.Years : "Months" in data ? data.Months : data.Days;
export function timelineModeKeys(data: TimelineResponse, level2?: GroupedRow[]) {
  const keys = Object.keys(data.Data);
  return level2 === undefined ? keys : Array.from(new Set([
    ...keys,
    ...level2.flatMap(row => Object.keys(row).filter(key => key !== "group")),
  ]));
}
export function timelineCount(data: TimelineResponse, group: number, key: string): TimelineCount {
  const pair = data.Data[key]?.find(([period]) => period === group);
  // An absent period is zero; a present SQL all-NULL SUM is still NULL.
  return pair === undefined ? 0 : pair[1];
}
export function timelineModeInfo(key: string) {
  const info = /^-?\d+$/.test(key) ? FREQMODE_INFO_TEXT[Number(key)] : undefined;
  return {
    label: key === "null" ? "Unspecified frequency mode" : key,
    freq: info?.[0] ?? "Unknown", spec: info?.[1] ?? "Unknown",
    color: Object.prototype.hasOwnProperty.call(FREQMODE_COLOURS, key) ? FREQMODE_COLOURS[key] : "#666666",
  };
}

/** Separate positive/negative stacks; NULL is excluded, never replaced with zero. */
export function timelineStack(groups: number[], keys: string[], count: (group: number, key: string) => TimelineCount): TimelineStack {
  const segments: TimelineSegment[] = [], missing: TimelineMissing[] = [];
  const limit = BigInt(Number.MAX_SAFE_INTEGER);
  let min = 0, max = 0;
  for (const group of groups) {
    let positive = 0n, negative = 0n;
    for (const key of keys) {
      const value = count(group, key);
      if (value === null) { missing.push({ group, key }); continue; }
      if (!Number.isSafeInteger(value)) return { segments: [], missing: [], domain: [0, 1], error: integerRangeError };
      const start = value < 0 ? negative : positive;
      const end = start + BigInt(value);
      if (end > limit || end < -limit) return {
        segments: [], missing: [], domain: [0, 1],
        error: "Timeline stacked totals cannot be displayed exactly outside the JavaScript safe integer range.",
      };
      if (value < 0) negative = end; else positive = end;
      segments.push({ group, key, value, start: Number(start), end: Number(end) });
    }
    min = Math.min(min, Number(negative)); max = Math.max(max, Number(positive));
  }
  return { segments, missing, domain: min === 0 && max === 0 ? [0, 1] : [min, max], error: null };
}

export function emptySeries(year: number | null, month: number | null): TimelineResponse {
  if (year === null) return { Data: {}, Years: [] };
  if (month === null) return { Data: {}, Months: [], Year: year };
  return { Data: {}, Year: year, Month: month, Days: monthDays(year, month) };
}
type Snapshot = { release: string; digest: string };
export type TimelineRequest = { manifestUrl?: string; snapshot?: Snapshot; calendar?: CalendarData; year: number | null; month?: number | null; series: TimelineResponse; loading: boolean; error: string | null };

export function useFrequencyModeData(year: number | null, enabled = true, month: number | null = null, pin?: RefObject<Snapshot | null>): TimelineRequest {
  const pending = (): TimelineRequest => ({ year, month, series: emptySeries(year, month), loading: enabled, error: null });
  const [state, setState] = useState<TimelineRequest>(pending);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const initial = { year, month, series: emptySeries(year, month), loading: true, error: null };
    setState(initial);
    const getData = async () => {
      try {
        if (year !== null && !Number.isSafeInteger(year)) throw new Error("The observation year must be an exact integer.");
        const daily = year !== null && month !== null;
        let path = "/rest_api/v5/statistics/freqmode/timeline/" + (year === null ? "" : `?year=${year}`);
        if (daily) {
          const query = new URLSearchParams({ length: String(monthDays(year, month).length) });
          if (pin?.current) query.set("release_id", pin.current.release);
          path = `/rest_api/v5/period_info/${monthId(year, month).replace("-", "/")}/01/?${query}`;
        }
        const response = await fetch(path, { signal: controller.signal });
        if (!response.ok) throw new Error(`Statistics request failed (HTTP ${response.status}).`);
        let json: unknown;
        try { json = await response.json(); }
        catch { throw new Error("Statistics returned an unreadable response."); }
        const calendar = daily ? migrationCalendarSchema.parse(json) : undefined;
        let series: TimelineResponse;
        if (daily && calendar) {
          series = dailyTimeline(calendar, year, month);
        } else {
          const result = (year === null ? totalTimelineSchema : yearTimelineSchema).safeParse(json);
          if (!result.success) throw new Error(result.error.issues.some((issue) => issue.message === integerRangeError)
            ? integerRangeError : "Statistics returned an unsupported timeline format.");
          series = result.data;
          if (year !== null && "Year" in series && series.Year !== year) throw new Error("Statistics returned a different observation year.");
        }
        const release = response.headers.get("X-Odin-Release");
        const digest = response.headers.get("X-Odin-Statistics-Manifest-SHA256");
        if (response.headers.get("X-Odin-Source") !== (daily ? "s3-measurements-cache" : "s3-statistics") || !release || !/^[a-zA-Z0-9][a-zA-Z0-9._-]*$/.test(release) || !digest || !/^[a-f0-9]{64}$/.test(digest)) {
          throw new Error("Statistics returned an unverified S3 snapshot.");
        }
        if (controller.signal.aborted) return;
        if (pin?.current && (pin.current.release !== release || pin.current.digest !== digest)) throw new Error("The Level 1 snapshot changed. Reload the page to use the current release.");
        const snapshot = { release, digest };
        if (pin) pin.current = snapshot;
        setState({ year, month, series, calendar, snapshot, loading: false, error: null, manifestUrl: `/level1-data/${release}/manifest.json` });
      } catch (error) {
        if (!controller.signal.aborted) setState({ ...initial, loading: false,
          error: error instanceof Error ? error.message : "Statistics could not be loaded." });
      }
    };
    void getData();
    return () => controller.abort();
  }, [year, month, enabled, pin]);
  return state.year === year && state.month === month && enabled ? state : pending();
}
