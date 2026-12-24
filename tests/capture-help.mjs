import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
const base='http://127.0.0.1:4173/';
const out='assets/images/help';
await mkdir(out,{recursive:true});
const browser=await chromium.launch({headless:true});
try {
 for(const [name,width,height] of [['desktop',1280,900],['mobile',390,844]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1});
  await page.route('https://server.online-exam.ir/**',r=>r.abort());
  await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});
  await page.locator('.role-btn.teacher').click();
  await page.locator('#teacherName').fill('مدرس نمونه');
  await page.locator('#className').fill('Math1404');
  await page.locator('#roomId').fill('math1404');
  await page.locator('#roomPassword').fill('demo1234');
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.waitForTimeout(800);
  await page.screenshot({animations:'disabled',path:out+'/teacher-'+name+'.png',fullPage:true});
  await page.evaluate(()=>{
   document.querySelector('#teacherForm form').style.display='none';
   document.getElementById('roomIdDisplay').textContent='math1404';
   document.getElementById('roomPassDisplay').textContent='••••••••';
   const link=document.getElementById('directLinkDisplay');link.textContent='class.remotevm.ir/…';link.removeAttribute('href');
   document.getElementById('successMessage').style.display='block';
  });
  await page.screenshot({path:out+'/success-'+name+'.png',fullPage:true});
  await page.goto(base+'index.html',{waitUntil:'domcontentloaded'});
  await page.locator('.role-btn.student').click();
  await page.locator('#studentName').fill('دانشجو نمونه');
  await page.locator('#studentRoomId').fill('math1404');
  await page.locator('#studentRoomPassword').fill('demo1234');
  await page.screenshot({path:out+'/student-'+name+'.png',fullPage:true});
  await page.evaluate(()=>{
   const main=document.querySelector('main');if(main)main.style.display='none';
   const overlay=document.getElementById('loadingOverlay');if(overlay){overlay.classList.remove('active');overlay.style.display='none';}
   const nav=document.querySelector('header.main-header');if(nav)nav.style.setProperty('display','none','important');
   document.body.style.setProperty('padding','0','important');
   const header=document.getElementById('classroomHeader');
   header.style.cssText='display:flex!important;position:relative!important;top:auto!important;visibility:visible!important;opacity:1!important;z-index:10000!important';
   document.getElementById('classNameDisplay').textContent='Math1404';
   document.getElementById('userNameDisplay').textContent='مدرس نمونه';
   document.getElementById('userRoleDisplay').style.display='flex';
   document.getElementById('whiteboardBtn').style.display='';
   const container=document.getElementById('classroomContainer');container.classList.add('active');container.style.display='block';
   const frame=document.getElementById('mainVideoFrame');
   frame.removeAttribute('src');
   frame.style.cssText='display:block!important;visibility:visible!important;opacity:1!important;width:100%;height:100%;border:0;background:#142b29';
   frame.srcdoc='<html lang="fa" dir="rtl"><body style="margin:0;background:#142b29;color:#d7f6ef;font:18px system-ui;display:grid;place-items:center;height:100vh"><div style="text-align:center"><div style="font-size:48px">▣</div>نمایش آموزشی فضای کلاس</div></body></html>';
   document.getElementById('videoLabelText').textContent='کلاس نمونه';
   document.getElementById('videoLabel').style.display='none';
   document.getElementById('classroomContainer').style.opacity='1';
   document.getElementById('classroomContainer').style.animation='none';
  });
  await page.screenshot({path:out+'/classroom-'+name+'.png',fullPage:false});
  await page.close();
 }
} finally {await browser.close();}
