import { useEffect, useRef, useState, type RefObject } from "react";
import type { z } from "zod";
import type { Dayjs } from "dayjs";
import { migrationCalendarSchema } from "../odinApi/migration";

export interface L1Release { id: string; manifest: string; source: string }
interface Result<T> {
  path: string | null;
  loading: boolean;
  data?: T;
  release?: string;
  validated?: boolean;
  error?: string;
  httpStatus?: number;
}

/** Each source stays on its first successful S3 release for an observation session. */
export function usePublicL1Dataset<T>(path: string | null, schema: z.ZodType<T>, pin: RefObject<L1Release | null>, retry: number, kind: "calendar" | "science") {
  const [state, setState] = useState<Result<T>>({ path, loading: !!path });
  useEffect(() => {
    if (!path) {
      setState({ path, loading: false });
      return;
    }
    const controller = new AbortController();
    setState({ path, loading: true });
    let httpStatus: number | undefined;
    const load = async () => {
      const url = new URL(path, window.location.origin);
      if (pin.current) url.searchParams.set("release_id", pin.current.id);
      const response = await fetch(url.pathname + url.search, { signal: controller.signal });
      httpStatus = response.status;
      if (!response.ok) throw new Error(response.status === 409
        ? "The archive release changed. Reload the page to use the current release."
        : `The archive request failed (HTTP ${response.status}).`);
      const source = response.headers.get("X-Odin-Source"), release = response.headers.get("X-Odin-Release");
      const manifest = response.headers.get(kind === "calendar" ? "X-Odin-Statistics-Manifest-SHA256" : "X-Odin-Manifest-SHA256");
      const verified = kind === "calendar" ? source === "s3-measurements-cache"
        : source === "s3-parquet-migration" || (source === "s3-parquet-export" && response.headers.get("X-Odin-Validation") === "pending");
      if (!release || !source || !verified || !manifest || !/^[a-f0-9]{64}$/.test(manifest)) throw new Error("The archive returned an unverified source.");
      const result = schema.safeParse(await response.json());
      if (!result.success) throw new Error("The archive returned an unsupported data format.");
      if (controller.signal.aborted) return;
      if (pin.current && (pin.current.id !== release || pin.current.manifest !== manifest || pin.current.source !== source)) throw new Error("The archive release changed. Reload the page to use the current release.");
      pin.current = { id: release, manifest, source };
      setState({ path, loading: false, data: result.data, release, validated: source === "s3-parquet-migration" });
    };
    void load().catch((error: unknown) => {
      if (!controller.signal.aborted) setState({ path, loading: false, httpStatus, error: error instanceof Error ? error.message : "The archive request failed." });
    });
    return () => controller.abort();
  }, [path, schema, pin, retry, kind]);
  return state.path === path ? state : { path, loading: !!path } as Result<T>;
}

// The independently checked calendar snapshot has a different release from the scan archive.
export function usePublicL1Calendar(month: Dayjs, retry: number) {
  const pin = useRef<L1Release | null>(null);
  const path = `/rest_api/v5/period_info/${month.format("YYYY/MM/01")}/?length=${month.daysInMonth()}`;
  return usePublicL1Dataset(path, migrationCalendarSchema, pin, retry, "calendar");
}
