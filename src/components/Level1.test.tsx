import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Level1 } from "./Level1";
import type { DistributionState } from "../hooks/Level2Stats";

const client = vi.hoisted(() => ({ request: vi.fn(), navigate: vi.fn(), year: undefined as string | undefined, month: undefined as string | undefined }));
vi.mock("../odinApi/cloud_client", () => ({ createApiClient: () => ({ l2_distribution_distribution_get: client.request }) }));
vi.mock("react-router-dom", () => ({ useParams: () => ({ year: client.year, month: client.month }), useNavigate: () => client.navigate }));
vi.mock("./StackedBarPlottCompare", () => ({ default: ({ distribution, updateYear, updateMonth }: {
  distribution: DistributionState; updateYear?: (year: number) => void; updateMonth?: (month: number) => void;
}) => <><pre>{JSON.stringify(distribution)}</pre>{updateYear && <button onClick={() => updateYear(2015)}>Select 2015</button>}
  {updateMonth && <button onClick={() => updateMonth(2)}>Select February</button>}</> }));
let container: HTMLDivElement, root: Root;
const mount = async () => { await act(async () => { root.render(<Level1 selectedModes={null} onModeChange={vi.fn()} />); }); };
const request = ({ queries }: { queries: { year?: number; month?: number } }) => Promise.resolve({
  snapshot_id: "test", granularity: queries.month ? "day" : queries.year ? "month" : "year", modes: [1], rows: [],
});
beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.stubGlobal("fetch", vi.fn().mockImplementation(() => Promise.resolve(new Response(null, { status: 503 }))));
  client.request.mockReset().mockImplementation(request); client.navigate.mockReset(); client.year = undefined; client.month = undefined;
  container = document.createElement("div"); document.body.appendChild(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });
describe("statistics drilldown", () => {
  it("adds one distribution request per opened scale and retains the parent results during navigation", async () => {
    await mount(); expect(client.request).toHaveBeenCalledTimes(1);
    expect(client.request.mock.calls[0][0].queries).toEqual({ year: undefined, month: undefined });
    act(() => Array.from(container.querySelectorAll("button")).find(b => b.textContent === "Select 2015")!.click());
    expect(client.navigate).toHaveBeenLastCalledWith("/level1/statistics/2015", { state: { focusTarget: "statistics-monthly" } });
    client.year = "2015"; await mount(); expect(client.request).toHaveBeenCalledTimes(2);
    act(() => Array.from(container.querySelectorAll("button")).find(b => b.textContent === "Select February")!.click());
    expect(client.navigate).toHaveBeenLastCalledWith("/level1/statistics/2015/2", { state: { focusTarget: "statistics-daily" } });
    client.month = "02"; await mount(); expect(client.request).toHaveBeenCalledTimes(3);
    expect(client.request.mock.calls[2][0].queries).toEqual({ year: 2015, month: 2 });
    expect(container.textContent).toContain("2015-02 daily distribution"); expect(container.querySelectorAll("pre")).toHaveLength(3);
    expect([...container.querySelectorAll("h2")].map(heading => heading.textContent)).toEqual([
      "Annual distribution", "2015 monthly distribution vs. L2", "2015-02 daily distribution vs. L2",
    ]);
    client.year = undefined; client.month = undefined; await mount();
    expect(container.querySelectorAll("pre")).toHaveLength(1); expect(client.request).toHaveBeenCalledTimes(3);
  });
  it("defers monthly heading focus until the annual data above it have finished loading", async () => {
    client.year = "2015";
    let resolveAnnual!: (response: Awaited<ReturnType<typeof request>>) => void;
    client.request.mockImplementation(options => options.queries.year ? request(options) : new Promise(resolve => { resolveAnnual = resolve; }));
    await mount();
    const heading = container.querySelector("#statistics-monthly")!;
    expect(heading.hasAttribute("data-focus-pending")).toBe(true);
    await act(async () => resolveAnnual(await request({ queries: {} })));
    expect(heading.hasAttribute("data-focus-pending")).toBe(false);
  });
  it("loads a directly opened daily view using the verified Level 1 release", async () => {
    client.year = "2016"; client.month = "02";
    const calls: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (path: string) => {
      calls.push(path);
      const calendar = path.includes("period_info");
      const data = calendar ? { Type: "PeriodInfo", Count: 0, Data: [] }
        : path.includes("?year=") ? { Year: 2016, Months: [2], Data: {} } : { Years: [2016], Data: {} };
      return new Response(JSON.stringify(data), { headers: {
        "X-Odin-Source": calendar ? "s3-measurements-cache" : "s3-statistics",
        "X-Odin-Release": "published-l1", "X-Odin-Statistics-Manifest-SHA256": "a".repeat(64),
      } });
    }));
    await mount();
    expect(calls.filter(path => path.includes("period_info"))).toEqual(["/rest_api/v5/period_info/2016/02/01/?length=29&release_id=published-l1"]);
  });
  it("rejects malformed drilldowns without issuing a request for the invalid period", async () => {
    client.year = "2015invalid"; client.month = "13"; await mount();
    expect(client.request).toHaveBeenCalledTimes(1); expect(container.textContent).toContain("requested comparison year is invalid");
    expect(container.textContent).toContain("requested comparison month is invalid");
  });
});
