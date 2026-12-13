import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { useL2Scans, useL2ProfileDay } from "./useL2Scans";

const request = vi.hoisted(() => vi.fn());
vi.mock("../odinApi/cloud_client", async (original) => {
  const { createApiClient } = await original<typeof import("../odinApi/cloud_client")>();
  return { createApiClient: () => ({ api: createApiClient("/api").api, dayscans_scans_get: request }) };
});
function Probe({ day, fm, scan }: { day?: string; fm?: number; scan: number }) {
  const { scans, error, loading } = useL2Scans(day, fm, 0);
  return <div>{loading ? "loading" : error ?? (scans.some((entry) => entry.scanid === scan) ? "matched" : "missing")}</div>;
}
const el = document.createElement("div");
let root = createRoot(el);
const show = async (scan: number, day?: string, fm?: number) => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => root.render(<Probe scan={scan} day={day} fm={fm} />));
};
afterEach(() => { act(() => root.unmount()); root = createRoot(el); request.mockReset(); vi.unstubAllGlobals(); });

it("queries once for a selected day and mode, retaining exact scan membership when selection changes", async () => {
  request.mockResolvedValue([{ scanid: 42, lat: 1, lon: 2 }]);
  await show(0); expect(request).not.toHaveBeenCalled();
  await show(42, "2015-01-11", 1); expect(el.textContent).toBe("matched");
  await show(43, "2015-01-11", 1); expect(el.textContent).toBe("missing");
  expect(request).toHaveBeenCalledTimes(1);
  expect(request.mock.calls[0][0].queries).toEqual({ day: "2015-01-11", fm: 1 });
});

it("ignores out-of-order results from another day or mode", async () => {
  let finish!: (value: unknown) => void;
  request.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce([]);
  await show(42, "2015-01-11", 1); expect(el.textContent).toBe("loading");
  await show(42, "2015-01-11", 2); expect(el.textContent).toBe("missing");
  expect(request.mock.calls[0][0].signal.aborted).toBe(true);
  await act(async () => finish([{ scanid: 42, lat: 3, lon: 5 }]));
  expect(el.textContent).toBe("missing");
});

function ProfileMatch({ id, start, end }: { id: number; start: number; end: number }) {
  const profile = useL2ProfileDay("2015-01-11", { FreqMode: 1, ScanID: id, MJDStart: start, MJDEnd: end }, 0);
  return <div>{profile.day ?? "missing"}</div>;
}

it("only checks a neighbouring date when it overlaps the scan and the usual day has no match", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const mjd = (Date.UTC(2015, 0, 11) - Date.UTC(1858, 10, 17)) / 86400000;
  request.mockResolvedValueOnce([{ scanid: 1, lat: 1, lon: 2 }]).mockResolvedValueOnce([{ scanid: 3, lat: 1, lon: 2 }]);
  const select = async (id: number, end: number) => {
    await act(async () => root.render(<ProfileMatch id={id} start={mjd + 0.999} end={mjd + end} />));
  };
  await select(1, 1.001); expect(el.textContent).toBe("2015-01-11");
  await select(2, 0.9999); expect(el.textContent).toBe("missing");
  expect(request).toHaveBeenCalledTimes(1);
  await select(3, 1.001); expect(el.textContent).toBe("2015-01-12");
  expect(request.mock.calls[1][0].queries).toEqual({ day: "2015-01-12", fm: 1 });
});
