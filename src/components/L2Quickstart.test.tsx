import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import script from "../../public/parquet/l2-quickstart.py?raw";
import L2Quickstart from "./L2Quickstart";

let container: HTMLDivElement;
let root: Root;
const mount = async () => { await act(async () => { root.render(<MemoryRouter><L2Quickstart /></MemoryRouter>); }); };
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

describe("L2 quickstart", () => {
  it("links the checked sample, displays its interpretation and offers the full script", async () => {
    await mount();
    expect(container.querySelectorAll("h1")).toHaveLength(1);
    expect(container.querySelector("h1")!.textContent).toBe("Read one Parquet file");
    expect(container.querySelector('a[href="/parquet/l2-quickstart.py"][download]')).not.toBeNull();
    expect(container.querySelector('a[href="/data_access/files#parquet-access"]')).not.toBeNull();
    expect(container.querySelector('a[href="/data_access/files#parquet-archive"]')).not.toBeNull();
    expect(container.querySelectorAll("details")).toHaveLength(0);
    expect(container.textContent).toContain("quality flag is unknown (null)");
    expect(container.textContent).toContain("Expected result: 221 scans.");
    const sample = container.querySelector<HTMLAnchorElement>('a[download="ozone.parquet"]')!;
    const sha256 = script.match(/^SHA256 = "(.*)"$/m)![1];
    expect(sample.href).toBe(`https://odin-smr.org/parquet/releases/odin-parquet-examples-20261113/files/${sha256}.parquet`);
    const firstQuery = container.querySelector('pre[aria-label="Count scans"]')!;
    expect(firstQuery.closest("details")).toBeNull();
    expect(firstQuery.textContent).toContain("count(DISTINCT scan_id)");
    expect(firstQuery.textContent).toContain("'ozone.parquet'");
  });

  it("links each overview entry to its visible section heading", async () => {
    await mount();
    const links = Array.from(container.querySelectorAll<HTMLAnchorElement>("nav a"));
    expect(links).toHaveLength(4);
    for (const link of links) expect(container.querySelector(link.hash)?.tagName).toBe("H2");
  });

  it("copies the displayed runnable query and reports clipboard failure accessibly", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    await mount();
    const query = container.querySelector('pre[aria-label="Count scans"]')!.textContent!;
    await act(async () => { container.querySelector<HTMLButtonElement>('button[aria-label="Copy Count scans"]')!.click(); });
    expect(writeText).toHaveBeenCalledWith(query);
    expect(container.textContent).toContain("Copied.");
    writeText.mockRejectedValueOnce(new Error("Denied"));
    await act(async () => { container.querySelector<HTMLButtonElement>('button[aria-label="Copy Count scans"]')!.click(); });
    expect(Array.from(container.querySelectorAll('[role="status"]')).some((item) => item.textContent?.includes("Clipboard unavailable"))).toBe(true);
  });
});
