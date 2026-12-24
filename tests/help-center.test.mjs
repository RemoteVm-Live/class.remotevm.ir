import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
test('help includes teacher student classroom and FAQ sections',()=>{
 const html=read('help.html');
 for(const id of ['teacher','student','classroom','faq']) assert.ok(html.includes('id="'+id+'"'));
 assert.match(html,/lang="fa" dir="rtl"/);
 assert.match(html,/RemoteVM/);
});
test('help demos are independent and accessible',()=>{
 const html=read('help.html'),js=read('assets/js/v3-help.js');
 for(const role of ['teacher','student']) assert.ok(html.includes('data-demo="'+role+'"'));
 for(const action of ['prev','play','next','reset']) assert.ok(html.includes('data-action="'+action+'"'));
 assert.match(js,/prefers-reduced-motion/);
 assert.doesNotMatch(js,/createClassroom|joinClassroom|fetch\(/);
 assert.match(html,/aria-live="polite"/);
});
test('help images exist',()=>{
 for(const type of ['teacher','student','success','classroom'])
  for(const size of ['desktop','mobile']) assert.ok(existsSync('assets/images/help/'+type+'-'+size+'.png'));
});
