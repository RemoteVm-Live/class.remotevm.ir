import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../assets/css/v3-design-system.css', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

test('Class V3 uses the approved RemoteVM dark signature tokens', () => {
  assert.match(css, /--rv3-canvas:\s*#050a11/i);
  assert.match(css, /--rv3-surface:\s*#0b1722/i);
  assert.match(css, /--rv3-cyan:\s*#50e4ef/i);
  assert.match(css, /--rv3-success:\s*#79f2c0/i);
  assert.match(css, /--rv3-teacher:\s*#e8ad58/i);
  assert.match(css, /--rv3-student:\s*#50e4ef/i);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('visual theme update preserves backend, role URL builders and storage contracts', () => {
  assert.match(html, /const SERVER_URL\s*=\s*['"]https:\/\/server\.online-exam\.ir['"]/);
  assert.match(html, /\$\{SERVER_URL\}\/\?proxy&director=\$\{roomInfo\.roomId\}&password=\$\{roomInfo\.password\}&showdirector/);
  assert.match(html, /\$\{SERVER_URL\}\/\?room=\$\{roomInfo\.roomId\}&p=\$\{roomInfo\.password\}&sl&broadcast/);
  assert.match(html, /localStorage\.removeItem\(['"]roomInfo['"]\)/);
  assert.match(html, /localStorage\.removeItem\(['"]userInfo['"]\)/);
});
