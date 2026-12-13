import { describe, expect, it } from "vitest";
import { l1ScanUrl, l2ScanUrl, logObservation, observationDay, scanBackend, scanNumber, v4LogSchema } from "./scanNavigation";

const archive = { day: "2015-01-11", backend: "AC2", fm: 1 };
const info = { ScanID: 0, FreqMode: 1, URLS: { "URL-log": "https://odin-smr.org/rest_api/v4/freqmode_info/2015-01-11/AC2/1/0" } };

describe("scan navigation", () => {
  it("round-trips the native identities, including scan zero and nondefault backends", () => {
    const observation = { ...archive, backend: "AC1" };
    expect(l1ScanUrl(observation, 0)).toBe("/level1/calendar?day=2015-01-11&fm=1&backend=AC1&scan=0");
    expect(l2ScanUrl(observation, 0)).toBe("/level2/calendar/2015/1/11/1?scan=0&backend=AC1#l2-profiles");
    expect(scanNumber("13967376882")).toBe(13967376882);
    expect(scanBackend("AC1")).toBe("AC1");
    expect(observationDay("2011-12-30")).toBe("2011-12-30");
    expect(observationDay("2016-02-29")).toBe("2016-02-29");
  });
  it("rejects malformed or inexact dates and identifiers", () => {
    for (const id of ["", "-1", "+1", "4e6", "0.1", "9/9", "9007199254740993"]) expect(scanNumber(id)).toBeUndefined();
    expect(scanBackend("AC1/2")).toBeUndefined();
    expect(observationDay("2015-02-29")).toBeUndefined();
  });
  it("uses the archived L1 observation day and checks both the log and self-link for an exact match", () => {
    const parsed = v4LogSchema.parse({ Info: info });
    expect(logObservation(parsed, 1, 0)).toEqual(archive);
    expect(logObservation(parsed, 1, 0, "AC1")).toBeUndefined();
    expect(logObservation(parsed, 2, 0)).toBeUndefined();
    expect(logObservation(parsed, 1, 8)).toBeUndefined();
    expect(logObservation(v4LogSchema.parse({ Info: {} }), 1, 0)).toBeUndefined();
    for (const suffix of ["2015-02-31/AC2/1/0", "2015-01-11/AC2/2/0", "2015-01-11/AC2/1/1"]) {
      expect(logObservation({ Info: { ...info, URLS: { "URL-log": `/rest_api/v4/freqmode_info/${suffix}` } } }, 1, 0)).toBeUndefined();
    }
  });
});
