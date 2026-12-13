// Run against a local Vite server: ODIN_UI_URL=http://127.0.0.1:5176 node tests/statistics-tooltips.browser.mjs
// All statistics responses are deterministic fixtures; no scientific requests reach production.
import { statisticsHeaders } from "./public-calendar-fixture.mjs";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { launchBrowser } from "./browser-launcher.mjs";

const origin = process.env.ODIN_UI_URL ?? "http://127.0.0.1:5176";
assert.ok(["127.0.0.1", "localhost", "[::1]"].includes(new URL(origin).hostname));
const output = process.env.ODIN_STATS_QA_DIR ?? "/tmp/odin-stats-001";
await mkdir(output, { recursive: true });
const years = [2001, 2007, 2015, 2019, 2023, 2025];
const months = Array.from({ length: 12 }, (_, index) => index + 1);
const annual = { Years: years, Data: {
  "1": years.map((year, index) => [year, year === 2019 ? 0 : 12000 + index * 1000]),
  "2": years.map((year, index) => [year, year === 2019 ? 0 : 6000 + index * 500]),
  "null": [[2001, null]],
} };
const monthly = { Year: 2023, Months: months, Data: {
  "1": months.map((month) => [month, 1200 + month * 100]),
  "2": months.map((month) => [month, month === 2 ? null : month === 3 ? 0 : month === 4 ? -200 : 600 + month * 50]),
} };
const requests = [];
const allFixtureModes = [1, 2, 8, 13, 14, 17, 19, 21, 22, 23, 24, 25, 29, 102, 113, 119, 121];
function distribution(url) {
  const year = url.searchParams.get("year");
  const month = url.searchParams.get("month");
  const granularity = month ? "day" : year ? "month" : "year";
  const groups = month ? [1] : year ? months : years;
  const modes = [1, 2];
  const rows = groups.flatMap(group => modes.map(freqmode => {
    const period = [year ?? group, String(month ?? (year ? group : 1)).padStart(2, "0"), "01"].join("-");
    const count = year ? (freqmode === 1 ? 600 + group * 50 : 300 + group * 25) : (freqmode === 1 ? 8000 : 3500);
    return { period, freqmode, count };
  }));
  return { snapshot_id: "fixture-counts", granularity, modes, rows };
}
const receipt = { fixtureOnly: true, origin, completed: false, cases: [], interactions: [], errors: [] };
const browser = await launchBrowser();
receipt.browser = browser.version();
receipt.browserName = process.env.ODIN_UI_BROWSER ?? "chromium";
receipt.browserEngine = browser.browserType().name();
const context = await browser.newContext();
const fixtureRoute = async (route) => {
  const url = new URL(route.request().url());
  if (url.origin !== origin) return route.abort();
  if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/rest_api/")) requests.push(url.pathname + url.search);
  if (url.pathname === "/rest_api/v5/statistics/freqmode/timeline/") {
    const requestedYear = url.searchParams.get("year");
    return route.fulfill({ headers: statisticsHeaders, json: requestedYear ? { ...monthly, Year: Number(requestedYear) } : annual });
  }
  if (url.pathname === "/api/distribution") return route.fulfill({ json: distribution(url) });
  if (url.pathname.startsWith("/rest_api/v5/period_info/")) {
    const [, year, month] = url.pathname.match(/period_info\/(\d{4})\/(\d{1,2})\//);
    const Date = [year, month.padStart(2, "0"), "01"].join("-");
    const Data = allFixtureModes.map(FreqMode => ({ Date, Backend: "AC1", FreqMode, NumScan: FreqMode }));
    Data.push({ Date, Backend: "AC2", FreqMode: 1, NumScan: 2 });
    return route.fulfill({ headers: { ...statisticsHeaders, "X-Odin-Source": "s3-measurements-cache" },
      json: { Type: "PeriodInfo", Count: Data.length, Data } });
  }
  if (url.pathname.startsWith("/rest_api/") || url.pathname.startsWith("/api/")) {
    return route.fulfill({ status: 503, json: { detail: "Unexpected API request in local statistics test" } });
  }
  return route.continue();
};
await context.route("**/*", fixtureRoute);
const page = await context.newPage();
page.setDefaultTimeout(10000);
page.on("pageerror", (error) => receipt.errors.push(error.message));
const annualChart = () => page.locator('svg[data-granularity="year"]');
const monthlyChart = () => page.locator('svg[data-granularity="month"]');
const dailyChart = () => page.locator('svg[data-granularity="day"]');
const tooltip = () => page.getByRole("tooltip");
const settle = async () => {
  await monthlyChart().locator('rect[data-level="1"][data-mode="1"]').first().waitFor();
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
};
const measure = () => page.evaluate(() => ({
  width: document.documentElement.scrollWidth,
  height: document.documentElement.scrollHeight,
  x: scrollX, y: scrollY,
}));
const withinViewport = async () => {
  await tooltip().waitFor();
  await page.waitForFunction(() => {
    const element = document.querySelector('[role="tooltip"]');
    if (!element) return false;
    const rect = element.getBoundingClientRect();
    return rect.left >= 7 && rect.top >= 7 && rect.right <= innerWidth - 7 && rect.bottom <= innerHeight - 7;
  });
};
const pointAt = async (element) => {
  const rect = await element.boundingBox();
  assert.ok(rect && rect.width > 0 && rect.height > 0);
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
  await withinViewport();
};

try {
  for (const theme of process.env.ODIN_STATS_QA_INTERACTIONS_ONLY ? [] : ["light", "dark"]) {
    await page.goto(origin);
    await page.evaluate((value) => localStorage.setItem("themeMode", value), theme);
    for (const viewport of [{ width: 320, height: 900 }, { width: 390, height: 900 }, { width: 834, height: 900 }, { width: 1440, height: 900 }, { width: 390, height: 520 }]) {
      await page.setViewportSize(viewport);
      await page.goto(`${origin}/level1/statistics/2023`);
      await settle();
      assert.ok((await measure()).width <= viewport.width, "Page overflows before hover");
      const filled = await monthlyChart().locator('rect[data-level="2"]').evaluateAll((bars) => bars.every((bar) => {
        const color = getComputedStyle(bar).fill;
        return color !== "none" && color !== "transparent" && color !== "rgba(0, 0, 0, 0)";
      }));
      assert.ok(filled, "Level 2 bars must be filled");
      for (const [name, chart, groups] of [["annual", annualChart(), [2001, 2015, 2025]], ["monthly", monthlyChart(), [1, 6, 12]]]) {
        await chart.evaluate((element) => element.scrollIntoView({ block: "center" }));
        await page.mouse.move(0, 0);
        await page.waitForTimeout(100);
        const before = await measure();
        for (const group of [...groups, ...groups.slice().reverse()]) {
          for (const level of [1, 2]) {
            const bar = chart.locator(`rect[data-level="${level}"][data-mode="1"][data-group="${group}"]`);
            await pointAt(bar);
            assert.deepEqual(await measure(), before, `${theme} ${viewport.width}x${viewport.height} ${name}: hovering must not change page dimensions or scroll position`);
            assert.match(await tooltip().innerText(), /FM 1/);
            if (name === "monthly") assert.match(await tooltip().innerText(), /2023/);
          }
        }
        receipt.cases.push({ theme, ...viewport, chart: name, stableDimensions: before, boundedTooltips: true });
        if ([390, 1440].includes(viewport.width) && viewport.height === 900 && name === "monthly") {
          await page.screenshot({ path: `${output}/${theme}-${viewport.width}-monthly.png` });
        }
        await page.mouse.move(0, 0);
        await tooltip().waitFor({ state: "hidden" });
      }
    }
  }

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(`${origin}/level1/statistics/2023`);
  await settle();
  await monthlyChart().evaluate((element) => element.scrollIntoView({ block: "center" }));
  const january = monthlyChart().locator('rect[data-level="2"][data-mode="1"][data-group="1"]');
  await page.mouse.move(0, 0);
  await page.waitForTimeout(100);
  await pointAt(january);
  await page.keyboard.press("Escape");
  await tooltip().waitFor({ state: "hidden" });
  receipt.interactions.push("Escape dismisses a mouse tooltip without moving focus to its bar");
  await january.focus();
  await withinViewport();
  assert.match(await tooltip().innerText(), /view daily statistics for January 2023/i);
  assert.match(await tooltip().innerText(), /1,300/);
  assert.match(await tooltip().innerText(), /650/);
  assert.match(await tooltip().innerText(), /50 %/);
  assert.ok(await january.getAttribute("aria-describedby"), "Focused bar describes its tooltip");
  await page.keyboard.press("Escape");
  await tooltip().waitFor({ state: "hidden" });
  await page.keyboard.press("Enter");
  await page.waitForURL("**/level1/statistics/2023/1");
  await page.locator("#statistics-daily:focus").waitFor();
  await dailyChart().locator('rect[data-level="2"][data-mode="1"][data-group="1"][data-count="650"]').waitFor();
  assert.equal(await page.getByRole("dialog", { name: "Inspect counts" }).count(), 0);
  await page.goBack();
  await page.waitForURL("**/level1/statistics/2023");
  const monthlyPanel = page.locator(".MuiPaper-root").filter({ has: monthlyChart() });
  await monthlyPanel.getByRole("button", { name: "Inspect counts", exact: true }).click();
  await page.getByRole("dialog", { name: "Inspect counts" }).waitFor();
  assert.match(await page.getByRole("dialog", { name: "Inspect counts" }).innerText(), /L2 count: 650/);
  // During the entrance animation WebKit can release the pointer outside the
  // moving close button, even when the press started on it.
  await page.waitForFunction(() => {
    const dialog = document.querySelector('.MuiPopover-paper[role="dialog"]');
    if (!dialog) return false;
    const style = getComputedStyle(dialog);
    return style.opacity === "1" && style.transform === "none";
  });
  await page.getByRole("button", { name: "Close Inspect counts", exact: true }).click();
  await page.getByRole("dialog", { name: "Inspect counts" }).waitFor({ state: "hidden" });
  await page.locator(".MuiPopover-root").waitFor({ state: "detached" });
  receipt.interactions.push("Enter on the colored L2 month bar opens the daily chart; the monthly Inspect counts button still shows the exact count");

  const missing = monthlyChart().locator('[data-level="1"][data-mode="2"][data-group="2"]');
  await missing.focus(); await withinViewport();
  assert.match(await tooltip().innerText(), /Missing/);
  const zero = monthlyChart().locator('[data-level="1"][data-mode="2"][data-group="3"]');
  await zero.focus(); await withinViewport();
  assert.match(await tooltip().innerText(), /L1[^\d]*0/);
  const negative = monthlyChart().locator('[data-level="1"][data-mode="2"][data-group="4"]');
  await negative.focus(); await withinViewport();
  assert.match(await tooltip().innerText(), /-200/);
  assert.match(await tooltip().innerText(), /400/);
  assert.doesNotMatch(await tooltip().innerText(), /50 %/);
  receipt.interactions.push("Missing, zero and negative counts remain distinct; undefined ratios are not percentages");
  await page.keyboard.press("Escape");
  await page.mouse.move(0, 0);
  await pointAt(january);
  await page.mouse.wheel(0, 60);
  await tooltip().waitFor({ state: "hidden" });
  receipt.interactions.push("Scrolling dismisses stale pointer details");

  // A real touch context separates a single tap on a month from inspection of a day.
  const touchContext = await browser.newContext({ hasTouch: true, isMobile: true, viewport: { width: 390, height: 900 } });
  await touchContext.route("**/*", fixtureRoute);
  const touchPage = await touchContext.newPage();
  touchPage.on("pageerror", (error) => receipt.errors.push(error.message));
  await touchPage.goto(`${origin}/level1/statistics/2023`);
  await touchPage.locator('svg[data-granularity="month"] rect[data-level="2"][data-mode="1"][data-group="4"]').tap();
  await touchPage.waitForURL("**/level1/statistics/2023/4");
  await touchPage.locator("#statistics-daily:focus").waitFor();
  assert.equal(await touchPage.getByRole("dialog", { name: "Inspect counts" }).count(), 0);
  await touchPage.locator('svg[data-granularity="day"] rect[data-level="2"][data-mode="1"][data-group="1"][data-count="650"]').tap();
  const dayInspector = touchPage.getByRole("dialog", { name: "Inspect counts" });
  await dayInspector.waitFor();
  assert.match(await dayInspector.innerText(), /L2 count: 650/);
  assert.equal(await dayInspector.getByRole("link", { name: "Open Level 2 scans" }).getAttribute("href"), "/level2/calendar/2023/4/1/1");
  receipt.interactions.push("One tap on an April L2 bar opens its daily chart, where a day tap inspects counts and links to the scans");
  await touchPage.goto(`${origin}/explore`);
  await touchPage.locator('[data-year-target="2019"]').tap({ position: { x: 8, y: 30 } });
  await touchPage.waitForURL("**/level1/statistics/2019");
  await touchPage.getByRole("heading", { name: /2019 monthly distribution/ }).waitFor();
  await touchPage.locator('svg[data-granularity="month"] [data-count-state="value"]').first().waitFor();
  await touchPage.locator('svg[data-granularity="month"] [data-month-target="1"]').tap({ position: { x: 2, y: 1 } });
  await touchPage.locator('svg[data-granularity="day"] rect[data-level="2"][data-mode="1"]').first().waitFor();
  await touchPage.goBack();
  await touchPage.waitForURL("**/level1/statistics/2019");
  receipt.interactions.push("One tap in a zero-count year column opens its monthly statistics from Explore");
  await touchContext.close();

  await page.goto(`${origin}/level1/statistics`);
  await annualChart().locator('rect[data-mode="1"]').first().waitFor();
  await annualChart().evaluate((element) => element.scrollIntoView({ block: "center" }));
  await page.mouse.move(0, 0);
  await page.waitForTimeout(100);
  const annualBefore = await measure();
  await pointAt(annualChart().locator('rect[data-level="1"][data-mode="1"][data-group="2025"]'));
  assert.match(await tooltip().innerText(), /2025/);
  assert.deepEqual(await measure(), annualBefore);
  assert.equal(await monthlyChart().count(), 0);
  receipt.interactions.push("Full-width annual route keeps tooltip bounded and page dimensions stable");
  await annualChart().locator('rect[data-level="1"][data-group="2025"]').first().click();
  await page.waitForURL("**/level1/statistics/2025");
  await settle();
  await annualChart().locator('[data-year-target="2023"]').focus();
  await page.keyboard.press("Enter");
  await page.waitForURL("**/level1/statistics/2023");
  await settle();
  receipt.interactions.push("Annual bar click and keyboard year activation navigate directly to the chosen month comparison");

  const filterButton = page.getByRole("button", { name: "Frequency modes", exact: true });
  const picker = page.getByRole("dialog", { name: "Frequency modes" });
  const visibleModes = (chart) => chart.locator("[data-mode]").evaluateAll((marks) =>
    [...new Set(marks.map((mark) => mark.getAttribute("data-mode")))].sort());
  await page.goto(`${origin}/level1/statistics`);
  const annualBar = annualChart().locator('rect[data-level="1"][data-group="2025"][data-mode="2"]');
  await annualBar.waitFor();
  const originalHeight = Number(await annualBar.getAttribute("height"));
  await filterButton.focus();
  await page.keyboard.press("Enter");
  assert.ok(await picker.getByRole("checkbox", { name: "Unspecified frequency mode", exact: true }).isChecked());
  await picker.getByRole("button", { name: "Clear all", exact: true }).click();
  const fm2 = picker.getByRole("checkbox", { name: "FM 2", exact: true });
  await fm2.focus();
  await page.keyboard.press("Space");
  assert.ok(await fm2.isChecked());
  await page.keyboard.press("Escape");
  await annualBar.waitFor();
  assert.deepEqual(await visibleModes(annualChart()), ["2"]);
  assert.ok(Number(await annualBar.getAttribute("height")) > originalHeight, "Annual axis rescales for FM 2");

  await annualChart().locator('[data-year-target="2023"]').focus();
  await page.keyboard.press("Enter");
  const monthBar = monthlyChart().locator('rect[data-group="1"][data-mode="2"][data-level="2"]');
  await monthBar.waitFor();
  assert.deepEqual(await visibleModes(monthlyChart()), ["2"]);
  assert.deepEqual(await visibleModes(annualChart()), ["2"]);
  assert.equal(await monthBar.getAttribute("data-count"), "325");
  await monthlyPanel.getByRole("button", { name: "View count table", exact: true }).click();
  const table = page.getByRole("table", { name: "Frequency mode counts" });
  const tableModes = await table.locator("tbody tr td:nth-child(2)").allTextContents();
  assert.deepEqual(tableModes, months.map(() => "2"));
  await page.getByRole("button", { name: "Close", exact: true }).click();

  await page.setViewportSize({ width: 390, height: 900 });
  await filterButton.click();
  await picker.getByRole("checkbox", { name: "FM 1", exact: true }).check();
  await picker.getByRole("button", { name: "Close Frequency modes" }).click();
  assert.deepEqual(await visibleModes(annualChart()), ["1", "2"]);
  assert.deepEqual(await visibleModes(monthlyChart()), ["1", "2"]);
  assert.ok((await measure()).width <= 390, "Selected modes fit on mobile");
  await page.getByRole("button", { name: "Clear comparison", exact: true }).click();
  await page.waitForURL("**/level1/statistics");
  await monthlyChart().waitFor({ state: "detached" });
  await annualBar.waitFor();
  assert.deepEqual(await visibleModes(annualChart()), ["1", "2"]);
  await filterButton.click();
  await picker.getByRole("button", { name: "Clear all", exact: true }).click();
  await picker.getByRole("button", { name: "Close Frequency modes" }).click();
  assert.deepEqual(await visibleModes(annualChart()), []);
  await filterButton.click();
  await picker.getByRole("button", { name: "Select all", exact: true }).click();
  await picker.getByRole("button", { name: "Close Frequency modes" }).click();
  await annualBar.waitFor();
  assert.deepEqual(await visibleModes(annualChart()), ["1", "2", "null"]);
  receipt.interactions.push("Mode filtering rescales counts, follows year navigation, supports keyboard and mobile multi-selection, and resets to all modes");

  async function checkPanelOrder(granularities, width) {
    const charts = await page.locator("svg[data-granularity]").evaluateAll(elements => elements.map(chart => {
      const { left, right, top, bottom } = (chart.closest(".MuiPaper-root") ?? chart).getBoundingClientRect();
      return { level: chart.getAttribute("data-granularity"), left, right, top, bottom };
    }));
    assert.deepEqual(charts.map(chart => chart.level), granularities, "DOM reading order");
    for (let index = 1; index < charts.length; index++) {
      const previous = charts[index - 1], current = charts[index];
      const nextRow = previous.bottom <= current.top + 1;
      const sameRow = Math.abs(previous.top - current.top) <= 1 && previous.right <= current.left + 1;
      assert.ok(nextRow || (width >= 1200 && sameRow), `Unexpected visual order at ${width}px: ${JSON.stringify(charts)}`);
    }
  }

  async function checkSelectedCounts(chart, group, l1, l2) {
    for (const [level, count] of [[1, l1], [2, l2]]) {
      await chart.locator(`[data-mode="2"][data-level="${level}"][data-group="${group}"][data-count="${count}"]`).waitFor();
    }
    assert.deepEqual(await visibleModes(chart), ["2"], "Every rendered mark matches the Explore filter");
  }

  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/explore`);
    await annualChart().locator('[data-mode="1"][data-level="2"]').first().waitFor();
    await filterButton.click();
    await picker.getByRole("button", { name: "Clear all", exact: true }).click();
    await picker.getByRole("checkbox", { name: "FM 2", exact: true }).check();
    await picker.getByRole("button", { name: "Close Frequency modes" }).click();
    await checkSelectedCounts(annualChart(), 2023, 8000, 3500);

    await annualChart().locator('[data-year-target="2023"]').press("Enter");
    await page.waitForURL(url => url.pathname === "/level1/statistics/2023");
    await page.locator("#statistics-monthly:focus").waitFor();
    await checkSelectedCounts(annualChart(), 2023, 8000, 3500);
    await checkSelectedCounts(monthlyChart(), 1, 650, 325);
    await checkPanelOrder(["year", "month"], width);

    const bar = monthlyChart().locator(`rect[data-group="1"][data-mode="2"][data-level="${width === 1440 ? 1 : 2}"]`);
    if (width === 1440) await bar.click();
    else await bar.press("Space");
    await page.waitForURL(url => url.pathname === "/level1/statistics/2023/1");
    await page.locator("#statistics-daily:focus").waitFor();
    await checkSelectedCounts(annualChart(), 2023, 8000, 3500);
    await checkSelectedCounts(monthlyChart(), 1, 650, 325);
    await checkSelectedCounts(dailyChart(), 1, 2, 325);
    await checkPanelOrder(["year", "month", "day"], width);

    await page.goBack();
    await page.waitForURL(url => url.pathname === "/level1/statistics/2023");
    await checkSelectedCounts(monthlyChart(), 1, 650, 325);
    await page.goBack();
    await page.waitForURL(url => url.pathname === "/explore");
    await checkSelectedCounts(annualChart(), 2023, 8000, 3500);
    await filterButton.click();
    assert.deepEqual(await picker.getByRole("checkbox", { checked: true }).evaluateAll(inputs =>
      inputs.map(input => input.labels[0].textContent.trim())), ["FM 2"]);
    await picker.getByRole("button", { name: "Select all", exact: true }).click();
    await picker.getByRole("button", { name: "Close Frequency modes" }).click();
    receipt.interactions.push(`Explore FM 2 selection, exact L1/L2 counts, annual → monthly → daily order and Back verified at ${width}px`);
  }

  // On a phone the annual plot sits above the drill-down target. Hold both
  // annual responses on the second visit so the month renders before that plot.
  await page.setViewportSize({ width: 390, height: 900 });
  const isAnnual = url => url.origin === origin && !url.searchParams.has("year") &&
    ["/api/distribution", "/rest_api/v5/statistics/freqmode/timeline/"].includes(url.pathname);
  const expandedAnnual = { Years: [2023], Data: Object.fromEntries(allFixtureModes.map(mode => [mode, [[2023, mode]]])) };
  const annualGate = Promise.withResolvers();
  let holdAnnual = false;
  await page.route(isAnnual, async route => {
    if (holdAnnual) await annualGate.promise;
    if (new URL(route.request().url()).pathname === "/api/distribution") {
      return route.fulfill({ json: { snapshot_id: "fixture-counts", granularity: "year", modes: allFixtureModes,
        rows: allFixtureModes.map(freqmode => ({ period: "2023-01-01", freqmode, count: freqmode })) } });
    }
    return route.fulfill({ headers: statisticsHeaders, json: expandedAnnual });
  });
  try {
    await page.goto(`${origin}/explore`);
    await annualChart().locator('[data-level="2"][data-mode="121"][data-count="121"]').waitFor();
    holdAnnual = true;
    const repeatedRequests = ["/api/distribution", "/rest_api/v5/statistics/freqmode/timeline/"].map(path =>
      page.waitForRequest(request => {
        const url = new URL(request.url());
        return isAnnual(url) && url.pathname === path;
      }));
    await Promise.all([...repeatedRequests, annualChart().locator('[data-year-target="2023"]').press("Enter")]);
    await page.waitForURL(url => url.pathname === "/level1/statistics/2023");
    await monthlyChart().locator('[data-group="1"][data-level="1"][data-mode="2"][data-count="650"]').waitFor();
    await monthlyChart().locator('[data-group="1"][data-level="2"][data-mode="2"][data-count="325"]').waitFor();
    assert.equal(await annualChart().count(), 0, "Both annual responses remain gated until the month is populated");
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    annualGate.resolve();
    await annualChart().locator('[data-level="1"][data-mode="121"][data-count="121"]').waitFor();
    await annualChart().locator('[data-level="2"][data-mode="121"][data-count="121"]').waitFor();
    await page.locator("#statistics-monthly:focus").waitFor();
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.ok(await page.locator("#statistics-monthly").evaluate(heading => {
      const rect = heading.getBoundingClientRect();
      return document.activeElement === heading && rect.top >= -1 && rect.bottom <= innerHeight + 1;
    }), "The focused monthly heading stays inside the phone viewport after the late annual chart appears");
    receipt.interactions.push("Late annual counts on a phone keep the focused monthly heading in view");
  } finally {
    annualGate.resolve();
    await page.unroute(isAnnual);
  }

  // FM 113 is missing from the annual fixture, and FM 25 has no records in either fixture.
  const annualModes = [1, 2, 8, 13, 14, 17, 19, 21, 22, 24, 29, 119];
  const monthlyModes = [...annualModes, 23, 102, 113, 121];
  await page.route(url => url.origin === origin && url.pathname === "/rest_api/v5/statistics/freqmode/timeline/", route => {
    const year = new URL(route.request().url()).searchParams.get("year");
    const modes = year ? monthlyModes : annualModes;
    const Data = Object.fromEntries(modes.map(mode => [mode, [[year ? 1 : 2023, mode]]]));
    return route.fulfill({ headers: statisticsHeaders, json: year ? { Year: Number(year), Months: [1], Data } : { Years: [2023], Data } });
  });
  const handbook = "/documents/L1_ATBD.pdf#page=32";
  const presets = [
    ["Observing modes", "Summer mesosphere", [13, 14, 113], handbook],
    ["Observing modes", "Stratospheric", [1, 2, 102], handbook],
    ["Observing modes", "Water isotope", [8, 17, 19, 21, 119, 121], handbook],
    ["Observing modes", "Transport", [22, 23, 24, 25], handbook],
    ["Mesospheric studies", "Water vapour and temperature study", [13, 19], "https://doi.org/10.5194/amt-14-5823-2021"],
    ["Mesospheric studies", "Carbon monoxide study", [14, 22, 24], "https://doi.org/10.5194/amt-13-5013-2020"],
  ];
  await page.goto(`${origin}/level1/statistics`);
  await annualChart().locator('[data-mode="29"]').first().waitFor();
  const preset = picker.getByRole("combobox", { name: "Preset", exact: true });
  const summary = page.locator('[aria-live="polite"]');
  for (const [family, name, modes, source] of presets) {
    const requestsBeforeFilter = requests.length;
    await filterButton.click();
    assert.equal(await preset.locator(`optgroup[label="${family}"]`).getByRole("option", { name, exact: true }).count(), 1);
    await preset.selectOption({ label: name });
    await picker.locator(`a[href="${source}"]`).waitFor();
    const checked = await picker.getByRole("checkbox", { checked: true }).evaluateAll(inputs =>
      inputs.map(input => input.labels[0].textContent.trim()).sort());
    assert.deepEqual(checked, modes.map(mode => `FM ${mode}`).sort(), name);
    await picker.getByRole("button", { name: "Close Frequency modes" }).click();
    await summary.filter({ hasText: name }).waitFor();
    assert.equal(requests.length, requestsBeforeFilter, "Filters use the loaded period");
    assert.deepEqual(await visibleModes(annualChart()), modes.filter(mode => annualModes.includes(mode)).map(String).sort(), name);
    if (name === "Summer mesosphere") {
      await annualChart().locator('[data-year-target="2023"]').focus();
      await page.keyboard.press("Enter");
      await page.waitForURL("**/level1/statistics/2023");
      await monthlyChart().locator('rect[data-level="1"][data-mode="113"]').waitFor();
      await summary.filter({ hasText: name }).waitFor();
    }
    assert.deepEqual(await visibleModes(monthlyChart()), modes.filter(mode => monthlyModes.includes(mode)).map(String).sort(), name);
    await monthlyChart().locator('[data-month-target="1"]').focus();
    await page.keyboard.press("Enter");
    await page.waitForURL("**/level1/statistics/2023/1");
    await dailyChart().locator('[data-level="1"][data-count-state="value"]').first().waitFor();
    assert.deepEqual(await visibleModes(dailyChart()), modes.map(String).sort(), name);
    await summary.filter({ hasText: name }).waitFor();
    await page.goBack();
    await page.waitForURL("**/level1/statistics/2023");
    await monthlyChart().locator('[data-level="1"][data-count-state="value"]').first().waitFor();
  }
  await filterButton.click();
  await picker.getByRole("checkbox", { name: "FM 24", exact: true }).uncheck();
  assert.equal(await preset.inputValue(), "");
  assert.equal(await picker.getByRole("link").count(), 0);
  await picker.getByRole("button", { name: "Close Frequency modes" }).click();
  assert.deepEqual(await visibleModes(monthlyChart()), ["14", "22"]);
  await monthlyChart().locator('[data-month-target="1"]').focus();
  await page.keyboard.press("Enter");
  await dailyChart().locator('rect[data-level="1"][data-mode="14"]').first().waitFor();
  assert.deepEqual(await visibleModes(dailyChart()), ["14", "22"]);
  await page.goBack();
  await monthlyChart().locator('rect[data-mode="14"]').first().waitFor();
  await filterButton.click();
  await picker.getByRole("button", { name: "Select all", exact: true }).click();
  await picker.getByRole("button", { name: "Close Frequency modes" }).click();
  assert.deepEqual(await visibleModes(annualChart()), annualModes.map(String).sort());
  receipt.interactions.push("All six presets and a custom selection persist through the monthly and daily comparisons and browser Back");
  assert.ok(!requests.some(path => path.startsWith("/api/stats")), "The distribution view must use the cached metric");
  assert.deepEqual(receipt.errors, []);
  receipt.completed = true;
  console.log(JSON.stringify({ cases: receipt.cases.length, interactions: receipt.interactions, errors: receipt.errors }, null, 2));
} catch (error) {
  receipt.failure = String(error);
  receipt.failureState = await page.evaluate(() => {
    const bar = document.querySelector('svg[aria-label="Level 1 and Level 2 frequency-mode timeline"] rect[data-level="2"][data-mode="1"][data-group="1"]');
    const rect = bar?.getBoundingClientRect();
    return { scrollY, active: document.activeElement?.outerHTML, bar: bar?.outerHTML, rect: rect?.toJSON(),
      tooltips: [...document.querySelectorAll('[role="tooltip"]')].map((el) => ({ html: el.outerHTML, rect: el.getBoundingClientRect().toJSON() })),
      overlays: [...document.querySelectorAll('.MuiModal-root')].map((el) => el.outerHTML.slice(0, 1500)),
      hit: rect && document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.outerHTML,
      parents: bar && [...(function* () { let el = bar; while (el) { yield el; el = el.parentElement; } })()].map((el) => ({ tag: el.tagName, visibility: getComputedStyle(el).visibility, display: getComputedStyle(el).display, opacity: getComputedStyle(el).opacity, pointerEvents: getComputedStyle(el).pointerEvents, transform: getComputedStyle(el).transform })) };
  });
  await page.screenshot({ path: `${output}/failure.png`, fullPage: true });
  throw error;
} finally {
  await writeFile(`${output}/browser.json`, JSON.stringify(receipt, null, 2));
  await browser.close();
}
