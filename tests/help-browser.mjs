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
  await f.locator('#successMessage').waitFor({state:'visible',timeout:25000});
  await f.locator('#studentDemoBanner').waitFor({state:'visible',timeout:25000});
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.close();
 }
}finally{await browser.close();}
