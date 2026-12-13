// Local, fixture-only acceptance for altitude bars and source uncertainty.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { launchBrowser } from './browser-launcher.mjs';
import { servePublicCalendar } from './public-calendar-fixture.mjs';

const origin = process.env.ODIN_UI_URL ?? 'http://127.0.0.1:5173';
assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(new URL(origin).hostname));
const output = process.env.ODIN_PROFILE_QA_DIR ?? '/tmp/odin-profile-bars-browser';
await mkdir(output, { recursive: true });
const data = {
  alt: [10000, 12000, 14000, 16000, 18000, 20000, 23000, 26000, 30000, 34000, 39000, 44000, 50000],
  vmr: [-0.1e-6, 0.3e-6, 0.8e-6, null, 2.8e-6, 4.123456789e-6, 5.4e-6, 6.2e-6, 5.6e-6, 4.1e-6, 2.4e-6, 1e-6, -0],
  meas_resp: [0.4, 0.5, 0.7, 0.8, 0.83, 0.912345678, 0.95, 0.98, 0.94, 0.89, 0.8, 0.7, 0.5],
  error_total: [0.2e-6, 0.2e-6, 0.3e-6, 0.4e-6, 0.4e-6, 0.5123456e-6, 0.6e-6, 0.7e-6, 0.6e-6, 0.5e-6, null, -0.1e-6, 0],
  error_noise: [0.1e-6, 0.1e-6, 0.2e-6, 0.3e-6, 0.3e-6, 0.4e-6, 0.5e-6, 0.6e-6, 0.5e-6, 0.4e-6, 0.2e-6, 0.1e-6, 0],
  temp: Array(13).fill(225), pressure: Array(13).fill(1000),
};
const product = { name: 'O3 · illustrative fixture', scanid: 1000, data };
// A named temperature retrieval has level-aligned diagnostics and null VMR.
// The gas product above also carries a supporting temperature array.
const temperatureProduct = {
  name: 'Temperature-545GHz-15to65km', scanid: 1000,
  data: { alt: [48000, 45000, 41000], temp: [235.67891, 219.87654, 232], vmr: [null, null, null],
    meas_resp: [0.35, 0.94, 0.81], pressure: [100, 145, 195], error_total: [0.65, 1.234567, 0], error_noise: [null, 0.345678, -1] },
};
const receipt = { fixtureOnly: true, startedAt: new Date().toISOString(), cases: [], errors: [], blocked: [], screenshots: [], sourceSha256: {} };
const sourcePaths = ['src/components/plots/displayNumbers.ts', 'src/components/plots/scientificValues.ts', 'src/components/L2Plot.tsx', 'src/components/L2Card.tsx', 'src/components/L2ProductPlots.tsx', 'src/components/plots/profileGeometry.ts', 'src/odinApi/cloud_client.tsx', 'src/odinApi/pilot.ts', 'tests/ui-profile-bars.mjs'];
for (const path of sourcePaths) receipt.sourceSha256[path] = createHash('sha256').update(await readFile(new URL(`../${path}`, import.meta.url))).digest('hex');
const browser = await launchBrowser();
receipt.browserName = process.env.ODIN_UI_BROWSER ?? "chromium";
receipt.browserEngine = browser.browserType().name();
receipt.browser = browser.version();
let currentPage;
try {
  for (const width of [320, 390, 834, 1440, 1920]) {
    for (const theme of ['light', 'dark']) {
      const touch = width === 390 || width === 834;
      const context = await browser.newContext({ viewport: { width, height: 1000 }, hasTouch: touch });
      await context.addInitScript((mode) => localStorage.setItem('themeMode', mode), theme);
      let legacy = false;
      await context.route('**/*', async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== new URL(origin).origin) { receipt.blocked.push(url.href); return route.abort(); }
        if (!url.pathname.startsWith('/api/') && !url.pathname.startsWith('/rest_api/')) return route.continue();
        if (await servePublicCalendar(route)) return;
        let body;
        if (url.pathname === '/api/calendar') body = [{ day: '2015-01-11', freqmode: 1, count: 1 }];
        if (url.pathname === '/api/scans') body = [{ scanid: 1000, lat: 30, lon: -10 }];
        if (url.pathname === '/api/products') {
          body = structuredClone([product, temperatureProduct]);
          if (legacy) for (const payload of body) { delete payload.data.error_total; delete payload.data.error_noise; }
        }
        if (!body) { receipt.blocked.push(url.href); return route.abort(); }
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body, (_, value) => Object.is(value, -0) ? JSON.rawJSON('-0.0') : value) });
      });
      const page = await context.newPage(); currentPage = page;
      page.setDefaultTimeout(10000);
      page.on('pageerror', (error) => receipt.errors.push({ width, theme, message: String(error) }));
      const open = async () => {
        await page.goto(origin + '/level2/calendar/2015/1/11/1');
        await page.getByRole('button', { name: /Select scan 1000, latitude/ }).click();
        await page.getByRole('img', { name: `${product.name} retrieval profile`, exact: true }).waitFor();
        await page.evaluate(() => document.fonts.ready);
      };
      await open();
      const plot = page.getByRole('img', { name: `${product.name} retrieval profile`, exact: true });
      const card = plot.locator('xpath=ancestor::*[contains(@class,"MuiCard-root")][1]');
      const temperaturePlot = page.getByRole('img', { name: `Atmospheric temperature, ${temperatureProduct.name} retrieval profile`, exact: true });
      const temperatureCard = page.getByRole('article').filter({ has: temperaturePlot });
      await temperatureCard.getByRole('heading', { name: 'Atmospheric temperature', exact: true }).waitFor();
      assert.match(await temperatureCard.innerText(), /Temperature-545GHz-15to65km · Scan 1000/);
      assert.equal(await temperaturePlot.locator('[data-profile-line]').count(), 2);
      assert.match(await temperaturePlot.textContent(), /Temperature \(K\)/);
      assert.match(await temperaturePlot.textContent(), /Altitude \(km\)/);
      assert.doesNotMatch(await temperaturePlot.textContent(), /VMR|ppmv/);
      const temperatureTicks = await temperaturePlot.locator('.visx-axis-bottom .visx-axis-tick text').allTextContents();
      assert.ok(temperatureTicks.length > 1 && temperatureTicks.every(label => Number(label) > 200), 'Kelvin line scale follows the retrieved variation');
      await temperaturePlot.focus(); await page.keyboard.press('ArrowUp'); await page.keyboard.press('Enter');
      const temperatureDetails = page.getByRole('dialog');
      await temperatureDetails.waitFor();
      assert.match(await temperatureDetails.innerText(), /Altitude: 45 km/);
      assert.match(await temperatureDetails.innerText(), /Temperature: 219\.9 K/);
      assert.match(await temperatureDetails.innerText(), /Source total error \(1σ\): ±1\.235 K/);
      assert.match(await temperatureDetails.innerText(), /Measurement response: 0\.94/);
      await page.keyboard.press('Escape'); await temperatureDetails.waitFor({ state: 'hidden' });
      const [temperatureDownload] = await Promise.all([page.waitForEvent('download'), temperatureCard.getByRole('button', { name: 'Download product JSON', exact: true }).click()]);
      assert.deepEqual(JSON.parse(await readFile(await temperatureDownload.path(), 'utf8')), temperatureProduct);
      const lineButton = page.getByRole('button', { name: 'Line', exact: true });
      const barsButton = page.getByRole('button', { name: 'Bars', exact: true });
      assert.equal(await lineButton.getAttribute('aria-pressed'), 'true');
      assert.equal(await plot.locator('[data-profile-line]').count(), 10);
      assert.equal(await plot.locator('[data-profile-bar]').count(), 0);
      assert.equal(await plot.locator('[data-error-bar]').count(), 10);
      assert.equal(await plot.locator('[data-from-level="2"][data-to-level="4"]').count(), 0);
      await plot.scrollIntoViewIfNeeded();
      const level = plot.locator('circle[data-level="5"]');
      await level.hover();
      // Scientific hover details live beside the SVG; toolbar helper tooltips
      // are independent portals and may still be exiting after a control click.
      const tooltip = plot.locator('..').getByRole('tooltip');
      await tooltip.waitFor();
      assert.match(await tooltip.innerText(), /Altitude: 20 km/);
      assert.match(await tooltip.innerText(), /VMR: 4\.123 ppmv/);
      assert.match(await tooltip.innerText(), /±0\.5123 ppmv/);
      const fit = async () => {
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${width}/${theme} fits viewport`);
        for (const overlay of [tooltip, page.getByRole('dialog')]) {
          if (await overlay.isVisible()) {
            const box = await overlay.boundingBox();
            assert.ok(box && box.x >= -1 && box.x + box.width <= width + 1, `${width}/${theme} ${await overlay.getAttribute('role')} fits: ${JSON.stringify({ box, fontSize: await page.evaluate(() => document.documentElement.style.fontSize) })}`);
          }
        }
      };
      assert.match(await tooltip.innerText(), /Measurement response: 0\.9123/);
      assert.match(await level.locator('title').textContent(), /4\.123 ppmv, response 0\.9123/);
      for (const direction of ['bottom', 'left']) {
        const labels = await plot.locator(`.visx-axis-${direction} .visx-axis-tick text`).allTextContents();
        assert.ok(labels.length >= 2 && new Set(labels).size === labels.length, `${direction} numeric ticks stay distinct`);
      }
      await fit();
      if ([390, 1440].includes(width) && theme === 'light') {
        const filename = `${width}-profile-hover.png`;
        await page.screenshot({ path: `${output}/${filename}`, animations: 'disabled' });
        receipt.screenshots.push(filename);
      }
      await page.keyboard.press('Escape');
      await tooltip.waitFor({ state: 'hidden' });
      await plot.focus();
      await page.keyboard.press('ArrowUp'); await tooltip.waitFor();
      await page.keyboard.press('Enter');
      await page.getByRole('dialog').waitFor();
      assert.match(await page.getByRole('dialog').innerText(), /Source VMR/);
      await fit();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      assert.equal(await plot.evaluate((element) => element === document.activeElement), true);
      if (touch) {
        await level.tap(); await page.getByRole('dialog').waitFor();
        assert.match(await page.getByRole('dialog').innerText(), /Altitude: 20 km/);
        await page.keyboard.press('Escape'); await page.getByRole('dialog').waitFor({ state: 'hidden' });
      }
      await barsButton.click();
      assert.equal(await barsButton.getAttribute('aria-pressed'), 'true');
      assert.equal(await temperaturePlot.locator('[data-profile-bar]').count(), 3);
      assert.match(await temperatureCard.getByRole('status').innerText(), /Temperature: 0–/);
      assert.equal(await plot.locator('[data-profile-line]').count(), 0);
      assert.equal(await plot.locator('[data-profile-bar]').count(), 12);
      assert.equal(await plot.locator('[data-error-bar]').count(), 10);
      const [download] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: 'Download data JSON', exact: true }).click()]);
      const downloadedData = JSON.parse(await readFile(await download.path(), 'utf8'));
      assert.deepEqual(downloadedData, data);
      assert.ok(Object.is(downloadedData.vmr.at(-1), -0));
      const [fullProduct] = await Promise.all([page.waitForEvent('download'), card.getByRole('button', { name: 'Download product JSON', exact: true }).click()]);
      const downloadedProduct = JSON.parse(await readFile(await fullProduct.path(), 'utf8'));
      assert.deepEqual(downloadedProduct, product);
      assert.ok(Object.is(downloadedProduct.data.vmr.at(-1), -0));
      assert.equal(await page.getByRole('link', { name: 'Source response (JSON)' }).getAttribute('href'), '/api/products?day=2015-01-11&scanid=1000&fm=1');
      await card.getByRole('button', { name: 'Zoom +', exact: true }).click();
      await card.getByRole('button', { name: 'Reset', exact: true }).click();
      const clearOverlays = async () => {
        await page.mouse.move(0, 0);
        await plot.focus();
        await page.keyboard.press('Escape');
        // Wait for both dialog and helper-tooltip exit transitions. A stationary
        // pointer on the toolbar can otherwise hit another control after reflow.
        await page.waitForFunction(() => !document.querySelector('[role="tooltip"], [role="dialog"], .MuiModal-root'));
      };
      await clearOverlays();
      for (const font of [100, 200]) {
        await page.evaluate((size) => { document.documentElement.style.fontSize = `${size}%`; }, font);
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(svg => Math.abs(svg.getBoundingClientRect().width - svg.viewBox.baseVal.width) < 1, await plot.elementHandle());
        await level.hover();
        await tooltip.waitFor();
        assert.match(await tooltip.innerText(), /Altitude: 20 km/);
        assert.match(await tooltip.innerText(), /VMR: 4\.123 ppmv/);
        assert.match(await tooltip.innerText(), /±0\.5123 ppmv/);
        await fit();
        receipt.cases.push({ width, theme, font, touch, hover: true, keyboard: true, downloadExact: true, temperature: true });
        await clearOverlays();
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '100%'; });
      if (width === 1440 && theme === 'light') {
        await page.mouse.move(0, 0);
        await card.screenshot({ path: `${output}/profile-bars.png`, animations: 'disabled' });
        receipt.screenshots.push('profile-bars.png');
      }
      legacy = true;
      await open();
      assert.match(await card.innerText(), /unavailable|unprovided|not supplied|not available|missing/i);
      receipt.cases.push({ width, theme, olderResponse: true });
      console.log(`${width}px ${theme} passed`);
      await context.close(); currentPage = undefined;
    }
  }
  assert.deepEqual(receipt.errors, []);
  assert.deepEqual(receipt.blocked, []);
  for (const path of sourcePaths) assert.equal(createHash('sha256').update(await readFile(new URL(`../${path}`, import.meta.url))).digest('hex'), receipt.sourceSha256[path], `${path} unchanged during acceptance`);
  receipt.completedAt = new Date().toISOString();
  console.log(JSON.stringify({ cases: receipt.cases.length, screenshots: receipt.screenshots, errors: receipt.errors }));
} catch (error) {
  receipt.failure = String(error);
  if (currentPage) {
    receipt.lastUrl = currentPage.url();
    receipt.overlaysAtFailure = await currentPage.locator('[role="tooltip"], [role="dialog"]').evaluateAll(elements => elements.map(element => ({
      role: element.getAttribute('role'), text: element.textContent, className: element.className,
      rectangle: element.getBoundingClientRect().toJSON(), opacity: getComputedStyle(element).opacity,
    })));
    await currentPage.screenshot({ path: `${output}/failure.png`, fullPage: false });
  }
  throw error;
} finally {
  await writeFile(`${output}/receipt.json`, JSON.stringify(receipt, null, 2) + '\n');
  await browser.close();
}
