import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/help.html',{waitUntil:'networkidle'});
  const f=page.frameLocator('#entryDemo');
  await f.locator('#roleSelection').waitFor();
  await page.waitForTimeout(17000);
  assert.equal(await f.locator('#successMessage').isVisible(),true);
  await page.waitForTimeout(6000);
  assert.equal(await f.locator('#studentDemoBanner').isVisible(),true);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close();}
