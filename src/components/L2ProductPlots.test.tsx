import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { L2ProductPlots } from "./L2ProductPlots";

const client = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../odinApi/cloud_client", () => ({ createApiClient: () => ({ products_products_get: client.request }) }));
vi.mock("./L2Plot", () => ({ L2Plot: ({ style, data }: { style: string; data: { name: string } }) => <div data-style={style}>Plot for {data.name}</div> }));
vi.mock("./ScanZpt", () => ({ ScanZpt: ({ fm, scanid }: { fm: number; scanid: number }) => <div>Scan ZPT {fm}/{scanid}</div> }));
const product = { name: "O3", scanid: 0, data: { vmr: [1e-6], alt: [30000], meas_resp: [0.8], temp: [], pressure: [] } };
let container: HTMLDivElement, root: Root;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); client.request.mockReset(); container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const mount = async (scanid?: number, day?: string, fm = 2, deferZpt = false) => { await act(async () => { root.render(<L2ProductPlots scanid={scanid} day={day} fm={fm} deferZpt={deferZpt} />); }); };

describe("retrieved product states", () => {
  it("keeps no selection, no returned products, and request failures distinct", async () => {
    await mount(); expect(client.request).not.toHaveBeenCalled(); expect(container.textContent).toContain("Select a scan");
    expect(container.textContent).not.toContain("Scan ZPT");
    client.request.mockResolvedValueOnce([]); await mount(0, "2015-01-11"); expect(container.textContent).toContain("No retrieved products were returned for scan 0");
    expect(container.textContent).toContain("Scan ZPT 2/0");
    client.request.mockRejectedValueOnce(new Error("Unavailable")); await mount(1, "2015-01-11"); expect(container.textContent).toContain("products could not be loaded");
  });
  it("does not leave products from an old scan visible while the next scan is loading", async () => {
    client.request.mockResolvedValueOnce([product]); await mount(0, "2015-01-11"); expect(container.textContent).toContain("O3");
    client.request.mockImplementationOnce(() => new Promise(() => {})); await mount(1, "2015-01-11");
    expect(container.textContent).not.toContain("O3"); expect(container.textContent).toContain("Loading retrieved products for scan 1");
  });
  it("changes all plotted products together and retains the style for the next scan", async () => {
    client.request.mockResolvedValue([product, { ...product, name: "H2O" }]);
    await mount(0, "2015-01-11");
    expect(container.querySelectorAll('[data-style="line"]')).toHaveLength(2);
    const bars = container.querySelector<HTMLButtonElement>('[value="bars"]')!;
    act(() => bars.click());
    expect(bars.getAttribute("aria-pressed")).toBe("true");
    expect(container.querySelectorAll('[data-style="bars"]')).toHaveLength(2);
    await mount(1, "2015-01-11");
    expect(container.querySelectorAll('[data-style="bars"]')).toHaveLength(2);
    expect(client.request).toHaveBeenCalledTimes(2);
  });
  it("requests and downloads the selected mode when two observations share a scan ID", async () => {
    const scanid = 14949586069, day = "2025-02-28";
    client.request.mockResolvedValueOnce([{ ...product, name: "FM2 sample" }]);
    await mount(scanid, day, 2);
    const first = client.request.mock.calls[0][0];
    expect(first.queries).toEqual({ day, scanid, fm: 2 });
    client.request.mockResolvedValueOnce([{ ...product, name: "FM19 sample" }]);
    await mount(scanid, day, 19, true);
    expect(first.signal.aborted).toBe(true);
    expect(client.request.mock.calls[1][0].queries).toEqual({ day, scanid, fm: 19 });
    expect(container.textContent).not.toContain("FM2 sample");
    expect(container.textContent).toContain("FM19 sample");
    expect(container.textContent).not.toContain("Scan ZPT");
    expect(container.querySelector('a[href^="/api/products"]')?.getAttribute("href")).toBe(`/api/products?day=${day}&scanid=${scanid}&fm=19`);
  });
  it("shows a temperature-only retrieval with the same style and download controls", async () => {
    client.request.mockResolvedValueOnce([{ ...product, name: "Temperature" }]); await mount(0, "2015-01-11");
    expect(container.querySelector("h3")?.textContent).toBe("Atmospheric temperature");
    expect(container.textContent).toContain("Temperature · Scan 0");
    expect(container.textContent).toContain("Plot for Temperature");
    expect(container.querySelector('[value="line"]')?.getAttribute("aria-pressed")).toBe("true");
    expect(container.textContent).toContain("Download data JSON");
    expect(container.textContent).toContain("Download product JSON");
    expect(container.querySelector('a[href^="/api/products"]')?.getAttribute("href")).toBe("/api/products?day=2015-01-11&scanid=0&fm=2");
    expect(container.querySelector('[role="dialog"]')).toBeNull();
  });
});
