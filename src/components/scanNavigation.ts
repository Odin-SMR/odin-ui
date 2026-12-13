import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { z } from "zod";

dayjs.extend(utc);

export function scanNumber(value: string | null) {
  return value !== null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value)) ? Number(value) : undefined;
}

export function observationDay(value: string | null) {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) && dayjs.utc(value).format("YYYY-MM-DD") === value ? value : undefined;
}

export function scanBackend(value: string | null) {
  return value && /^[A-Za-z0-9_-]+$/.test(value) ? value : undefined;
}

export type L1Observation = { day: string; fm: number; backend: string };

export function l1ScanUrl({ day, fm, backend }: L1Observation, scan?: number) {
  const query = new URLSearchParams({ day, fm: String(fm), backend });
  if (scan !== undefined) query.set("scan", String(scan));
  return `/level1/calendar?${query}`;
}

export function l2ScanUrl({ day, fm, backend }: L1Observation, scan: number) {
  const [year, month, date] = day.split("-").map(Number);
  return `/level2/calendar/${year}/${month}/${date}/${fm}?${new URLSearchParams({ scan: String(scan), backend })}#l2-profiles`;
}

// v4 includes the scan's archive day and backend in its log self-link.
export const v4LogSchema = z.object({ Info: z.union([z.object({
  ScanID: z.number().int(), FreqMode: z.number().int(), URLS: z.object({ "URL-log": z.string() }),
}), z.object({}).strict()]) });

export function logObservation(log: z.infer<typeof v4LogSchema> | undefined, fm?: number, scan?: number, backendHint?: string): L1Observation | undefined {
  const info = log?.Info;
  if (!info || !("URLS" in info) || info.ScanID !== scan || info.FreqMode !== fm) return;
  let path: string;
  try { path = new URL(info.URLS["URL-log"], "https://odin-smr.org").pathname; } catch { return; }
  const match = path.match(/^\/rest_api\/v4\/freqmode_info\/([^/]+)\/([^/]+)\/(\d+)\/(\d+)\/?$/);
  if (!match || scanNumber(match[3]) !== fm || scanNumber(match[4]) !== scan) return;
  const day = observationDay(match[1]);
  const backend = scanBackend(match[2]);
  if (day && backend && (!backendHint || backend === backendHint)) return { day, fm, backend };
}
