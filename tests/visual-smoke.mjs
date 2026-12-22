import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, mkdir } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const output = resolve(root, 'artifacts/visual-qa');
await mkdir(output, { recursive: true });

const mime = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.ico': 'image/x-icon'
};

const server = createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://127.0.0.1');
    let pathname = decodeURIComponent(url.pathname);
    if (pathname === '/') pathname = '/index.html';
    const file = resolve(root, '.' + pathname);
    if (file !== root && !file.startsWith(root + sep)) {
      res.writeHead(403).end('Forbidden');
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
    res.end(body);
  } catch {
    res.writeHead(404).end('Not found');
  }
});
await new Promise(resolveListen => server.listen(4173, '127.0.0.1', resolveListen));

const browser = await chromium.launch({ headless: true });
const failures = [];
const record = (label, ok, detail = '') => {
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures.push(label);
};
const viewports = [
  { name: 'mobile-320', width: 320, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'tablet-768', width: 768, height: 1024 },
  { name: 'tablet-1024', width: 1024, height: 900 },
  { name: 'desktop-1440', width: 1440, height: 960 }
];

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    page.on('pageerror', error => failures.push(`${viewport.name}: ${error.message}`));
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await page.waitForTimeout(450);
    await page.screenshot({ path: resolve(output, `entry-${viewport.name}.png`), fullPage: true });
    const width = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth
    }));
    record(`${viewport.name} entry has no horizontal overflow`, width.content <= width.viewport, JSON.stringify(width));

    if (viewport.name === 'desktop-1440' || viewport.name === 'mobile-390') {
      await page.locator('.role-btn.teacher').click();
      await page.waitForTimeout(600);
      record(`${viewport.name} teacher form opens`, await page.locator('#teacherForm').isVisible());
      const teacherBounds = await page.evaluate(() => {
        const form = document.getElementById('teacherForm').getBoundingClientRect();
        const shell = document.querySelector('.entry-shell').getBoundingClientRect();
        return { formBottom: form.bottom, shellBottom: shell.bottom, pageHeight: document.documentElement.scrollHeight };
      });
      record(`${viewport.name} teacher form is not clipped`, teacherBounds.formBottom <= teacherBounds.shellBottom + 1 && teacherBounds.shellBottom <= teacherBounds.pageHeight + 1, JSON.stringify(teacherBounds));
      await page.screenshot({ path: resolve(output, `teacher-form-${viewport.name}.png`), fullPage: true });
      await page.locator('#teacherForm .btn-secondary').click();
      await page.locator('.role-btn.student').click();
      await page.waitForTimeout(600);
      record(`${viewport.name} student form opens`, await page.locator('#studentForm').isVisible());
      const studentBounds = await page.evaluate(() => {
        const form = document.getElementById('studentForm').getBoundingClientRect();
        const shell = document.querySelector('.entry-shell').getBoundingClientRect();
        return { formBottom: form.bottom, shellBottom: shell.bottom, pageHeight: document.documentElement.scrollHeight };
      });
      record(`${viewport.name} student form is not clipped`, studentBounds.formBottom <= studentBounds.shellBottom + 1 && studentBounds.shellBottom <= studentBounds.pageHeight + 1, JSON.stringify(studentBounds));
      await page.screenshot({ path: resolve(output, `student-form-${viewport.name}.png`), fullPage: true });

      await page.evaluate(() => {
        document.getElementById('loginScreen').style.display = 'none';
        document.getElementById('mainHeader').style.display = 'none';
        document.getElementById('classroomHeader').style.display = 'flex';
        document.getElementById('classroomContainer').classList.add('active');
      });
      await page.screenshot({ path: resolve(output, `classroom-shell-${viewport.name}.png`), fullPage: true });
      await page.close();
    } else {
      await page.close();
    }
  }

  for (const route of ['help.html', '404.html']) {
    for (const viewport of [viewports[1], viewports[4]]) {
      const page = await browser.newPage({ viewport });
      await page.goto(`http://127.0.0.1:4173/${route}`, { waitUntil: 'domcontentloaded' });
      await page.waitForTimeout(450);
      await page.screenshot({ path: resolve(output, `${route.replace('.html','')}-${viewport.name}.png`), fullPage: true });
      const width = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
      }));
      record(`${route} at ${viewport.name} has no horizontal overflow`, width.content <= width.viewport, JSON.stringify(width));
      await page.close();
    }
  }
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

console.log(`Visual QA failures: ${failures.length}`);
if (failures.length) process.exitCode = 1;
