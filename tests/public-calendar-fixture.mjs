import assert from "node:assert/strict";
import contract from "../src/odinApi/fixtures/migration-http-contract.json" with { type: "json" };

export const statisticsHeaders = {
  "X-Odin-Source": "s3-statistics", "X-Odin-Release": "fixture-summary", "X-Odin-Statistics-Manifest-SHA256": "a".repeat(64),
};

// Service the main calendar's version-pinned mission requests. Migration-page
// acceptance uses its own exact HTTP fixtures and release selection.
export async function servePublicCalendar(route, { calendarRows, scanRows, spectrum, provisional = false } = {}) {
  const request = route.request();
  if (new URL(request.frame().url()).pathname !== "/level1/calendar") return false;
  const url = new URL(request.url());
  const prefix = "/rest_api/v5";
  if (url.pathname.startsWith("/rest_api/v5/period_info/")) {
    if (url.searchParams.has("release_id")) assert.equal(url.searchParams.get("release_id"), "fixture-summary");
    const rows = calendarRows ?? [{ Date: "2015-01-11", Backend: "AC2", FreqMode: 1, NumScan: 2 }];
    await route.fulfill({ json: { Type: "period_info", Count: rows.length, Data: rows }, headers: {
      "X-Odin-Source": "s3-measurements-cache", "X-Odin-Release": "fixture-summary", "X-Odin-Statistics-Manifest-SHA256": "a".repeat(64),
    } });
    return true;
  }
  if (!url.pathname.startsWith(prefix + "/freqmode_info/") && !url.pathname.startsWith(prefix + "/level1/")) return false;
  const headers = { "X-Odin-Release": contract.status.body.release_id, "X-Odin-Source": provisional ? "s3-parquet-export" : "s3-parquet-migration",
    "X-Odin-Manifest-SHA256": "c".repeat(64), ...(provisional ? { "X-Odin-Validation": "pending" } : {}) };
  let body;
  assert.ok(["AC1", "AC2"].includes(url.searchParams.get("backend")));
  if (url.pathname.includes("/freqmode_info/")) {
    if (url.searchParams.has("release_id")) assert.equal(url.searchParams.get("release_id"), headers["X-Odin-Release"]);
    const rows = scanRows ?? [{ ScanID: 1000, DateTime: "2015-01-11T12:08:24Z", LatStart: 30, LonStart: 190, SunZD: 75.2, Quality: 0 },
      { ScanID: 1001, DateTime: "2015-01-11T13:08:24Z", LatStart: -10, LonStart: 10, SunZD: 76, Quality: 32 }];
    body = { Type: "Log", Count: rows.length, Data: rows.map(row => ({ FreqMode: Number(url.pathname.split("/").at(-2)), ...row })) };
  } else {
    assert.equal(url.searchParams.get("release_id"), headers["X-Odin-Release"]);
    const id = Number(url.pathname.split("/").at(-3));
    body = { Type: "L1b", Count: null, Data: { ...(spectrum ?? contract.l1b.body.Data), ScanID: [id] } };
  }
  await route.fulfill({ json: body, headers });
  return true;
}
