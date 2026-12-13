import { act } from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";
import { L2Calendar } from "./L2Calendar";

vi.mock("../odinApi/cloud_client", () => ({ createApiClient: () => ({ l2_calendar_calendar_get: async () => [] }) }));
vi.mock("../hooks/useL2Scans", () => ({ useL2Scans: () => ({ scans: [{ scanid: 42, lat: 1, lon: 2 }], loading: false }) }));
vi.mock("./OdinCalendar", () => ({ OdinCalendar: () => null }));
vi.mock("./plots/OdinTrack", () => ({ OdinTrack: () => null }));
vi.mock("./ScanTable", () => ({ ScanTable: () => null }));
vi.mock("./L2ProductPlots", () => ({ L2ProductPlots: ({ fm, backend, deferZpt }: { fm: number; backend?: string; deferZpt?: boolean }) => <div data-product-mode={fm} data-zpt={deferZpt ? "deferred" : backend ?? "default"} /> }));
const headers = { "X-Odin-Source": "s3-parquet-migration", "X-Odin-Release": "fixture", "X-Odin-Manifest-SHA256": "a".repeat(64) };
const info = { ScanID: 42, FreqMode: 1, URLS: { "URL-log": "/rest_api/v4/freqmode_info/2015-01-10/AC1/1/42" } };
const el = document.createElement("div");
let root = createRoot(el);
afterEach(() => { act(() => root.unmount()); root = createRoot(el); vi.unstubAllGlobals(); });
async function mount(backend = "") {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  await act(async () => root.render(<MemoryRouter initialEntries={['/level2/calendar/2015/1/11/1?scan=42' + backend]}>
    <Routes><Route path="/level2/calendar/:year/:month/:day/:fm" element={<L2Calendar />} /></Routes>
  </MemoryRouter>));
}

it("distinguishes a failed lookup from an absent L1 scan and uses the verified backend on retry", async () => {
  const request = vi.fn().mockResolvedValueOnce(new Response(null, { status: 503 })).mockResolvedValueOnce(new Response(JSON.stringify({ Info: info }), { headers }));
  vi.stubGlobal("fetch", request); await mount("&backend=AC1");
  expect(request.mock.calls[0][0]).toBe("/rest_api/v4/level1/1/42/Log/?backend=AC1");
  expect(el.textContent).toContain("Level 1 data availability could not be checked");
  expect(el.textContent).not.toContain("No matching");
  expect(el.querySelector('[data-zpt=deferred]')?.getAttribute("data-product-mode")).toBe("1");
  const retry = [...el.querySelectorAll("button")].find(button => button.textContent === "Retry Level 1 lookup");
  expect(retry).toBeDefined(); await act(async () => retry!.click());
  expect(el.querySelector('a[href^="/level1/calendar"]')?.getAttribute("href")).toBe("/level1/calendar?day=2015-01-10&fm=1&backend=AC1&scan=42#l1-observation");
  expect(el.querySelector("[data-zpt=AC1]")).not.toBeNull();
});

it("keeps default ZPT lookup available when an L2-selected scan has no L1 log", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status: 404 }))); await mount();
  expect(el.textContent).toContain("No matching Level 1 scan");
  expect(el.querySelector('a[href^="/level1/calendar"]')).toBeNull();
  expect(el.querySelector("[data-zpt=default]")).not.toBeNull();
});
