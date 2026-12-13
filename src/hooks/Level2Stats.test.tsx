import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useLevel2Stats } from "./Level2Stats";

const client = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock("../odinApi/cloud_client", () => ({ createApiClient: () => ({ l2_distribution_distribution_get: client.request }) }));
let container: HTMLDivElement, root: Root;
const pin: { current: string | null } = { current: null };
function Harness({ month }: { month: number | null }) {
  const state = useLevel2Stats(2016, month, true, pin); return <pre>{JSON.stringify(state)}</pre>;
}
const render = (month: number | null = 2) => act(async () => { root.render(<Harness month={month} />); });
const state = () => JSON.parse(container.textContent ?? "{}");
const row = { period: "2016-02-29", freqmode: 102, count: 7 };
const good = { snapshot_id: "example", granularity: "day", modes: [1, 102], rows: [row] };
beforeEach(() => { vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true); pin.current = null; client.request.mockReset(); container = document.createElement("div"); root = createRoot(container); });
afterEach(() => { act(() => root.unmount()); vi.unstubAllGlobals(); });

describe("archived Level 2 scan distributions", () => {
  it("retains sparse, original-mode counts and the snapshot", async () => {
    client.request.mockResolvedValue(good); await render();
    expect(state()).toMatchObject({ rows: [{ group: 29, "102": 7 }], data: good, error: null });
    expect(pin.current).toBe("example");
  });
  it.each([
    { ...good, rows: [row, row] }, { ...good, rows: [{ ...row, count: -1 }] },
    { ...good, rows: [{ ...row, count: Number.MAX_SAFE_INTEGER + 1 }] }, { ...good, modes: [1] },
    { ...good, granularity: "month" }, { ...good, rows: [{ ...row, period: "2016-02-30" }] },
    { ...good, rows: [{ ...row, period: "2015-02-20" }] }, { ...good, modes: [102, 102] },
  ])("rejects malformed counts and periods", async response => {
    client.request.mockResolvedValue(response); await render(); expect(state().error).toBeTruthy(); expect(state().data).toBeUndefined();
  });
  it("preserves source failure and detects mixed snapshots", async () => {
    client.request.mockRejectedValueOnce(new Error("Unavailable")); await render();
    expect(state()).toMatchObject({ rows: [], error: "Unavailable" });
    pin.current = "prior";
    client.request.mockResolvedValue({ ...good, granularity: "month", rows: [] }); await render(null);
    expect(state().error).toContain("snapshot changed");
  });
});
