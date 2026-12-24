(() => {
'use strict';
const $=s=>document.querySelector(s);
const role=$('#roleSelection'),teacher=$('#teacherForm'),student=$('#studentForm');
const teacherForm=teacher.querySelector('form'),studentForm=student.querySelector('form');
const success=$('#successMessage'),studentBanner=$('#studentDemoBanner');
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
const send=()=>parent.postMessage({type:'rv-entry-demo-height',height:Math.ceil(document.documentElement.scrollHeight)},'*');
new ResizeObserver(send).observe(document.body);
let timeline=null,cursor=null;
const teacherFields=[['#teacherName','مدرس نمونه'],['#className','Math1404'],['#roomId','math1404'],['#roomPassword','demo1234']];
const studentFields=[['#studentName','دانشجو نمونه'],['#studentRoomId','math1404'],['#studentRoomPassword','demo1234']];
function visible(el,on){el.hidden=!on;el.style.display=on?'':'none';}
function view(which){
 document.documentElement.dataset.demoState=which;
 role.style.display=which==='role'?'':'none';
 teacher.classList.toggle('active',which==='teacher');
 student.classList.toggle('active',which==='student');
 teacher.style.display=which==='teacher'?'':'none';
 student.style.display=which==='student'?'':'none';
}
function resetVisuals(keepCursor=false){
 if(cursor&&!keepCursor){cursor.remove();cursor=null;}
 teacherFields.concat(studentFields).forEach(([s])=>{$(s).value='';});
 teacherForm.style.display='';studentForm.style.display='';
 visible(success,false);visible(studentBanner,false);view('role');
}
function reset(){
 if(timeline){timeline.kill();timeline=null;}
 resetVisuals();
}
function addCursor(){
 cursor=document.createElement('span');cursor.className='demo-cursor';cursor.setAttribute('aria-hidden','true');
 cursor.innerHTML='<svg viewBox="0 0 20 26" width="20" height="26"><path d="M2 1L18 16l-8 1-4 7Z" fill="white" stroke="#17352e" stroke-width="1.5"/></svg>';
 document.body.append(cursor);
}
function moveTo(el,tl){
 if(!el)return;
 tl.to(cursor,{
  left:()=>{const r=el.getBoundingClientRect();return r.left+window.scrollX+Math.min(r.width*.35,55);},
  top:()=>{const r=el.getBoundingClientRect();return r.top+window.scrollY+Math.min(r.height*.55,24);},
  duration:.42,ease:'power2.out'
 },'>');
 tl.to(el,{scale:1.015,duration:.13,yoyo:true,repeat:1,transformOrigin:'center'},'<');
}
function typeField(tl,selector,value){
 const el=$(selector);
 tl.call(()=>{el.focus({preventScroll:true});el.classList.add('demo-target');});
 moveTo(el,tl);
 tl.to(el,{value,duration:Math.max(.48,value.length*.045),ease:'none'},'>');
 tl.call(()=>{el.classList.remove('demo-target');el.blur();});
}
function createTimeline(){
 reset();
 if(reduced.matches){teacherFields.forEach(([s,v])=>$(s).value=v);studentFields.forEach(([s,v])=>$(s).value=v);view('role');send();return;}
 addCursor();
 const teacherChoice=$('.role-btn.teacher'),studentChoice=$('.role-btn.student');
 const teacherAction=teacherForm.querySelector('.button-group .btn-primary');
 const studentAction=studentForm.querySelector('.button-group .btn-primary');
 timeline=gsap.timeline({repeat:-1,repeatDelay:.7,onRepeat:()=>resetVisuals(true)});
 // 01 — Create a class
 timeline.call(()=>view('role'));
 moveTo(teacherChoice,timeline);
 timeline.to(teacherChoice,{scale:1.035,duration:.18,yoyo:true,repeat:1});
 timeline.call(()=>view('teacher'));
 teacherFields.forEach(([s,v])=>typeField(timeline,s,v));
 moveTo(teacherAction,timeline);
 timeline.to(teacherAction,{scale:.97,duration:.14,yoyo:true,repeat:1});
 timeline.call(()=>{teacherForm.style.display='none';$('#roomIdDisplay').textContent='math1404';$('#roomPassDisplay').textContent='demo1234';$('#directLinkDisplay').textContent='class.remotevm.ir/…';visible(success,true);document.documentElement.dataset.demoState='teacher-success';});
 moveTo(success.querySelector('.btn-success'),timeline);
 timeline.to({}, {duration:2.1});
 // Transition back to the same entry screen
 timeline.call(()=>{visible(success,false);teacherForm.style.display='';view('role');});
 timeline.to({}, {duration:.65});
 // 02 — Join a class
 moveTo(studentChoice,timeline);
 timeline.to(studentChoice,{scale:1.035,duration:.18,yoyo:true,repeat:1});
 timeline.call(()=>view('student'));
 studentFields.forEach(([s,v])=>typeField(timeline,s,v));
 moveTo(studentAction,timeline);
 timeline.to(studentAction,{scale:.97,duration:.14,yoyo:true,repeat:1});
 timeline.call(()=>{studentForm.style.display='none';visible(studentBanner,true);document.documentElement.dataset.demoState='student-success';});
 moveTo(studentBanner,timeline);
 timeline.to({}, {duration:2.1});
 timeline.call(()=>{visible(studentBanner,false);studentForm.style.display='';view('role');});
 timeline.to({}, {duration:.8});
}
if(window.gsap&&typeof window.gsap.timeline==='function'){createTimeline();window.__entryDemoTimeline=timeline;}
else {
 view('role');
 document.documentElement.dataset.demoState='gsap-missing';
 const note=document.createElement('p');note.className='demo-fallback';note.textContent='برای نمایش انیمیشن، اتصال به کتابخانه انیمیشن لازم است.';document.querySelector('.login-card').append(note);
}
window.addEventListener('resize',send);
})();
