import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try {
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/help.html',{waitUntil:'domcontentloaded'});
  const frame=page.frameLocator('#entryDemo');
  await frame.locator('#demoReset').click();
  await frame.locator('.role-btn.teacher').click();
  await frame.locator('#teacherName').waitFor({state:'visible'});
  assert.equal(await frame.locator('#teacherName').inputValue(),'مدرس نمونه');
  await frame.locator('#demoReset').click();
  await frame.locator('.role-btn.student').click();
  await frame.locator('#studentName').waitFor({state:'visible'});
  assert.equal(await frame.locator('#studentRoomId').inputValue(),'math1404');
  await frame.locator('#demoReset').click();
  assert.ok(await frame.locator('.role-btn.teacher').isVisible());
  await page.locator('[data-spot="1"]').click();
  assert.match(await page.locator('.spot-info').innerText(),/منو/);
  for(const img of await page.locator('img').all()){
   await img.scrollIntoViewIfNeeded();await img.evaluate(el=>el.decode());
   assert.ok(await img.evaluate(el=>el.naturalWidth>0));
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);await page.close();
 }
} finally {await browser.close();}
