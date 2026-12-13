// Archive navigation, visible guide content and responsive acceptance against local assets.
import { servePublicCalendar, statisticsHeaders } from "./public-calendar-fixture.mjs";
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launchBrowser } from './browser-launcher.mjs';
const origin = process.env.ODIN_UI_URL ?? 'http://127.0.0.1:5174';
assert.ok(['127.0.0.1', 'localhost'].includes(new URL(origin).hostname));
const output = process.env.ODIN_UI_FLOW_OUTPUT ?? '/tmp/odin-ui-flow-001';
await mkdir(output, { recursive: true });
const receipt = { fixtureOnly: true, layouts: [], journeys: [], errors: [], requests: [] };
const browser = await launchBrowser();
receipt.browser = browser.version();
receipt.browserName = process.env.ODIN_UI_BROWSER ?? "chromium";
receipt.browserEngine = browser.browserType().name();
try {
  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext();
    await context.addInitScript((theme) => localStorage.setItem('themeMode', theme), theme);
    await context.route('**/*', async route => {
      const url = new URL(route.request().url());
      if (url.origin !== new URL(origin).origin) return route.abort();
      if (!/^\/(rest_api|api)\//.test(url.pathname)) return route.continue();
      receipt.requests.push(url.pathname);
      if (url.pathname === '/rest_api/v5/statistics/freqmode/timeline/') return route.fulfill({headers: statisticsHeaders, json: { Years: [2014, 2015], Data: { '1': [[2014, 100], [2015, 200]] } }});
      if (url.pathname === '/api/distribution') return route.fulfill({json: {
        snapshot_id: 'fixture-counts', granularity: 'year', modes: [1], rows: [{period: '2015-01-01', freqmode: 1, count: 100}],
      }});
      if (url.pathname === '/api/calendar') return route.fulfill({json: [{ day: '2015-01-11', freqmode: 1, count: 1 }]});
      if (await servePublicCalendar(route)) return;
      return route.fulfill({status:503, json:{detail:'No fixture'}});
    });
    const page = await context.newPage();
    page.on('pageerror', error => receipt.errors.push(String(error)));
    const settle = async () => {
      await page.locator('main h1').waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.waitForFunction(() => ![...document.querySelectorAll('main [role="status"]')].some(el => /Loading/i.test(el.textContent ?? '')));
    };
    for (const width of [320, 390, 768, 1440]) {
      await page.setViewportSize({width, height:1000});
      for (const path of ['/', '/mission', '/instrument', '/data_access', '/data_access/odin-mcp', '/data_access/quickstart', '/explore', '/data_access/files', '/data_access/files#parquet-archive', '/data_access/api', '/news', '/documentation', '/data_access/parquet-guide', '/data_access/parquet-schema']) {
        const before = receipt.requests.length;
        await page.goto(origin + path); await settle();
        if (path === '/') assert.equal(receipt.requests.length, before, 'Home does not request scientific API data');
        assert.equal(await page.locator('main h1').count(), 1);
        assert.ok(!/Page not found/.test(await page.title()));
        for (const textSize of [100, 200]) {
          await page.evaluate(size => document.documentElement.style.fontSize = `${size}%`, textSize);
          await page.waitForTimeout(350);
          assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), `${theme} ${width} ${path} ${textSize}% fits`);
          receipt.layouts.push({theme, width, path, textSize});
        }
        await page.evaluate(() => document.documentElement.style.fontSize = '100%');
        if ([390,1440].includes(width) && ['/', '/mission', '/instrument', '/data_access', '/data_access/odin-mcp', '/data_access/quickstart', '/explore'].includes(path)) await page.screenshot({path:`${output}/${theme}-${width}-${path.replaceAll('/','_') || 'mission'}.png`, fullPage:true});
      }
    }
    await page.setViewportSize({width:390,height:1000});
    await page.goto(origin); await settle();
    const nav = page.getByRole('navigation', {name:'Main navigation'});
    assert.deepEqual(await nav.getByRole('link').allTextContents(), ['Explore data','About the mission','Access data']);
    const netcdf = 'https://odin-l2netcdf.s3.eu-north-1.amazonaws.com/dataset-20261120/index.html';
    const heroLinks = page.locator('main header a');
    assert.deepEqual(await heroLinks.allTextContents(), ['Explore data']);
    assert.equal(await heroLinks.getAttribute('href'), '/explore');
    const library = page.getByRole('link',{name:'Documents and articles'});
    await library.focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'mission-library');
    await page.keyboard.press('Tab');
    assert.ok(await page.getByRole('link',{name:'Processing and validation documents'}).evaluate(el => el === document.activeElement));
    await nav.getByRole('link',{name:'About the mission'}).click();
    await page.getByRole('heading',{name:'About the mission',level:1}).waitFor();
    await page.getByRole('link',{name:'Processing and validation documents'}).click();
    await page.getByRole('heading',{name:'Odin/SMR documentation',level:1}).waitFor();
    assert.equal(await nav.getByRole('link',{name:'About the mission'}).getAttribute('aria-current'),'location');
    await nav.getByRole('link',{name:'Access data'}).click();
    await page.getByRole('heading',{name:'Access data',level:1}).waitFor();
    assert.equal(await page.getByRole('link',{name:'Browse NetCDF files',exact:true}).getAttribute('href'),netcdf);
    await page.getByRole('link',{name:'Set up Odin MCP'}).click();
    await page.getByRole('heading',{name:'LLM-assisted queries',level:1}).waitFor();
    const endpoint = await page.locator('pre[aria-label="Odin MCP server URL"]').innerText();
    assert.equal(endpoint, 'https://mcp.odin-smr.org/mcp');
    const hosted = JSON.parse(await page.locator('pre[aria-label="Copilot hosted MCP configuration"]').innerText());
    assert.deepEqual(hosted.mcpServers['odin-mcp'], {type:'http', url:endpoint, tools:['*']});
    const local = JSON.parse(await page.locator('pre[aria-label="Copilot local MCP configuration"]').innerText());
    assert.deepEqual(local.mcpServers['odin-mcp'], {type:'stdio', command:'odin-mcp', args:[], tools:['*']});
    await nav.getByRole('link',{name:'Access data'}).click();
    await page.getByRole('link',{name:'Read one Parquet file'}).click();
    await page.getByRole('heading', {name:'Read one Parquet file'}).waitFor();
    assert.match(await page.locator('pre[aria-label="Count scans"]').innerText(),/count\(DISTINCT scan_id\)/);
    await page.getByRole('navigation', {name:'Parquet example sections'}).getByRole('link', {name:'Further analysis'}).click();
    await page.waitForURL(origin + '/data_access/quickstart#quickstart-query');
    assert.ok(await page.getByRole('heading',{name:'Further analysis'}).isVisible());
    const download = page.waitForEvent('download');
    await page.getByRole('link',{name:'Download Python example'}).click();
    assert.equal((await download).suggestedFilename(),'l2-quickstart.py');
    receipt.journeys.push(`${theme}: mobile navigation → quickstart → analysis section → Python download`);
    for (const hash of ['#parquet-access','#parquet-archive','#level2-api','#level1-api','#archive-api','#scientific-use']) {
      await page.goto(origin + '/data_access' + hash); await settle();
      const target = page.locator(hash); await target.waitFor();
      assert.ok(page.url().includes(hash.startsWith('#parquet-') ? '/data_access/files' : '/data_access/api'));
      await page.waitForTimeout(100);
      assert.ok(await target.evaluate(el => {const r = el.getBoundingClientRect(); return r.top >= -1 && r.top < innerHeight;}), `Legacy ${hash} scrolls to destination`);
    }
    receipt.journeys.push(`${theme}: six legacy fragment links redirect and scroll correctly`);
    for (const [hash, destination] of [['mission-title','/mission'],['science-title','/mission#articles']]) {
      await page.goto(origin + '/#' + hash);
      await page.waitForURL(origin + destination);
      await page.getByRole('heading',{name:'About the mission',level:1}).waitFor();
    }
    for (const id of ['quickstart-interpret','quickstart-query']) {
      await page.goto(origin + '/data_access/quickstart#' + id);
      await page.locator('#' + id).waitFor();
      await page.waitForFunction(id => document.activeElement?.id === id, id);
    }
    receipt.journeys.push(`${theme}: legacy mission and example bookmarks reach their content`);
    await page.goto(origin+'/explore'); await settle();
    await page.getByRole('link',{name:'Atmospheric profiles',exact:true}).click();
    await page.getByRole('heading',{level:1,name:'Level 2 retrievals',exact:true}).waitFor(); await settle();
    assert.match(await page.locator('h1').innerText(),/Level 2/);
    await page.getByRole('link',{name:'← Explore data',exact:true}).click();
    await page.getByRole('heading',{level:1,name:'Explore data',exact:true}).waitFor(); await settle();
    await page.getByRole('link',{name:'Measured spectra',exact:true}).click();
    await page.getByRole('heading',{level:1,name:'Level 1 observations',exact:true}).waitFor(); await settle();
    assert.match(await page.locator('h1').innerText(),/Level 1/);
    receipt.journeys.push(`${theme}: Explore → L2 calendar → back → L1 calendar`);
    await context.close();
  }
  assert.deepEqual(receipt.errors,[]);
} finally {
  await browser.close();
  await writeFile(`${output}/receipt.json`,JSON.stringify(receipt,null,2));
}
console.log(JSON.stringify({layouts:receipt.layouts.length,journeys:receipt.journeys,errors:receipt.errors,output},null,2));
