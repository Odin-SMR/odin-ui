import { launchBrowser } from './browser-launcher.mjs';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
const origin=process.env.ODIN_UI_URL ?? 'http://127.0.0.1:5174';
assert.ok(['127.0.0.1','localhost'].includes(new URL(origin).hostname));
const output=process.env.ODIN_UI_FLOW_OUTPUT ?? '/tmp/odin-ui-flow-001';
await mkdir(output,{recursive:true});
const browser=await launchBrowser();
const results=[];
try {
  for(const theme of ['light','dark']) {
    const context=await browser.newContext({viewport:{width:390,height:900}});
    await context.addInitScript(theme=>localStorage.setItem('themeMode',theme),theme);
    const page=await context.newPage();
    await page.goto(origin+'/instrument');
    await page.getByRole('heading',{level:1}).waitFor();
    for(const id of ['platform-diagram-heading','instrument-detail-heading','calibration-detail-heading']) {
      assert.ok(await page.locator('#'+id).isVisible());
    }
    assert.equal(await page.locator('main details, main button[aria-expanded]').count(),0);
    const settings = page.getByRole('navigation',{name:'Instrument sections'}).getByRole('link',{name:'Receiver settings'});
    await settings.focus(); await page.keyboard.press('Enter');
    await page.waitForFunction(()=>document.activeElement?.id==='instrument-detail-heading');
    for(const width of [320,390,768,1440]) {
      await page.setViewportSize({width,height:1000});
      await page.evaluate(()=>document.documentElement.style.fontSize='200%');
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      results.push({theme,width,textSize:200,visibleInstrument:true});
    }
    await page.evaluate(()=>document.documentElement.style.fontSize='100%');
    await page.setViewportSize({width:390,height:1000});
    await page.screenshot({path:`${output}/${theme}-390-instrument.png`,fullPage:true});
    const nav=page.getByRole('navigation',{name:'Main navigation'});
    const mission=nav.getByRole('link',{name:'About the mission'});
    assert.equal(await mission.getAttribute('aria-current'),'location');
    await mission.focus(); await page.keyboard.press('Enter');
    await page.getByRole('heading',{name:'About the mission',level:1}).waitFor();
    assert.equal(await mission.getAttribute('aria-current'),'page');
    assert.equal(await page.evaluate(()=>document.activeElement?.id),'main-content');
    results.push({theme,keyboardSectionNavigation:true});
    await context.close();
  }
} finally {await browser.close();}
await writeFile(`${output}/disclosures.json`,JSON.stringify(results,null,2));
console.log(`Passed ${results.length} visible-diagram and keyboard checks`);
