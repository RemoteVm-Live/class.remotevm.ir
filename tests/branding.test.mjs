import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const textExtensions = new Set(['.html', '.css', '.js', '.mjs', '.md', '.yml', '.yaml', '.xml', '.txt']);
const excludedFiles = new Set(['LICENSE']);
const legacyBrand = String.fromCharCode(86, 68, 79, 46, 78, 105, 110, 106, 97);
const legacyDomain = String.fromCharCode(118, 100, 111, 46, 110, 105, 110, 106, 97);

function collectTextFiles(directory) {
  const files = [];
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    if (entry.name === '.git' || entry.name === 'node_modules') continue;
    const absolute = path.join(directory, entry.name);
    if (entry.isDirectory()) files.push(...collectTextFiles(absolute));
    else if (textExtensions.has(path.extname(entry.name).toLowerCase()) && !excludedFiles.has(entry.name)) files.push(absolute);
  }
  return files;
}

test('RemoteVM source maintains independent branding without legacy vendor names', () => {
  const files = collectTextFiles(root);
  const violations = [];
  for (const file of files) {
    const source = fs.readFileSync(file, 'utf8');
    if (source.includes(legacyBrand) || source.toLowerCase().includes(legacyDomain)) {
      violations.push(path.relative(root, file));
    }
  }
  assert.deepEqual(violations, [], 'legacy vendor branding remains in source files');
});

test('landing page and embedded classroom carry RemoteVM identity', () => {
  const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  const bridge = fs.readFileSync(path.join(root, 'assets/js/v3-iframe-api.js'), 'utf8');
  assert.match(html, /<title>[^<]*RemoteVM/);
  assert.match(html, /<meta name="author" content="RemoteVM"/);
  assert.match(html, /title="محیط کلاس آنلاین RemoteVM"/);
  assert.match(bridge, /RemoteVMIframeBridge/);
  assert.match(bridge, /remotevm:iframe-message/);
});
