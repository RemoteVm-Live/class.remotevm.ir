(() => {
'use strict';
const $=(s,r=document)=>r.querySelector(s),$$=(s,r=document)=>Array.from(r.querySelectorAll(s));
const progress=$('#docsProgress');
function updateProgress(){
 const root=document.documentElement,scrollable=root.scrollHeight-root.clientHeight;
 if(progress)progress.style.width=(scrollable>0?(root.scrollTop/scrollable)*100:0)+'%';
}
window.addEventListener('scroll',updateProgress,{passive:true});window.addEventListener('resize',updateProgress);updateProgress();
const toc=$('.docs-toc'),toggle=$('#tocToggle');
if(toggle&&toc)toggle.addEventListener('click',()=>{const collapsed=toc.classList.toggle('collapsed');toggle.setAttribute('aria-expanded',String(!collapsed));});
const tocLinks=$$('#tocLinks a'),sections=tocLinks.map(a=>$(a.getAttribute('href'))).filter(Boolean);
if('IntersectionObserver'in window){
 const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{if(entry.isIntersecting){tocLinks.forEach(a=>a.classList.toggle('active',a.getAttribute('href')==='#'+entry.target.id));}})},{rootMargin:'-15% 0px -70% 0px',threshold:0});
 sections.forEach(section=>observer.observe(section));
}
const layouts={
 teacher:{title:'مدرس و محتوا',text:'تصویر مدرس در قاب بزرگ و منبع دوم در قاب کناری نمایش داده می‌شود.',slots:'۰ و ۱',use:'تدریس معمول همراه با نمایش هم‌زمان مدرس و اسلاید یا نرم‌افزار.',cells:[['مدرس · جایگاه ۰','cell-slot-0'],['محتوا · جایگاه ۱','cell-slot-1']],mode:'teacher'},
 content:{title:'تمام‌صفحه محتوا',text:'یک منبع تمام سطح صحنه را می‌گیرد و قاب جداگانه مدرس وجود ندارد.',slots:'۱',use:'نمایش اسلاید، صفحه نرم‌افزار، ویدئو یا محتوای آموزشی.',cells:[['محتوا · جایگاه ۱','cell-slot-1']],mode:'content'},
 split:{title:'دو قاب کنار هم',text:'دو منبع با عرض برابر در کنار یکدیگر قرار می‌گیرند.',slots:'۰ و ۱',use:'مقایسه دو منبع یا نمایش مدرس در کنار محتوای دوم.',cells:[['مدرس · جایگاه ۰','cell-slot-0'],['منبع دوم · جایگاه ۱','cell-slot-1']],mode:'split'},
 grid:{title:'چهار قاب',text:'چهار منبع در شبکه دو در دو نمایش داده می‌شوند.',slots:'۰، ۱، ۲ و ۳',use:'پنل چندنفره شامل مدرس و سه منبع دیگر.',cells:[['۰','cell-slot-0'],['۱','cell-slot-1'],['۲','cell-slot-2'],['۳','cell-slot-3']],mode:'grid'},
 guests:{title:'چهار مهمان',text:'چهار منبع در شبکه دو در دو قرار می‌گیرند؛ این قالب قاب جداگانه مدرس ندارد.',slots:'۱، ۲، ۳ و ۴',use:'گفت‌وگوی گروهی یا نمایش چهار مهمان در کنار هم.',cells:[['مهمان ۱ · جایگاه ۱','cell-slot-1'],['مهمان ۲ · جایگاه ۲','cell-slot-2'],['مهمان ۳ · جایگاه ۳','cell-slot-3'],['مهمان ۴ · جایگاه ۴','cell-slot-4']],mode:'guests'},
 pip:{title:'تصویر در تصویر',text:'جایگاه ۱ قاب اصلی را پر می‌کند و جایگاه ۰ به‌صورت قاب کوچک روی آن قرار می‌گیرد.',slots:'۱ و ۰',use:'نمایش اسلاید یا نرم‌افزار همراه با تصویر کوچک مدرس.',cells:[['محتوا · جایگاه ۱','cell-slot-1'],['مدرس · جایگاه ۰','cell-slot-0']],mode:'pip'}
};
const canvas=$('#layoutCanvas');
function showLayout(key){
 const data=layouts[key];if(!data||!canvas)return;
 canvas.className='layout-canvas mode-'+data.mode;canvas.replaceChildren();
 data.cells.forEach(([label,cls])=>{const cell=document.createElement('div');cell.className='layout-cell '+cls;cell.textContent=label;canvas.append(cell);});
 $('#layoutKicker').textContent='الگوی '+(Object.keys(layouts).indexOf(key)+1);
 $('#layoutTitle').textContent=data.title;$('#layoutText').textContent=data.text;$('#layoutSlots').textContent=data.slots;$('#layoutUse').textContent=data.use;
 $$('.layout-tab').forEach(button=>{const active=button.dataset.layoutDemo===key;button.classList.toggle('active',active);button.setAttribute('aria-pressed',String(active));});
}
$$('[data-layout-demo]').forEach(button=>button.addEventListener('click',()=>showLayout(button.dataset.layoutDemo)));
showLayout('teacher');
const checklist=$('#studioChecklist'),count=$('#checkCount'),bar=$('#checkBar');
function updateChecklist(){
 if(!checklist)return;const boxes=$$('input[type="checkbox"]',checklist),done=boxes.filter(b=>b.checked).length;
 if(count)count.textContent=done+' از '+boxes.length+' مورد';
 if(bar)bar.style.width=(boxes.length?done/boxes.length*100:0)+'%';
 boxes.forEach(box=>box.closest('label').classList.toggle('done',box.checked));
}
if(checklist){$$('input[type="checkbox"]',checklist).forEach(box=>box.addEventListener('change',updateChecklist));$('#checkReset')?.addEventListener('click',()=>{$$('input[type="checkbox"]',checklist).forEach(box=>box.checked=false);updateChecklist();});updateChecklist();}
const search=$('#faqSearch'),faqItems=$$('#faqItems details');
if(search)search.addEventListener('input',()=>{const q=search.value.trim().toLocaleLowerCase('fa');faqItems.forEach(item=>{item.hidden=!!q&&!item.textContent.toLocaleLowerCase('fa').includes(q);});});
})();