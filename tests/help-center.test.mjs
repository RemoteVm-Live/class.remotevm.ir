import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('entry demo uses pinned local GSAP and one automatic looping timeline',()=>{
 const html=read('help-entry-demo.html'),js=read('assets/js/v3-entry-demo.js');
 assert.ok(existsSync('assets/js/vendor/gsap-3.12.5.min.js'));
 assert.match(html,/assets\/js\/vendor\/gsap-3\.12\.5\.min\.js/);
 assert.doesNotMatch(html,/cdn\.jsdelivr\.net\/npm\/gsap/);
 assert.match(js,/repeat:-1/);
 assert.match(js,/teacher-success/);assert.match(js,/student-success/);
 assert.match(js,/typeof window\.gsap\.timeline==='function'/);
});
