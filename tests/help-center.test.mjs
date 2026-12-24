import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('entry demo is a single automatic sequential timeline',()=>{
 const html=read('help-entry-demo.html'),js=read('assets/js/v3-entry-demo.js'),help=read('help.html');
 assert.match(html,/id="roleSelection"/);assert.match(html,/id="teacherForm"/);assert.match(html,/id="studentForm"/);
 assert.match(html,/id="successMessage"/);assert.match(html,/id="studentDemoBanner"/);
 assert.doesNotMatch(html,/demo-toolbar|demoPlay|demoReset/);
 assert.match(js,/repeat:-1/);assert.match(js,/teacherFields\.forEach/);assert.match(js,/studentFields\.forEach/);
 assert.match(js,/visible\(success,true\)/);assert.match(js,/visible\(studentBanner,true\)/);
 assert.doesNotMatch(js,/addEventListener\('click'/);
 assert.doesNotMatch(help,/نمایش آموزشی؛ هیچ اتاق واقعی ساخته نمی‌شود/);
});
test('help layout is full width with compact page gutters',()=>{
 const css=read('assets/css/v3-help.css');
 assert.match(css,/\.wrap\{width:100%;max-width:none/);
 assert.match(css,/\.entry-demo iframe\{display:block;width:100%/);
});
