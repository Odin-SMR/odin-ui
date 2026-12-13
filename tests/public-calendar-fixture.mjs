import assert from "node:assert/strict";
import contract from "../src/odinApi/fixtures/migration-http-contract.json" with { type: "json" };

export const statisticsHeaders = {
  "X-Odin-Source": "s3-statistics", "X-Odin-Release": "fixture-summary", "X-Odin-Statistics-Manifest-SHA256": "a".repeat(64),
};

// Service the main calendar's version-pinned mission requests. Migration-page
// acceptance uses its own exact HTTP fixtures and release selection.
export async function servePublicCalendar(route, { calendarRows, scanRows, spectrum, provisional = false } = {}) {
  const request = route.request();
  const page = new URL(request.frame().url()).pathname;
  const url = new URL(request.url());
  const headers = { "X-Odin-Release": contract.status.body.release_id, "X-Odin-Source": provisional ? "s3-parquet-export" : "s3-parquet-migration",
    "X-Odin-Manifest-SHA256": "c".repeat(64), ...(provisional ? { "X-Odin-Validation": "pending" } : {}) };
  if (page.startsWith("/level2/calendar/")) {
    if (url.pathname === "/rest_api/v4/level1/1/1000/Log/") {
      await route.fulfill({ json: { Info: { ScanID: 1000, FreqMode: 1, DateTime: "2015-01-11T12:08:24",
        URLS: { "URL-log": url.origin + "/rest_api/v4/freqmode_info/2015-01-11/AC2/1/1000" } } }, headers });
      return true;
    }
    if (url.pathname === "/rest_api/v4/level1/1/1001/Log/") {
      await route.fulfill({ json: { Info: {} }, headers });
      return true;
    }
    if (url.pathname === "/rest_api/v5/level1/1/1000/ptz/" || url.pathname === "/rest_api/v5/level1/1/1001/ptz/") {
      const data = url.pathname.includes("/1000/") ? { Altitude: [0, 10000, 20000, 30000], Pressure: [101325, 26500, 5500, 1200],
        Temperature: [288, 223, 217, 227], Latitude: 30, Longitude: -10, MJD: 57033.5 } : {};
      await route.fulfill({ json: { Type: "ptz", Count: null, Data: data }, headers });
      return true;
    }
    return false;
  }
  if (page !== "/level1/calendar") return false;
  if (url.pathname === "/api/scans") {
    const matches = url.searchParams.get("day") === "2015-01-11" && url.searchParams.get("fm") === "1";
    await route.fulfill({ json: matches ? [{ scanid: 1000, lat: 30, lon: -10 }] : [] });
    return true;
  }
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
