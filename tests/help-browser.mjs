import {chromium} from 'playwright';
import assert from 'node:assert/strict';

const browser=await chromium.launch();
const viewports=[
 {width:320,height:740,label:'small phone'},
 {width:375,height:812,label:'phone'},
 {width:390,height:844,label:'large phone'},
 {width:768,height:1024,label:'tablet portrait'},
 {width:1024,height:768,label:'tablet landscape'},
 {width:1280,height:900,label:'desktop'},
 {width:844,height:390,label:'phone landscape'}
];

try{
 for(const viewport of viewports){
  const page=await browser.newPage({viewport:{width:viewport.width,height:viewport.height}});
  const errors=[],failed=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('requestfailed',request=>failed.push({url:request.url(),error:request.failure()?.errorText}));
  await page.goto('http://127.0.0.1:4173/help.html',{waitUntil:'domcontentloaded'});
  const demo=page.frameLocator('#entryDemo');
  await demo.locator('#loginScreen .entry-shell').waitFor({state:'visible',timeout:20000});
  const frame=page.frame({url:/help-entry-demo\.html/});
  assert.ok(frame, 'Entry demo iframe should be available');

  await frame.evaluate(()=>{
   window.__entryDemoTimeline?.pause();
  });

  for(const state of ['role','teacher','student','student-success']){
   const layout=await frame.evaluate(state=>{
    const role=document.querySelector('#roleSelection');
    const teacher=document.querySelector('#teacherForm');
    const student=document.querySelector('#studentForm');
    const banner=document.querySelector('#studentDemoBanner');
    role.style.display=state==='role'?'':'none';
    teacher.style.display=state==='teacher'?'block':'none';
    student.style.display=state==='student'?'block':'none';
    teacher.classList.toggle('active',state==='teacher');
    student.classList.toggle('active',state==='student');
    banner.hidden=state!=='student-success';
    banner.style.display=state==='student-success'?'block':'none';
    document.documentElement.dataset.demoState=state;

    const rect=element=>{const r=element.getBoundingClientRect();return {left:r.left,right:r.right,width:r.width,height:r.height};};
    const shell=rect(document.querySelector('.entry-shell'));
    const card=rect(document.querySelector('.login-card'));
    const visibleControls=[...document.querySelectorAll('#loginScreen input,#loginScreen select,#loginScreen button')].filter(el=>{
     const style=getComputedStyle(el),r=el.getBoundingClientRect();
     return style.display!=='none'&&style.visibility!=='hidden'&&r.width>0&&r.height>0;
    }).map(el=>({tag:el.tagName,id:el.id,className:el.className,...rect(el),fontSize:parseFloat(getComputedStyle(el).fontSize)}));
    return {
     viewport:innerWidth,
     documentWidth:document.documentElement.scrollWidth,
     bodyWidth:document.body.scrollWidth,
     shell,card,visibleControls,
     inputs:[...document.querySelectorAll('#loginScreen .form-input')].filter(el=>el.getBoundingClientRect().width>0).map(el=>({rect:rect(el),fontSize:parseFloat(getComputedStyle(el).fontSize)}))
    };
   },state);

   assert.ok(layout.shell.left>=-1&&layout.shell.right<=layout.viewport+1,
    `${viewport.label} / ${state}: entry shell exceeds iframe width: ${JSON.stringify(layout.shell)}`);
   assert.ok(layout.card.left>=-1&&layout.card.right<=layout.viewport+1,
    `${viewport.label} / ${state}: form card exceeds iframe width: ${JSON.stringify(layout.card)}`);
   assert.ok(layout.documentWidth<=layout.viewport+1&&layout.bodyWidth<=layout.viewport+1,
    `${viewport.label} / ${state}: horizontal overflow detected`);
   for(const control of layout.visibleControls){
    assert.ok(control.left>=-1&&control.right<=layout.viewport+1,
     `${viewport.label} / ${state}: control ${control.id||control.className} overflows`);
   }
   if(viewport.width<=480&&layout.inputs.length){
    assert.ok(layout.inputs.every(input=>input.fontSize>=16),
     `${viewport.label} / ${state}: mobile input font must be at least 16px`);
   }
  }

  assert.deepEqual(errors,[],`${viewport.label}: JavaScript errors`);
  assert.deepEqual(failed.filter(item=>/gsap/i.test(item.url)),[],
   `${viewport.label}: local GSAP asset failed to load`);
  await page.close();
 }
}finally{
 await browser.close();
}
