import { chromium } from 'playwright';
import assert from 'node:assert/strict';
const browser=await chromium.launch();
try {
 for(const width of [390,1280]){
  const page=await browser.newPage({viewport:{width,height:850},reducedMotion:'reduce'});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('http://127.0.0.1:4173/help.html',{waitUntil:'domcontentloaded'});
  for(const role of ['teacher','student']){
   const demo=page.locator('[data-demo="'+role+'"]');
   await demo.locator('[data-action="next"]').click();
   assert.match(await demo.locator('.step-status').innerText(),/مرحله/);
   assert.equal(await demo.locator(role==='teacher'?'.teacher-field':'.mock-row').count(),role==='teacher'?4:3);
   if(role==='teacher'){
    for(let i=0;i<5;i++) await demo.locator('[data-action="next"]').click();
    assert.match(await demo.locator('.teacher-panel').innerText(),/کلاس با موفقیت/);
    await demo.locator('[data-action="next"]').click();
    assert.match(await demo.locator('.teacher-panel').innerText(),/ورود به کلاس/);
   }
   await demo.locator('[data-action="reset"]').click();
   assert.equal(await demo.locator('[data-action="prev"]').isDisabled(),true);
   await demo.locator('[data-action="play"]').click();
   await demo.locator('[data-action="play"]').click();
  }
  await page.locator('[data-spot="1"]').click();
  assert.match(await page.locator('.spot-info').innerText(),/منو/);
  for(const img of await page.locator('img').all()){
   await img.scrollIntoViewIfNeeded();
   await img.evaluate(el=>el.decode());
   assert.ok(await img.evaluate(el=>el.naturalWidth>0));
  }
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.deepEqual(errors,[]);
  await page.close();
 }
} finally {await browser.close();}
