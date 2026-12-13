import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as scientificValues from "./plots/scientificValues";
import { ScanZpt } from "./ScanZpt";

const fetchProfile = vi.fn<typeof fetch>();
const profile = {
  Altitude: [0, 1000, 2000, 3000, 4000, 7000], Temperature: [275, null, 220, 205, 200, 190],
  Pressure: [100000, 10000, 1000, 0, null, 10], Longitude: -18.54325,
};
let container: HTMLDivElement, root: Root;
const body = (Data: unknown) => JSON.stringify({ Data, Type: "ptz", Count: null });
const mount = async (scanid = 13967376882, backend?: string) => {
  await act(async () => root.render(<ScanZpt key={`${scanid}/${backend}`} fm={2} scanid={scanid} backend={backend} />));
};
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", fetchProfile.mockReset());
  container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe("archived scan ZPT", () => {
  it("uses the selected scan and backend, independent physical axes, upward altitude and log pressure", async () => {
    const source = body(profile);
    fetchProfile.mockResolvedValue(new Response(source));
    await mount(13967376882, "AC2");
    expect(fetchProfile).toHaveBeenCalledWith("/rest_api/v5/level1/2/13967376882/ptz/?backend=AC2", expect.anything());
    const temp = container.querySelector('svg[aria-label="Scan ZPT temperature by altitude"]')!;
    const pressure = container.querySelector('svg[aria-label="Scan ZPT pressure by altitude"]')!;
    expect(temp.textContent).toContain("Temperature (K)");
    expect(pressure.textContent).toContain("Pressure (Pa, log scale)");
    expect(temp.querySelectorAll("circle")).toHaveLength(5);
    expect(temp.querySelectorAll("g > line[stroke-width='2']")).toHaveLength(2);
    const marks = [...pressure.querySelectorAll("circle")];
    expect(marks.map((mark) => mark.textContent)).toEqual(["0 km, 100000 Pa", "1 km, 10000 Pa", "2 km, 1000 Pa", "7 km, 10 Pa"]);
    const pixels = marks.map((mark) => Number(mark.getAttribute("cx")));
    expect(pixels[0] - pixels[1]).toBeCloseTo(pixels[1] - pixels[2]);
    expect(Number(marks[3].getAttribute("cy"))).toBeLessThan(Number(marks[0].getAttribute("cy")));
    expect(container.querySelector("tbody tr:nth-child(4) td:last-child")?.textContent).toBe("0");
    const save = vi.spyOn(scientificValues, "saveJson").mockImplementation(() => {});
    act(() => container.querySelector("button")!.click());
    expect(save).toHaveBeenCalledWith(source, "FM2_13967376882_AC2_ZPT.json", String);
  });

  it("distinguishes an empty scan, misaligned arrays and an archive failure, and retries", async () => {
    fetchProfile.mockResolvedValueOnce(new Response(body({})));
    await mount(); expect(container.textContent).toContain("No archived ZPT profile");
    fetchProfile.mockResolvedValueOnce(new Response(body({ ...profile, Pressure: [1] })));
    await mount(42); expect(container.textContent).toContain("unsupported ZPT profile");
    expect(container.querySelector("svg[role=img]")).toBeNull();
    fetchProfile.mockResolvedValueOnce(new Response("", { status: 503 }));
    await act(async () => container.querySelector("button")!.click());
    expect(container.textContent).toContain("HTTP 503");
    fetchProfile.mockResolvedValueOnce(new Response(body(profile)));
    await act(async () => container.querySelector("button")!.click());
    expect(container.querySelectorAll("svg[role=img]")).toHaveLength(2);
  });

  it("ignores an older response after changing scans", async () => {
    let finish!: (response: Response) => void;
    fetchProfile.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    await mount(19);
    fetchProfile.mockResolvedValueOnce(new Response(body({})));
    await mount(20);
    await act(async () => finish(new Response(body(profile))));
    expect(fetchProfile.mock.calls[0][1]?.signal?.aborted).toBe(true);
    expect(container.textContent).toContain("No archived ZPT profile");
    expect(container.querySelector("svg[role=img]")).toBeNull();
  });

  it("keeps temperatures available when pressure is missing or outside the log scale", async () => {
    fetchProfile.mockResolvedValueOnce(new Response("", { status: 404 }));
    await mount(19); expect(container.textContent).toContain("No archived ZPT profile");
    fetchProfile.mockResolvedValueOnce(new Response(body({ Altitude: [0, 1000], Temperature: [280, 270], Pressure: [null, 0] })));
    await mount(20);
    expect(container.querySelector('svg[aria-label="Scan ZPT temperature by altitude"]')).not.toBeNull();
    expect(container.querySelector('svg[aria-label="Scan ZPT pressure by altitude"]')).toBeNull();
    expect(container.textContent).toContain("No plottable pressure and altitude pairs");
  });

  it("uses the native altitude extent and labels both ends of a phone-width pressure axis", async () => {
    vi.stubGlobal("ResizeObserver", class {
      callback: (entries: { contentRect: { width: number } }[]) => void;
      constructor(callback: typeof this.callback) { this.callback = callback; }
      observe() { this.callback([{ contentRect: { width: 230 } }]); }
      disconnect() {}
    });
    fetchProfile.mockResolvedValueOnce(new Response(body({
      Altitude: [0, 25000, 150000], Temperature: [280, 220, 700], Pressure: [104000, 2500, 0.00045],
    })));
    await mount();
    for (const chart of container.querySelectorAll("svg[role=img]")) {
      expect(chart.querySelector("circle")?.getAttribute("cy")).toBe("246");
      const points = chart.querySelectorAll("circle");
      const labels = chart.querySelectorAll(".visx-axis-left .visx-axis-tick text");
      expect(points[points.length - 1].getAttribute("cy")).toBe("12");
      expect(labels[labels.length - 1].textContent).toBe("150");
    }
    const ticks = [...container.querySelectorAll('svg[aria-label*="pressure"] .visx-axis-bottom .visx-axis-tick text')].map((label) => label.textContent);
    expect(ticks[0]).toBe("1e-4");
    expect(ticks[ticks.length - 1]).toBe("1e6");
    expect(ticks.length).toBeGreaterThanOrEqual(3);

    fetchProfile.mockResolvedValueOnce(new Response(body({ Altitude: [60000], Temperature: [200], Pressure: [1] })));
    await mount(42);
    for (const sample of container.querySelectorAll("circle")) expect(sample.getAttribute("cy")).toBe("129");
  });
});
