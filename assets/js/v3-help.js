(() => {
'use strict';
const lessons={
 teacher:[
 ['انتخاب مسیر','', 'ایجاد کلاس جدید'],
 ['نام مدرس','مدرس نمونه','نام کلاس'],
 ['نام کلاس','Math1404','شناسه اتاق'],
 ['شناسه اتاق','math1404','رمز عبور'],
 ['رمز عبور','••••••••','تنظیمات اتاق'],
 ['تنظیمات اتاق','رمز ساده · اتاق مینیمال','ایجاد و ورود'],
 ['کلاس با موفقیت ایجاد شد!','شناسه: math1404 · رمز: ••••••••','کپی لینک ورود'],
 ['آماده ورود','اطلاعات را برای دانشجویان ارسال کنید.','ورود به کلاس']
 ],
 student:[
 ['انتخاب مسیر','','پیوستن به کلاس'],
 ['نام دانشجو','دانشجو نمونه','شناسه اتاق'],
 ['شناسه اتاق','math1404','رمز عبور'],
 ['رمز عبور','••••••••','ورود به کلاس'],
 ['در حال آماده‌سازی کلاس','پس از اتصال وارد محیط کلاس می‌شوید.','محیط کلاس']
 ]
};
function teacherPanel(stage,i){
 const panel=document.createElement('div');panel.className='teacher-panel';
 const title=document.createElement('strong');title.textContent=i===0?'انتخاب مسیر':i<6?'ایجاد کلاس جدید':i===6?'کلاس با موفقیت ایجاد شد':'ورود به کلاس';panel.append(title);
 const add=(tag,cls,txt,active=false)=>{const el=document.createElement(tag);el.className=cls+(active?' current-target':'');el.textContent=txt;panel.append(el);return el;};
 if(i===0){add('div','teacher-choice','ایجاد کلاس جدید — کلاس بسازید و لینک ورود را ارسال کنید.',true);add('div','teacher-choice','پیوستن به کلاس');}
 else if(i<6){
  const fields=[['نام مدرس','مدرس نمونه'],['نام کلاس','Math1404'],['شناسه اتاق','math1404'],['رمز عبور','••••••••']];
  fields.forEach(([label,value],n)=>{const row=add('div','teacher-field','',i===n+1);const l=document.createElement('span');l.textContent=label;const v=document.createElement('b');v.textContent=n<i?value:'—';row.append(l,v);});
  if(i===5)add('div','teacher-choice current-target','✓ رمز ساده · ✓ اتاق مینیمال');
  add('div','mock-btn warm','ایجاد و ورود');
 }else if(i===6){add('div','teacher-choice','شناسه: math1404');add('div','teacher-choice','رمز: ••••••••');add('div','mock-btn warm current-target','کپی لینک ورود');}
 else {add('div','teacher-choice','اطلاعات ورود را برای دانشجویان ارسال کنید.');add('div','mock-btn warm current-target','ورود به کلاس');}
 stage.append(panel);
}
const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
document.querySelectorAll('[data-demo]').forEach(root=>{
 const steps=lessons[root.dataset.demo],stage=root.querySelector('.demo-stage'),status=root.querySelector('.step-status');
 const btn=a=>root.querySelector('[data-action="'+a+'"]');
 let i=0,timer=null,playing=false,animation=null;
 function stop(){clearTimeout(timer);timer=null;playing=false;if(animation)animation.pause();btn('play').textContent='پخش';}
 function render(){
  const [label,value,action]=steps[i];if(animation){animation.kill();animation=null;}stage.replaceChildren();
  const heading=document.createElement('strong');heading.textContent=label;stage.append(heading);
  const role=root.dataset.demo;
  const formFields=role==='teacher'?[['نام مدرس','مدرس نمونه'],['نام کلاس','Math1404'],['شناسه اتاق','math1404'],['رمز عبور','••••••••']]:[['نام دانشجو','دانشجو نمونه'],['شناسه اتاق','math1404'],['رمز عبور','••••••••']];
  const formEnd=role==='teacher'?5:3;
  if(role==='teacher'){teacherPanel(stage,i);}
  else if(i>0&&i<=formEnd){
   const panel=document.createElement('div');panel.className='mock-form';
   formFields.forEach(([name,sample],index)=>{
    const row=document.createElement('div');row.className='mock-row';
    const caption=document.createElement('span');caption.textContent=name;row.append(caption);
    const field=document.createElement('div');field.className='field'+(index===i-1?' active':'');field.textContent=index<i?sample:'—';row.append(field);panel.append(row);
   });
   if(role==='teacher'&&i===5){const opts=document.createElement('p');opts.textContent='✓ رمز ساده  ·  ✓ اتاق مینیمال';panel.append(opts);}
   stage.append(panel);
  } else if(value){const field=document.createElement('div');field.className='field active';field.textContent=value;stage.append(field);}
  const mock=role==='teacher'?stage.querySelector('.current-target'):document.createElement('div');if(role!=='teacher'){mock.className='mock-btn';mock.textContent=action;stage.append(mock);}
  if(window.gsap&&!reduced.matches) {
   const cursor=document.createElement('span');cursor.className='demo-cursor';cursor.setAttribute('aria-hidden','true');cursor.textContent='➤';stage.append(cursor);
   animation=window.gsap.timeline();
   animation.fromTo(Array.from(stage.children).filter(el=>el!==cursor),{opacity:.35,y:6},{opacity:1,y:0,duration:.3,stagger:.05});
   if(mock){const sr=stage.getBoundingClientRect(),mr=mock.getBoundingClientRect();cursor.style.left=(mr.left-sr.left+12)+'px';cursor.style.top=(mr.top-sr.top+8)+'px';cursor.style.bottom='auto';cursor.style.right='auto';}
   animation.fromTo(cursor,{x:20,y:-12,opacity:0},{x:0,y:0,opacity:1,duration:.45},'<');
   if(mock)animation.to(mock,{scale:.97,duration:.12,yoyo:true,repeat:1},'>');
  }
  if(animation&&!playing)animation.pause(0);if(animation&&!playing)animation.progress(1);
  status.textContent='مرحله '+(i+1)+' از '+steps.length+' — '+label;
  btn('prev').disabled=i===0;btn('next').disabled=i===steps.length-1;
 }
 function tick(){if(!playing)return;if(i>=steps.length-1){stop();return;}i++;render();timer=setTimeout(tick,1800);}
 root.querySelectorAll('[data-action]').forEach(b=>b.addEventListener('click',()=>{
  const a=b.dataset.action;
  if(a==='play'){if(playing){stop();return;}document.querySelectorAll('[data-demo]').forEach(other=>{if(other!==root)other.dispatchEvent(new Event('pause-demo'));});if(i===steps.length-1){i=0;render();}playing=true;if(animation)animation.restart();btn('play').textContent='توقف';timer=setTimeout(tick,1800);return;}
  stop();if(a==='prev')i=Math.max(0,i-1);if(a==='next')i=Math.min(steps.length-1,i+1);if(a==='reset')i=0;render();
 }));
 root.addEventListener('pause-demo',stop);
 if('IntersectionObserver' in window)new IntersectionObserver(entries=>{if(!entries[0].isIntersecting)stop();}).observe(root);
 render();
});
const descriptions=['عنوان کلاس، نام کاربر و زمان جلسه در نوار بالا نمایش داده می‌شوند.','از منو به تنظیم تم و در نقش مدرس به اطلاعات اتاق دسترسی دارید. دکمه خروج نیز در نوار کلاس است.','ناحیه اصلی ارتباط کلاس؛ محتوای داخل آن به وضعیت اتصال و نقش بستگی دارد.'];
document.querySelectorAll('[data-spot]').forEach(b=>b.addEventListener('click',()=>{document.querySelector('.spot-info').textContent=descriptions[Number(b.dataset.spot)];}));
})();