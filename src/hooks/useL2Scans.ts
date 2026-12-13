import { useEffect, useState } from "react";
import { isErrorFromAlias } from "@zodios/core";
import type { PilotLog } from "../odinApi/pilot";
import type { z } from "zod";
import { createApiClient, schemas } from "../odinApi/cloud_client";

const api = createApiClient("/api");
type ScanResult = { key: string; scans: z.infer<typeof schemas.Scans>; error?: string };

/** The daily, mode-scoped inventory contains scans with published L2 products. */
export function useL2Scans(day: string | undefined, fm: number | undefined, retry: number) {
  const key = day !== undefined && fm !== undefined ? `${day}/${fm}/${retry}` : undefined;
  const [result, setResult] = useState<ScanResult>();
  useEffect(() => {
    if (!key || !day || fm === undefined) return;
    const controller = new AbortController();
    api.dayscans_scans_get({ queries: { day, fm }, signal: controller.signal })
      .then((scans) => { if (!controller.signal.aborted) setResult({ key, scans }); })
      .catch((cause: unknown) => {
        if (controller.signal.aborted) return;
        const absent = isErrorFromAlias(api.api, "dayscans_scans_get", cause) && cause.response.status === 404;
        setResult({ key, scans: [], error: absent ? undefined : "Scans could not be loaded for this day and frequency mode. Try again." });
      });
    return () => controller.abort();
  }, [day, fm, key]);
  return key && result?.key === key ? { ...result, loading: false } : { scans: [], loading: !!key, error: undefined };
}

const mjdEpoch = Date.UTC(1858, 10, 17);
const dayMillis = 86_400_000;

function adjacentScanDay(day: string, start?: number | null, end?: number | null) {
  if (typeof start !== "number" || typeof end !== "number" || !Number.isFinite(start) || !Number.isFinite(end) || end < start) return;
  const baseDay = (Date.parse(`${day}T00:00:00Z`) - mjdEpoch) / dayMillis;
  const first = Math.floor(start), last = Math.floor(end);
  if (last - first > 1) return;
  const adjacent = [baseDay - 1, baseDay + 1].find(candidate => first <= candidate && last >= candidate);
  return adjacent === undefined ? undefined : new Date(mjdEpoch + adjacent * dayMillis).toISOString().slice(0, 10);
}

/** An L2 scan's retrieval time may fall across midnight from the L1 catalogue day. */
export function useL2ProfileDay(day: string | undefined, scan: PilotLog | undefined, retry: number) {
  const primary = useL2Scans(scan && day, scan?.FreqMode, retry);
  const onDay = !!scan && primary.scans.some(row => row.scanid === scan.ScanID);
  const adjacent = day && scan && !onDay && !primary.loading && !primary.error
    ? adjacentScanDay(day, scan.MJDStart, scan.MJDEnd) : undefined;
  const secondary = useL2Scans(adjacent, scan?.FreqMode, retry);
  const matchedDay = onDay ? day : secondary.scans.some(row => row.scanid === scan?.ScanID) ? adjacent : undefined;
  return { day: matchedDay, error: primary.error ?? secondary.error };
}
