import { useEffect, useState, type RefObject } from "react";
import type { z } from "zod";
import { createApiClient, type schemas } from "../odinApi/cloud_client";
import { monthDays, type GroupedRow } from "./Level1Stats";

const api = createApiClient("/api");
export type Distribution = z.infer<typeof schemas.Distribution>;
export type DistributionState = { key: string; data?: Distribution; rows: GroupedRow[]; loading: boolean; error: string | null };

export function distributionRows(data: Distribution, year: number | null, month: number | null) {
  const scale = year === null ? "year" : month === null ? "month" : "day";
  const modes = new Set(data.modes);
  if (!data.snapshot_id || data.granularity !== scale || modes.size !== data.modes.length || !data.modes.every(Number.isSafeInteger)) throw new Error("Unexpected Level 2 distribution scale or modes.");
  const byGroup = new Map<number, GroupedRow>();
  const days = year !== null && month !== null ? monthDays(year, month) : [];
  for (const { period, freqmode, count } of data.rows) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(period) || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid Level 2 date or scan count.");
    const [y, m, d] = period.split("-").map(Number);
    const valid = scale === "year" ? y > 0 && m === 1 && d === 1
      : scale === "month" ? y === year && m >= 1 && m <= 12 && d === 1
      : y === year && m === month && days.includes(d);
    if (!valid || !modes.has(freqmode)) throw new Error("Unexpected Level 2 distribution period or mode.");
    const group = scale === "year" ? y : scale === "month" ? m : d;
    const row = byGroup.get(group) ?? { group };
    if (Object.prototype.hasOwnProperty.call(row, String(freqmode))) throw new Error("Duplicate Level 2 distribution count.");
    row[String(freqmode)] = count;
    byGroup.set(group, row);
  }
  return Array.from(byGroup.values()).sort((a, b) => a.group - b.group);
}

export function useLevel2Stats(year: number | null, month: number | null = null, enabled = true, pin?: RefObject<string | null>): DistributionState {
  const key = `${year}/${month}`;
  const [state, setState] = useState<DistributionState>({ key, rows: [], loading: enabled, error: null });
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    const initial = { key, rows: [], loading: true, error: null };
    setState(initial);
    const load = async () => {
      try {
        if (year !== null && (year < 2000 || year > 2050)) throw new Error("Level 2 distributions support years 2000–2050.");
        const data = await api.l2_distribution_distribution_get({ queries: { year: year ?? undefined, month: month ?? undefined }, signal: controller.signal });
        const rows = distributionRows(data, year, month);
        if (controller.signal.aborted) return;
        if (pin?.current && pin.current !== data.snapshot_id) throw new Error("The Level 2 snapshot changed. Reload the page to use the current release.");
        if (pin) pin.current = data.snapshot_id;
        setState({ key, data, rows, loading: false, error: null });
      } catch (error) {
        if (!controller.signal.aborted) setState({ ...initial, loading: false, error: error instanceof Error ? error.message : "The distribution request failed." });
      }
    };
    void load();
    return () => controller.abort();
  }, [year, month, enabled, pin, key]);
  return state.key === key && enabled ? state : { key, rows: [], loading: enabled, error: null };
}
