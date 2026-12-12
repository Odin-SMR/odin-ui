import { act, type ComponentProps } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { L2Plot } from "./L2Plot";

type Product = ComponentProps<typeof L2Plot>["data"];
const product = (patch: Partial<Product["data"]> = {}): Product => ({
  name: "O3", scanid: 0,
  data: { alt: [0, 10000, 20000, 30000], vmr: [1e-6, 2e-6, 3e-6, 4e-6], meas_resp: [0.8, 0.81, 0.7, 0.9], temp: [], pressure: [], ...patch },
});
let container: HTMLDivElement, root: Root;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
const mount = (data: Product, style?: "line" | "bars") => { act(() => root.render(<L2Plot data={data} style={style} />)); };

const applyRanges = (values: string[]) => {
  act(() => { Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Axes & range")?.click(); });
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('[role="dialog"] form input'));
  act(() => { values.forEach((value, index) => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(inputs[index], value);
    inputs[index].dispatchEvent(new Event("input", { bubbles: true }));
  }); });
  act(() => { document.querySelector('[role="dialog"] form')?.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })); });
};
const tickLabels = (axis: "left" | "bottom") => Array.from(
  container.querySelectorAll(`.visx-axis-${axis} .visx-axis-tick text`), (tick) => tick.textContent,
);

describe("retrieval profile scientific contracts", () => {
  it("converts VMR to ppmv, keeps altitude upward, and treats exactly 0.8 as open", () => {
    mount(product());
    const low = container.querySelector('circle[data-level="0"]')!, high = container.querySelector('circle[data-level="3"]')!;
    expect(low.getAttribute("data-response")).toBe("at-or-below");
    expect(container.querySelector('circle[data-level="1"]')?.getAttribute("data-response")).toBe("above");
    expect(Number(high.getAttribute("cy"))).toBeLessThan(Number(low.getAttribute("cy")));
    expect(high.textContent).toContain("30 km, 4 ppmv");
    expect(container.textContent).toContain("not a pass/fail rule");
  });
  it("leaves the missing level empty without widening neighboring bars and marks unavailable response", () => {
    const data = product({ vmr: [1e-6, null, 3e-6, 4e-6], meas_resp: [0.8] });
    mount(data);
    expect(container.querySelectorAll('[data-profile-line="true"]')).toHaveLength(1);
    expect(container.querySelector('[data-from-level="2"][data-to-level="3"]')).not.toBeNull();
    expect(container.querySelector('[data-profile-bar]')).toBeNull();
    mount(data, "bars");
    expect(container.querySelector('[data-profile-line="true"]')).toBeNull();
    expect(container.querySelectorAll('[data-profile-bar="true"]')).toHaveLength(3);
    expect(container.querySelector('[data-bar-level="0"]')?.getAttribute("data-bin-upper")).toBe("5000");
    expect(container.querySelector('[data-bar-level="2"]')?.getAttribute("data-bin-lower")).toBe("15000");
    expect(container.querySelector('[data-level="1"]')).toBeNull();
    expect(container.querySelectorAll('[data-response="missing"]')).toHaveLength(2);
  });
  it("does not join across invalid or out-of-order levels and keeps original sample identities", () => {
    mount(product({ alt: [0, 30000, 20000, 10000, NaN, 40000], vmr: [0, 1e-6, 2e-6, 3e-6, 4e-6, 5e-6] }));
    expect(container.querySelectorAll('[data-profile-line]')).toHaveLength(2);
    expect(container.querySelector('[data-from-level="0"][data-to-level="1"]')).toBeNull();
    expect(container.querySelector('[data-from-level="1"][data-to-level="2"]')).not.toBeNull();
    expect(container.querySelector('[data-from-level="2"][data-to-level="3"]')).not.toBeNull();
    expect(container.querySelector('[data-level="0"]')?.textContent).toContain("0 ppmv");
    expect(container.querySelector('[data-level="5"]')).not.toBeNull();
  });
  it("pins four-significant-digit measurements with the keyboard and closes the pin without changing the product", () => {
    mount(product({ vmr: [1e-6, 1.23456789e-6, 3e-6, 4e-6] }));
    const svg = container.querySelector('svg[role="img"]')!;
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })); });
    expect(document.body.textContent).toContain("Pinned level");
    expect(document.body.textContent).toContain("1.235 ppmv");
    expect(container.querySelector('circle[data-level="1"] title')?.textContent).toContain("1.235 ppmv");
    expect(document.body.textContent).toContain("Source VMR: 0.000001235");
    expect(document.body.textContent).toContain("Measurement response: 0.81");
    act(() => { document.querySelector<HTMLButtonElement>('[aria-label="Close Inspect level"]')?.click(); });
    expect(container.querySelectorAll('[data-profile-line="true"]')).toHaveLength(3);
    act(() => { Array.from(container.querySelectorAll("button")).find((button) => button.getAttribute("aria-label") === "Inspect level")?.click(); });
    act(() => { Array.from(document.querySelectorAll("button")).find((button) => button.textContent === "Clear pin")?.click(); });
    expect(document.body.textContent).not.toContain("Pinned level");
    expect(document.body.textContent).toContain("project/version are unavailable");
  });
  it("rounds the table and sample titles while classifying the unrounded response", () => {
    mount(product({ alt: [19876.54321], vmr: [-1.23456789e-6], meas_resp: [0.800001],
      error_total: [0.123456789e-6], error_noise: [null] }));
    const point = container.querySelector('circle[data-level="0"]')!;
    expect(point.getAttribute("data-response")).toBe("above");
    expect(point.textContent).toBe("Level 0: 19.88 km, -1.235 ppmv, response 0.8");
    act(() => { Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Table")?.click(); });
    const row = container.querySelector("tbody tr")!;
    expect(Array.from(row.querySelectorAll("td"), (cell) => cell.textContent)).toEqual([
      "0", "19.88", "-1.235", "-0.000001235", "±0.1235 ppmv", "Unavailable", "0.8",
    ]);
  });

  it("provides a table for entirely missing VMR rather than a fabricated zero profile", () => {
    mount(product({ vmr: [null, null, null, null] }));
    expect(container.querySelector('svg[role="img"]')).toBeNull();
    expect(container.textContent).toContain("no finite altitude and mixing-ratio pairs");
    expect(container.querySelector('table[aria-label="Retrieval profile values"]')).not.toBeNull();
  });

  it("shows visx axes with exact profile forms closed until requested", () => {
    mount(product());
    expect(container.querySelector(".visx-axis-left")).not.toBeNull();
    expect(container.querySelector(".visx-axis-bottom")).not.toBeNull();
    expect(container.querySelector("form")).toBeNull();
    act(() => { Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Axes & range")?.click(); });
    expect(document.querySelector('[role="dialog"] form')).not.toBeNull();
    expect(document.body.textContent).toContain("Minimum altitude (km)");
  });

  it("uses round scale ticks inside explicit bounds and aligns altitude gridlines with them", () => {
    mount(product());
    applyRanges(["0.1234", "3.911", "8.412", "30.876"]);
    expect(tickLabels("bottom")).toEqual(["1", "2", "3"]);
    expect(tickLabels("left")).toEqual(["10", "15", "20", "25", "30"]);
    const svg = container.querySelector('svg[role="img"]')!;
    const gridlines = Array.from(svg.children).filter((child) => child.tagName === "line");
    const tickLines = svg.querySelectorAll(".visx-axis-left .visx-axis-tick > line");
    expect(gridlines.map((line) => line.getAttribute("y1"))).toEqual(Array.from(tickLines, (tick) => tick.getAttribute("y1")));
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Altitude: 8.412–30.88 km");
  });

  it("keeps raw positions in narrow ranges and gives both offset axes distinct labels", () => {
    const vmr = 1.234567891e-6;
    const altitude = 12345.67891;
    mount(product({ vmr: [vmr], alt: [altitude] }));
    applyRanges(["1.23456789", "1.234567895", "12.3456789", "12.34567895"]);
    for (const axis of ["left", "bottom"] as const) {
      const labels = tickLabels(axis);
      expect(labels.length).toBeGreaterThan(1);
      expect(new Set(labels).size).toBe(labels.length);
    }
    const svg = container.querySelector('svg[role="img"]')!;
    const clip = svg.querySelector("clipPath rect")!;
    const level = svg.querySelector('circle[data-level="0"]')!;
    const vx = (vmr * 1e6 - 1.23456789) / (1.234567895 - 1.23456789);
    const vy = (altitude - 12345.6789) / (12345.67895 - 12345.6789);
    expect(Number(level.getAttribute("cx"))).toBeCloseTo(Number(clip.getAttribute("x")) + vx * Number(clip.getAttribute("width")));
    expect(Number(level.getAttribute("cy"))).toBeCloseTo(Number(clip.getAttribute("y")) + (1 - vy) * Number(clip.getAttribute("height")));
    const ranges = container.querySelector('[role="status"]')?.textContent;
    expect(ranges).toContain("VMR offsets from");
    expect(ranges).toContain("Altitude offsets from");
  });

  it("plots named retrieved temperature in kelvin on its descending source grid and converts altitude bounds to km", () => {
    const data = { ...product({ alt: [48000, 45000, 41000], temp: [235.67891, 219.87654, 232], vmr: [null, null, null],
      meas_resp: [0.35, 0.94, 0.81], error_total: [0.65, 1.234567, 0], error_noise: [null, 0.345678, -1] }),
      name: "Temperature-545GHz-15to65km" };
    mount(data);
    expect(container.textContent).toContain("Temperature (K)");
    expect(container.textContent).not.toContain("ppmv");
    expect(container.querySelectorAll('[data-profile-line]')).toHaveLength(2);
    expect(container.querySelector('[data-error-level="1"]')?.getAttribute("data-error-value")).toBe("1.234567");
    expect(container.querySelector('[data-error-level="1"]')?.getAttribute("data-error-unit")).toBe("K");
    expect(tickLabels("bottom").every((label) => Number(label) > 200)).toBe(true);
    applyRanges(["215", "240", "40", "48"]);
    const svg = container.querySelector('svg[role="img"]')!;
    const clip = svg.querySelector("clipPath rect")!;
    expect(Number(svg.querySelector('circle[data-level="1"]')?.getAttribute("cy"))).toBeCloseTo(
      Number(clip.getAttribute("y")) + 3 / 8 * Number(clip.getAttribute("height")),
    );
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true })); });
    const details = container.querySelector('[role="tooltip"]')?.textContent;
    expect(details).toContain("Level 1 · Temperature-545GHz-15to65km");
    expect(details).toContain("Temperature: 219.9 K");
    expect(details).toContain("Altitude: 45 km");
    expect(details).toContain("Noise error (1σ): ±0.3457 K");
    expect(details).toContain("Grid display bounds: 43–46.5 km");
    expect(details).not.toContain("Source VMR");
    mount(data, "bars");
    expect(container.textContent).toContain("The bars start at 0 K, outside the displayed range.");
    act(() => { Array.from(container.querySelectorAll("button")).find((button) => button.textContent === "Reset")?.click(); });
    expect(container.querySelector('[role="status"]')?.textContent).toContain("Temperature: 0–");
    expect(container.querySelectorAll('[data-profile-bar]')).toHaveLength(3);
  });

  it("keeps unavailable temperatures empty even when VMR or other retrieval arrays contain values", () => {
    mount({ ...product({ temp: [], vmr: [1, 2, 3], meas_resp: [0.9] }), name: "Temperature" });
    expect(container.textContent).toContain("no finite altitude and temperature pairs");
    expect(container.querySelector('svg[role="img"]')).toBeNull();
    expect(container.querySelector("tbody tr")?.children[2].textContent).toBe("Missing");
    mount({ ...product({ temp: [250, NaN, 260], alt: [15000, 20000, 25000] }), name: "Temperature" });
    expect(container.querySelector('[data-profile-line]')).toBeNull();
    expect(container.querySelector('[data-level="0"]')).not.toBeNull();
    expect(container.querySelector('[data-level="2"]')).not.toBeNull();
  });

  it("uses zero as the bar baseline and includes signed total-error endpoints in the domain", () => {
    mount(product({ vmr: [-1e-6, 0, 3e-6, 4e-6], error_total: [2e-6, 0, -1e-6, null], error_noise: [1e-6] }), "bars");
    expect(container.querySelectorAll('[data-error-bar="true"]')).toHaveLength(2);
    expect(container.querySelector('[data-error-level="0"]')?.getAttribute("data-error-value")).toBe("2");
    expect(container.querySelector('[data-error-level="1"]')?.getAttribute("data-error-value")).toBe("0");
    expect(container.querySelector('[data-error-level="2"]')).toBeNull();
    expect(container.querySelector('[data-bar-level="1"]')?.getAttribute("width")).toBe("0");
    expect(container.querySelector('circle[data-level="1"]')).not.toBeNull();
    const negativeBar = container.querySelector('[data-bar-level="0"]')!;
    const zero = Number(container.querySelector('[data-bar-level="1"]')?.getAttribute("x"));
    expect(Number(negativeBar.getAttribute("x"))).toBeLessThan(zero);
    expect(Number(negativeBar.getAttribute("x")) + Number(negativeBar.getAttribute("width"))).toBeCloseTo(zero);
    expect(container.querySelector('[role="status"]')?.textContent).toContain("VMR: -3–4 ppmv");
    expect(container.innerHTML).not.toMatch(/(?:cx|cy|x1|x2|height|width)="(?:NaN|Infinity)/);
  });

  it("shows rounded hover details, leaves missing-level gaps unselected, and dismisses on Escape", () => {
    mount(product({ vmr: [1e-6, null, 3e-6, 4e-6], error_total: [0.25e-6], error_noise: [0.1e-6] }));
    const svg = container.querySelector<SVGSVGElement>('svg[role="img"]')!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, top: 0, left: 0, width: 640, height: 410, right: 640, bottom: 410, toJSON() {} });
    const firstY = Number(container.querySelector('circle[data-level="0"]')?.getAttribute("cy"));
    act(() => { svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 200, clientY: firstY })); });
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Source total error (1σ): ±0.25 ppmv");
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Noise error (1σ): ±0.1 ppmv");
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Grid display bounds: -5–5 km");
    expect(svg.getAttribute("aria-describedby")?.split(" ")).toContain(container.querySelector('[role="tooltip"]')?.id);
    act(() => { document.body.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "Escape" })); });
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
    act(() => { svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 200, clientY: 226.25 })); });
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
    act(() => { svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 20, clientY: firstY })); });
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
  });

  it("shows uncertainty availability in keyboard preview and retains duplicate-height identities on hover", () => {
    mount(product({ alt: [1000, 1000, 3000, 7000], error_total: [-1e-6, 0, null, 2e-6] }));
    const svg = container.querySelector<SVGSVGElement>('svg[role="img"]')!;
    act(() => { svg.dispatchEvent(new KeyboardEvent("keydown", { bubbles: true, key: "ArrowDown" })); });
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Invalid (-0.000001 source units)");
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Grid display thickness: unavailable");
    expect(container.querySelectorAll('[data-profile-line="true"]')).toHaveLength(1);
    expect(container.querySelector('[data-from-level="2"][data-to-level="3"]')).not.toBeNull();
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, top: 0, left: 0, width: 640, height: 410, right: 640, bottom: 410, toJSON() {} });
    const second = container.querySelector('circle[data-level="1"]')!;
    act(() => { svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: Number(second.getAttribute("cx")), clientY: Number(second.getAttribute("cy")) })); });
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Level 1 · O3");
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Source total error (1σ): ±0 ppmv");
    expect(container.querySelector('[role="tooltip"]')?.textContent).toContain("Noise error (1σ): Unavailable");
  });

  it("does not hover a wholly clipped level in an empty custom VMR range", () => {
    mount(product({ error_total: [0.1e-6, 0.1e-6, 0.1e-6, 0.1e-6] }));
    applyRanges(["10", "20", "-5", "35"]);
    expect(container.querySelector('[role="status"]')?.textContent).toContain("VMR: 10–20 ppmv");
    const svg = container.querySelector<SVGSVGElement>('svg[role="img"]')!;
    vi.spyOn(svg, "getBoundingClientRect").mockReturnValue({ x: 0, y: 0, top: 0, left: 0, width: 640, height: 410, right: 640, bottom: 410, toJSON() {} });
    const firstY = Number(container.querySelector('circle[data-level="0"]')?.getAttribute("cy"));
    act(() => { svg.dispatchEvent(new MouseEvent("pointermove", { bubbles: true, clientX: 200, clientY: firstY })); });
    expect(container.querySelector('[role="tooltip"]')).toBeNull();
  });

  it("starts observing when a missing profile gains valid pairs without remounting the product", () => {
    vi.stubGlobal("ResizeObserver", class {
      readonly callback: (entries: { contentRect: { width: number } }[]) => void;
      constructor(callback: (entries: { contentRect: { width: number } }[]) => void) { this.callback = callback; }
      observe() { this.callback([{ contentRect: { width: 350 } }]); }
      disconnect() {}
    });
    mount(product({ vmr: [null, null, null, null] }));
    expect(container.querySelector('svg[role="img"]')).toBeNull();
    mount(product());
    expect(container.querySelector('svg[role="img"]')?.getAttribute("viewBox")).toBe("0 0 350 410");
    expect(container.querySelector('svg[role="img"] text')?.getAttribute("font-size")).toBe("12");
  });
});
