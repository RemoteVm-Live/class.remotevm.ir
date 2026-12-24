(() => {
'use strict';
const $=s=>document.querySelector(s), role=$('#roleSelection'), teacher=$('#teacherForm'), student=$('#studentForm'), success=$('#successMessage');
const play=$('#demoPlay'), reset=$('#demoReset'), status=$('#demoStatus');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let timeline=null, active=null, cursor=null;
const send=()=>parent.postMessage({type:'rv-entry-demo-height',height:Math.ceil(document.body.getBoundingClientRect().height)},'*');
new ResizeObserver(send).observe(document.body);
function show(which){
 role.style.display=which==='role'?'block':'none';
 teacher.classList.toggle('active',which==='teacher');
 student.classList.toggle('active',which==='student');
 success.style.display='none';
}
function clear(){
 if(timeline){timeline.kill();timeline=null;}
 if(cursor){cursor.remove();cursor=null;}
 document.querySelectorAll('.demo-target').forEach(e=>e.classList.remove('demo-target'));
 document.querySelectorAll('#teacherForm input:not([type=checkbox]),#studentForm input:not([type=checkbox])').forEach(e=>e.value='');
 show('role');
}
function run(which){
 clear();active=which;
 const isT=which==='teacher', form=isT?teacher:student;
 const fields=isT?[['#teacherName','مدرس نمونه'],['#className','Math1404'],['#roomId','math1404'],['#roomPassword','demo1234']]:[['#studentName','دانشجو نمونه'],['#studentRoomId','math1404'],['#studentRoomPassword','demo1234']];
 const choice=$(isT?'.role-btn.teacher':'.role-btn.student');
 const action=form.querySelector('.button-group .btn-primary');
 const label=isT?'ایجاد کلاس جدید':'پیوستن به کلاس';
 const steps=[
  ()=>{show('role');status.textContent=label;},
  ()=>{show(which);status.textContent=isT?'فرم ایجاد کلاس':'فرم پیوستن به کلاس';},
  ...fields.map(([sel,val])=>()=>{const el=$(sel);el.value=val;status.textContent=el.closest('.form-group').querySelector('label').textContent.trim();}),
  ()=>{status.textContent=isT?'ایجاد و ورود':'ورود به کلاس';},
  ()=>{if(isT){$('#roomIdDisplay').textContent='math1404';$('#roomPassDisplay').textContent='demo1234';$('#directLinkDisplay').textContent='class.remotevm.ir/…';success.style.display='block';status.textContent='کلاس با موفقیت ایجاد شد!';}else{status.textContent='ورود به کلاس';}}
 ];
 if(!window.gsap||reduced.matches){steps.forEach(fn=>fn());play.textContent='پخش';return;}
 cursor=document.createElement('span');cursor.className='demo-cursor';cursor.innerHTML='<svg viewBox="0 0 20 26" width="18" height="24"><path d="M2 1L18 16l-8 1-4 7Z" fill="white" stroke="#17352e" stroke-width="1.5"/></svg>';document.body.append(cursor);
 const focus=el=>{
  document.querySelectorAll('.demo-target').forEach(e=>e.classList.remove('demo-target'));
  if(!el)return;
  el.classList.add('demo-target');
  const r=el.getBoundingClientRect(),b=document.body.getBoundingClientRect();
  gsap.to(cursor,{left:r.left-b.left+12,top:r.top-b.top+12,duration:.45,overwrite:true});
 };
 cursor.style.cssText='position:absolute;left:0;top:0';
 timeline=gsap.timeline({onComplete:()=>{play.textContent='پخش مجدد';}});
 timeline.call(()=>{steps[0]();focus(choice);}).to({}, {duration:1});
 timeline.call(()=>{steps[1]();focus($(fields[0][0]));});
 fields.forEach(([sel],i)=>{
  timeline.call(()=>{focus($(sel));}).to({}, {duration:.5});
  timeline.call(()=>{steps[i+2]();}).to({}, {duration:.65});
 });
 timeline.call(()=>{steps[steps.length-2]();focus(action);}).to({}, {duration:1});
 timeline.call(()=>{steps[steps.length-1]();if(isT)focus(success.querySelector('.btn-success'));}).to({}, {duration:1.5});
 play.textContent='توقف';
}
document.querySelectorAll('#roleSelection .role-btn').forEach((b,i)=>b.addEventListener('click',()=>run(i?'student':'teacher')));
document.querySelectorAll('#teacherForm .btn-secondary,#studentForm .btn-secondary').forEach(b=>b.addEventListener('click',()=>run(active)));
document.querySelectorAll('form').forEach(f=>f.addEventListener('submit',e=>e.preventDefault()));
play.addEventListener('click',()=>{if(!timeline||timeline.progress()===1){run(active||'teacher');return;}if(timeline.paused()){timeline.resume();play.textContent='توقف';}else{timeline.pause();play.textContent='ادامه';}});
reset.addEventListener('click',()=>{clear();active=null;status.textContent='یکی از مسیرها را انتخاب کنید.';play.textContent='پخش ساخت کلاس';});
run('teacher');
})();