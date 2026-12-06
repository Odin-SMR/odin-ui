import dayjs from "dayjs";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, expect, it, vi } from "vitest";
import { usePublicL1Calendar } from "./PublicL1";

const headers = { "X-Odin-Source": "s3-measurements-cache", "X-Odin-Release": "fixture-day-counts", "X-Odin-Statistics-Manifest-SHA256": "a".repeat(64) };
const month = { Type: "period_info", Count: 1, Data: [{ Date: "2015-01-11", Backend: null, FreqMode: null, NumScan: -1 }] };
const success = (extra = {}) => new Response(JSON.stringify(month), { headers: { ...headers, ...extra } });
function Harness({ date }: { date: string }) {
  const request = usePublicL1Calendar(dayjs(date), 0);
  return <pre>{JSON.stringify(request)}</pre>;
}
const container = document.createElement("div");
let root = createRoot(container);
afterEach(() => { act(() => root.unmount()); root = createRoot(container); vi.unstubAllGlobals(); });
const render = (date: string) => act(async () => { root.render(<Harness date={date} />); });
const state = () => JSON.parse(container.textContent ?? "{}");

it("pins the S3 count release across months and rejects a different manifest", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  const fetch = vi.fn().mockResolvedValueOnce(success()).mockResolvedValueOnce(success({ "X-Odin-Statistics-Manifest-SHA256": "b".repeat(64) }));
  vi.stubGlobal("fetch", fetch);
  await render("2015-01-01");
  expect(state().data.Data).toEqual(month.Data);
  await render("2016-02-01");
  expect(fetch.mock.calls.map(call => call[0])).toEqual([
    "/rest_api/v5/period_info/2015/01/01/?length=31",
    "/rest_api/v5/period_info/2016/02/01/?length=29&release_id=fixture-day-counts",
  ]);
  expect(state().error).toContain("release changed");
  expect(state().data).toBeUndefined();
});

it("rejects a successful response without verified snapshot headers", async () => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(month))));
  await render("2015-01-01");
  expect(state().error).toContain("unverified source");
  expect(state().data).toBeUndefined();
});
