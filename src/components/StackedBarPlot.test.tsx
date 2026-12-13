import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FrequencyTimelinePlot } from "./StackedBarPlot";
import StackedBarPlotCompare from "./StackedBarPlottCompare";
import { useFrequencyModeData, type GroupedRow, type TotalResponse, type YearResponse } from "../hooks/Level1Stats";

vi.mock("@visx/responsive", () => ({ useParentSize: () => ({ parentRef: () => {}, width: 800, height: 300 }) }));
let container: HTMLDivElement;
let root: Root;
const annual = (Data: TotalResponse["Data"]): TotalResponse => ({ Data, Years: [2015] });
function TimelineView({ year = null, level2 = [] }: { year?: number | null; level2?: GroupedRow[] }) {
  const timeline = useFrequencyModeData(year);
  return <StackedBarPlotCompare timeline={timeline} distribution={{ key: String(year), rows: level2, loading: false, error: null,
    data: level2.length ? { snapshot_id: "example", granularity: "month", modes: [1], rows: [] } : undefined }} />;
}
const render = async (element: ReactNode) => {
  await act(async () => { root.render(element); await new Promise((resolve) => setTimeout(resolve, 10)); });
};
const hover = (element: Element | null) => { expect(element).not.toBeNull(); act(() => element?.dispatchEvent(new MouseEvent("mousemove", { bubbles: true }))); };
const tooltipText = () => document.querySelector('[role="tooltip"]')?.textContent;
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container); vi.stubGlobal("fetch", vi.fn()); });
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

describe("honest timeline visualization", () => {
  it("renders NULL separately from a genuine zero and labels unspecified modes", async () => {
    await render(<FrequencyTimelinePlot data={annual({ "null": [[2015, null]], "999": [[2015, 0]] })} loading={false} error={null} />);
    const missing = container.querySelector('[data-count-state="missing"][data-mode="null"]');
    const zero = container.querySelector('[data-count-state="zero"][data-mode="999"]');
    expect(missing?.getAttribute("aria-label")).toContain("Unspecified frequency mode, Count: Missing");
    expect(missing?.hasAttribute("data-count")).toBe(false);
    expect(zero?.getAttribute("data-count")).toBe("0");
    expect(container.textContent).toContain("They have not been replaced with zero");
    hover(missing);
    expect(tooltipText()).toContain("FM Unspecified frequency mode");
    expect(tooltipText()).toContain("L1 countMissing");
    hover(zero);
    expect(tooltipText()).toContain("FM 999");
    expect(tooltipText()).toContain("L1 count0");
    act(() => zero?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(document.body.textContent).toContain("Range: Unknown");
  });
  it("places negative bars below zero with positive height and preserves known tooltips/year selection", async () => {
    const updateYear = vi.fn();
    await render(<FrequencyTimelinePlot data={annual({ "1": [[2015, 10]], "2": [[2015, -4]] })} loading={false} error={null} updateYear={updateYear} />);
    const baseline = Number(container.querySelector('[data-zero-baseline="true"]')?.getAttribute("y1"));
    const positive = container.querySelector('[data-count="10"]'), negative = container.querySelector('[data-count="-4"]');
    expect(Number(positive?.getAttribute("y"))).toBeLessThan(baseline);
    expect(Number(negative?.getAttribute("y"))).toBeGreaterThanOrEqual(baseline);
    expect(Number(negative?.getAttribute("height"))).toBeGreaterThan(0);
    act(() => negative?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(updateYear).toHaveBeenCalledWith(2015);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    const year = container.querySelector('[data-year-target="2015"]')!;
    expect(year.getAttribute("tabindex")).toBe("0");
    act(() => year.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true })));
    expect(updateYear).toHaveBeenCalledTimes(2);
    hover(positive);
    expect(document.body.textContent).toContain("ClO, O3, N2O");
    expect(document.body.textContent).toContain("501.2 - 501.6, 502 - 502.4");
  });
  it("uses the same month drill-down for signed, zero and missing marks at either level", async () => {
    const data: YearResponse = { Year: 2024, Months: [8], Data: { "1": [[8, -3]], "2": [[8, null]] } };
    const updateMonth = vi.fn();
    await render(<FrequencyTimelinePlot data={data} level2={[{ group: 8, "1": 0, "2": 1 }]} loading={false} error={null} updateMonth={updateMonth} />);
    const marks = Array.from(container.querySelectorAll('[data-count-state]'));
    expect(marks).toHaveLength(4);
    for (const mark of marks) {
      expect(mark.getAttribute("tabindex")).toBe("-1");
      act(() => mark.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    }
    const month = container.querySelector('[data-month-target="8"]')!;
    expect(month.getAttribute("tabindex")).toBe("0");
    act(() => month.dispatchEvent(new KeyboardEvent("keydown", { key: " ", bubbles: true })));
    expect(updateMonth.mock.calls).toEqual([[8], [8], [8], [8], [8]]);
    expect(document.querySelector('[role="dialog"]')).toBeNull();
  });
  it.each(["loading", "failed", "empty"])("shows %s without an observation chart or fake zeros", async (state) => {
    await render(<FrequencyTimelinePlot data={{ Data: {}, Years: [] }} loading={state === "loading"} error={state === "failed" ? "Storage request failed" : null} />);
    expect(container.querySelector('svg[aria-label*="frequency-mode timeline"]')).toBeNull();
    expect(container.textContent).toContain(state === "loading" ? "Loading Level 1 statistics" : state === "failed" ? "Statistics unavailable: Storage request failed" : "No frequency-mode records");
  });
  it("refuses to plot unsafe accumulated values instead of rounded totals", async () => {
    await render(<FrequencyTimelinePlot data={annual({ "1": [[2015, Number.MAX_SAFE_INTEGER]], "2": [[2015, 1]] })} loading={false} error={null} />);
    expect(container.textContent).toContain("stacked totals cannot be displayed exactly");
    expect(container.querySelector('svg[aria-label*="frequency-mode timeline"]')).toBeNull();
  });
  it("preserves NULL and signed L1 values in comparison while keeping valid percentage behavior", async () => {
    const data: YearResponse = { Year: 2015, Months: [1, 2, 3, 4], Data: { "1": [[1, null], [2, 0], [3, -2], [4, 2]] } };
    await render(<FrequencyTimelinePlot data={data} loading={false} error={null} level2={[{ group: 1, "1": 6 }, { group: 2, "1": 7 }, { group: 3, "1": -1 }, { group: 4, "1": 1 }]} />);
    expect(container.querySelector('[data-level="1"][data-group="1"][data-mode="1"][data-count-state="missing"]')).not.toBeNull();
    expect(container.querySelector('[data-level="1"][data-group="2"][data-mode="1"][data-count-state="zero"]')).not.toBeNull();
    expect(Number(container.querySelector('[data-level="2"][data-group="3"][data-mode="1"]')?.getAttribute("height"))).toBeGreaterThan(0);
    hover(container.querySelector('[data-level="2"][data-group="1"][data-mode="1"]'));
    expect(tooltipText()).toContain("L1 countMissing"); expect(tooltipText()).toContain("L2 count6");
    expect(tooltipText()).not.toContain("L2 / L1");
    act(() => container.querySelector('[data-level="2"][data-group="1"][data-mode="1"]')?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(document.body.textContent).toContain("L2 / L1: —");
    hover(container.querySelector('[data-level="2"][data-group="4"][data-mode="1"]'));
    act(() => container.querySelector('[data-level="2"][data-group="4"][data-mode="1"]')?.dispatchEvent(new MouseEvent("click", { bubbles: true })));
    expect(document.body.textContent).toContain("L2 / L1: 50 %");
  });
  it("treats an unavailable L2 value as missing rather than inventing a zero", async () => {
    await render(<FrequencyTimelinePlot data={annual({ "999": [[2015, 2]] })} loading={false} error={null} level2={[]} />);
    expect(container.querySelector('[data-level="2"][data-mode="999"][data-count-state="missing"]')).not.toBeNull();
    hover(container.querySelector('[data-level="1"][data-mode="999"]'));
    expect(tooltipText()).toContain("L2 countMissing");
    expect(tooltipText()).not.toContain("L2 count0");
  });
  it("shows a monthly period, four-significant-digit counts and filled L2 bars", async () => {
    const data: YearResponse = { Year: 2023, Months: [1], Data: { "1": [[1, 12341]] } };
    await render(<FrequencyTimelinePlot data={data} loading={false} error={null} level2={[{ group: 1, "1": 6170 }]} />);
    const l1 = container.querySelector('[data-level="1"][data-mode="1"]');
    const l2 = container.querySelector('[data-level="2"][data-mode="1"]');
    expect(l2?.getAttribute("fill")).toBe(l1?.getAttribute("fill"));
    expect(l2?.getAttribute("fill")).not.toBe("none");
    expect(container.textContent).toContain("L1 · left barL2 · right bar");
    hover(l2);
    expect(tooltipText()).toContain("January 2023 · FM 1");
    expect(tooltipText()).toContain("L1 count≈12,340L2 count6,170L2 / L150 %");
    expect(tooltipText()).toContain("ClO, O3, N2O");
    expect(tooltipText()).toContain("501.2 - 501.6, 502 - 502.4 GHz");
    expect(l2?.getAttribute("aria-describedby")).toBe(document.querySelector('[role="tooltip"]')?.id);
    expect(l2?.querySelector("title")).toBeNull();
    act(() => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true })));
    expect(tooltipText()).toBeUndefined();
    act(() => l1?.dispatchEvent(new FocusEvent("focusin", { bubbles: true })));
    expect(tooltipText()).toContain("January 2023");
    act(() => window.dispatchEvent(new Event("scroll")));
    expect(tooltipText()).toContain("January 2023");
    hover(l2);
    act(() => window.dispatchEvent(new Event("scroll")));
    expect(tooltipText()).toBeUndefined();
  });
  it("prints exact integers in the count table including missing cells", async () => {
    await render(<FrequencyTimelinePlot data={annual({ "1": [[2015, 9876543]], "2": [[2015, null]] })} error={null} loading={false} />);
    act(() => Array.from(container.querySelectorAll("button")).find(button => button.textContent === "View count table")!.click());
    const cells = Array.from(document.querySelectorAll("td"), cell => cell.textContent);
    expect(cells).toContain("9,876,543"); expect(cells).toContain("Missing");
  });
  it("does not attach frequency units to an unclassified mode", async () => {
    await render(<FrequencyTimelinePlot data={annual({ "0": [[2015, 1]] })} loading={false} error={null} />);
    hover(container.querySelector('[data-mode="0"]'));
    expect(tooltipText()).toContain("Range: unclassified");
    expect(tooltipText()).not.toContain("GHz");
  });
  it("both public wrappers retain their default PG routes and show HTTP errors", async () => {
    const fetch = vi.fn().mockResolvedValue(new Response("{}", { status: 503 }));
    vi.stubGlobal("fetch", fetch);
    await render(<TimelineView />);
    expect(container.textContent).toContain("HTTP 503");
    expect(fetch.mock.calls[0][0]).toBe("/rest_api/v5/statistics/freqmode/timeline/");
    await render(<TimelineView year={2015} />);
    expect(container.textContent).toContain("HTTP 503");
    expect(fetch.mock.calls[1][0]).toBe("/rest_api/v5/statistics/freqmode/timeline/?year=2015");
  });
  it("keeps independent Level 2 counts accessible when Level 1 provenance is unavailable", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify({ Year: 2015, Months: [1], Data: {} }))));
    await render(<TimelineView year={2015} level2={[{ group: 1, "1": 7, "2": null }]} />);
    expect(container.textContent).toContain("unverified S3 snapshot");
    expect(container.querySelector('[data-level="2"][data-count="7"]')).not.toBeNull();
    expect(container.querySelector('[data-level="1"][data-count-state="missing"]')).not.toBeNull();
  });
  it.each([
    { name: "duplicate annual axes", year: null, response: { Years: [2015, 2015], Data: { "1": [[2015, 10]] } } },
    { name: "duplicate annual pairs", year: null, response: { Years: [2015], Data: { "1": [[2015, 10], [2015, 20]] } } },
    { name: "annual pair outside axes", year: null, response: { Years: [2015], Data: { "1": [[2016, 10]] } } },
    { name: "duplicate monthly axes", year: 2015, response: { Year: 2015, Months: [1, 1], Data: { "1": [[1, 10]] } } },
    { name: "duplicate monthly pairs", year: 2015, response: { Year: 2015, Months: [1], Data: { "1": [[1, null], [1, 20]] } } },
    { name: "monthly pair outside axes", year: 2015, response: { Year: 2015, Months: [1], Data: { "1": [[2, -7]] } } },
    { name: "invalid monthly axes", year: 2015, response: { Year: 2015, Months: [13], Data: { "1": [[13, 10]] } } },
  ])("the hook renders unavailable for $name without plotting discarded or ambiguous values", async ({ year, response }) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(response))));
    await render(<TimelineView year={year} />);
    expect(container.textContent).toContain("Level 1 statistics unavailable: Statistics returned an unsupported timeline format.");
    expect(container.querySelector('svg[aria-label*="frequency-mode timeline"]')).toBeNull();
    expect(container.querySelector('[data-count-state]')).toBeNull();
  });
});
