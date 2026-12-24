import {chromium} from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try{
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:900}});
  const errors=[],failed=[];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('requestfailed',r=>failed.push({url:r.url(),error:r.failure()?.errorText}));
  await page.goto('http://127.0.0.1:4173/help.html',{waitUntil:'domcontentloaded'});
  const frame=page.frameLocator('#entryDemo');
  await frame.locator('html[data-demo-state="teacher-success"]').waitFor({timeout:30000});
  await frame.locator('html[data-demo-state="student-success"]').waitFor({timeout:30000});
  assert.equal(await frame.locator('#successMessage').isVisible(),false);
  assert.equal(await frame.locator('#studentDemoBanner').isVisible(),true);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  assert.deepEqual(failed.filter(x=>/gsap/i.test(x.url)),[]);
  await page.close();
 }
}finally{await browser.close();}
