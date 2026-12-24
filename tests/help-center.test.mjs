import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('help sections and entry demo',()=>{
 const html=read('help.html');
 for(const id of ['teacher','student','classroom','faq']) assert.ok(html.includes('id="'+id+'"'));
 assert.match(html,/lang="fa" dir="rtl"/);
 assert.match(html,/help-entry-demo.html/);
 assert.doesNotMatch(html,/نمایش آموزشی؛ هیچ اتاق واقعی ساخته نمی‌شود/);
});
test('entry demo mirrors login UI without live handlers',()=>{
 const html=read('help-entry-demo.html'),js=read('assets/js/v3-entry-demo.js');
 for(const id of ['roleSelection','teacherForm','studentForm','teacherName','studentName','successMessage']) assert.ok(html.includes('id="'+id+'"'));
 assert.match(html,/v3-login.css/);
 assert.doesNotMatch(html,/\son(?:click|input|change|submit)=/);
 assert.doesNotMatch(js,/createClassroom|joinClassroom|fetch\(/);
 assert.match(js,/prefers-reduced-motion/);
});
test('help images exist',()=>{
 for(const type of ['teacher','student','success','classroom'])
  for(const size of ['desktop','mobile']) assert.ok(existsSync('assets/images/help/'+type+'-'+size+'.png'));
});
