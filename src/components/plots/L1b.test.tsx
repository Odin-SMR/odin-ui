import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { L1BPlots } from "./L1b";

const client = vi.hoisted(() => ({ request: vi.fn() }));
const release = { current: { id: "fixture", manifest: "a".repeat(64), source: "s3-parquet-export" } };
const success = (data: unknown) => new Response(JSON.stringify({ Type: "L1b", Count: null, Data: data }), {
  headers: { "X-Odin-Source": "s3-parquet-export", "X-Odin-Release": "fixture", "X-Odin-Manifest-SHA256": "a".repeat(64), "X-Odin-Validation": "pending" },
});
vi.mock("./PilotSpectrum", () => ({ default: ({ data, frequencyReference }: { data: { ScanID?: number[] }; frequencyReference: string }) => <div data-spectrum={data.ScanID?.[0]}>{frequencyReference}</div> }));
let container: HTMLDivElement, root: Root;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); client.request.mockReset(); vi.stubGlobal("fetch", client.request); container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const mount = async (scanid?: number, freqmode?: number) => { await act(async () => { root.render(<L1BPlots scanid={scanid} freqmode={freqmode} path={scanid === undefined ? null : `/rest_api/v5/level1/${freqmode}/${scanid}/L1b/?backend=AC2&release_id=fixture`} release={release} />); }); };

describe("Level 1 spectrum request selection", () => {
  it("does not invent IDs or an epoch time before selection", async () => {
    await mount();
    expect(client.request).not.toHaveBeenCalled();
    expect(container.textContent).toContain("Select a day and frequency mode");
    expect(container.textContent).not.toContain("1858");
  });
  it("accepts valid zero identifiers and explicitly preserves the legacy first-LO contract", async () => {
    client.request.mockResolvedValue(success({ ScanID: [0] })); await mount(0, 0);
    expect(client.request).toHaveBeenCalledWith("/rest_api/v5/level1/0/0/L1b/?backend=AC2&release_id=fixture", expect.objectContaining({ signal: expect.any(AbortSignal) }));
    expect(container.querySelector('[data-spectrum="0"]')?.textContent).toBe("first");
    act(() => { Array.from(container.querySelectorAll("button")).find((button) => button.getAttribute("aria-label") === "Download")?.click(); });
    expect(document.body.textContent).toContain("UTC time unavailable");
  });
  it.each([
    [{ "X-Odin-Source": "postgres", "X-Odin-Release": "fixture" }, "unverified source"],
    [{ "X-Odin-Source": "s3-parquet-export", "X-Odin-Release": "different", "X-Odin-Manifest-SHA256": "a".repeat(64), "X-Odin-Validation": "pending" }, "release changed"],
    [{ "X-Odin-Source": "s3-parquet-export", "X-Odin-Release": "fixture", "X-Odin-Manifest-SHA256": "b".repeat(64), "X-Odin-Validation": "pending" }, "release changed"],
    [{ "X-Odin-Source": "s3-parquet-migration", "X-Odin-Release": "fixture", "X-Odin-Manifest-SHA256": "a".repeat(64) }, "release changed"],
    [{ "X-Odin-Source": "s3-parquet-export", "X-Odin-Release": "fixture", "X-Odin-Manifest-SHA256": "a".repeat(64) }, "unverified source"],
  ] as const)("rejects an unrelated source or release", async (headers, message) => {
    client.request.mockResolvedValue(new Response(JSON.stringify({ Type: "L1b", Count: null, Data: { ScanID: [9] } }), { headers }));
    await mount(9, 1);
    expect(container.textContent).toContain(message);
    expect(container.querySelector("[data-spectrum]")).toBeNull();
    expect(client.request).toHaveBeenCalledTimes(1);
  });
  it("clears the previous scan while loading and ignores a response after its selection was abandoned", async () => {
    let first: (value: unknown) => void = () => {};
    client.request.mockImplementationOnce(() => new Promise((resolve) => { first = resolve; }));
    await mount(1, 2);
    client.request.mockResolvedValue(success({ ScanID: [2] })); await mount(2, 2);
    await act(async () => { first(success({ ScanID: [1] })); });
    expect(container.querySelector('[data-spectrum="1"]')).toBeNull();
    expect(container.querySelector('[data-spectrum="2"]')).not.toBeNull();
    client.request.mockImplementationOnce(() => new Promise(() => {})); await mount(3, 2);
    expect(container.querySelector('[data-spectrum="2"]')).toBeNull();
    expect(container.textContent).toContain("Loading spectra");
  });
  it("distinguishes request failure from empty spectra and permits retry", async () => {
    client.request.mockRejectedValueOnce(new Error("Unavailable")); await mount(1, 2);
    expect(container.textContent).toContain("Spectra could not be loaded");
    client.request.mockResolvedValueOnce(success({ ScanID: [1] }));
    await act(async () => { Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Retry")?.click(); });
    expect(container.querySelector('[data-spectrum="1"]')).not.toBeNull();
  });
});
