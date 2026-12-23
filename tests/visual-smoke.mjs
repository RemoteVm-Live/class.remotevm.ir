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
let assertions = 0;
const record = (label, ok, detail = '') => {
  assertions += 1;
  console.log((ok ? 'PASS ' : 'FAIL ') + label + (detail ? ' — ' + detail : ''));
  if (!ok) failures.push(label);
};
const viewports = [
  { name: 'mobile-320', width: 320, height: 740, mobile: true },
  { name: 'mobile-390', width: 390, height: 844, mobile: true },
  { name: 'tablet-768', width: 768, height: 1024, mobile: false },
  { name: 'tablet-1024', width: 1024, height: 900, mobile: false },
  { name: 'desktop-1440', width: 1440, height: 960, mobile: false }
];

const waitForLayout = page => page.waitForTimeout(180);
const capture = async (page, name) => {
  const original = await page.evaluate(() => {
    const toast = document.getElementById('toast');
    const header = document.getElementById('mainHeader');
    const root = document.documentElement;
    const state = {
      toastDisplay: toast?.style.display || '',
      headerPosition: header?.style.position || '',
      scrollBehavior: root.style.scrollBehavior || ''
    };
    if (toast) toast.style.display = 'none';
    if (header) header.style.position = 'static';
    root.style.scrollBehavior = 'auto';
    window.scrollTo(0, 0);
    return state;
  });
  await page.waitForTimeout(100);
  await page.screenshot({ path: resolve(output, name + '.png'), fullPage: true });
  await page.evaluate(state => {
    const toast = document.getElementById('toast');
    const header = document.getElementById('mainHeader');
    if (toast) toast.style.display = state.toastDisplay;
    if (header) header.style.position = state.headerPosition;
    document.documentElement.style.scrollBehavior = state.scrollBehavior;
  }, original);
};

try {
  for (const viewport of viewports) {
    const page = await browser.newPage({ viewport, deviceScaleFactor: 1 });
    page.on('pageerror', error => failures.push(viewport.name + ': ' + error.message));
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded' });
    await waitForLayout(page);

    await capture(page, 'entry-role-selection-' + viewport.name);
    const dimensions = await page.evaluate(() => ({
      viewport: document.documentElement.clientWidth,
      content: document.documentElement.scrollWidth
    }));
    record(viewport.name + ' entry has no horizontal overflow', dimensions.content <= dimensions.viewport, JSON.stringify(dimensions));

    const roleSemantics = await page.locator('.role-btn').evaluateAll(buttons =>
      buttons.length === 2 && buttons.every(button =>
        button.tagName === 'BUTTON' && button.type === 'button' &&
        button.getAttribute('aria-label') && button.getAttribute('aria-describedby')
      )
    );
    record(viewport.name + ' role choices are native accessible buttons', roleSemantics);

    const roleTargets = await page.locator('.role-btn').evaluateAll(buttons =>
      buttons.every(button => {
        const rect = button.getBoundingClientRect();
        return rect.width >= 44 && rect.height >= 44;
      })
    );
    record(viewport.name + ' role choices meet touch target minimum', roleTargets);
    if (viewport.mobile) {
      const mainHeader = await page.locator('#mainHeader .hamburger-btn').evaluate(button =>
        button.getAttribute('aria-label') && button.querySelector('i') && button.textContent.trim() === ''
      );
      record(viewport.name + ' top navigation uses an accessible icon-only menu button', mainHeader);
    }

    // Keyboard activation: the teacher path must work with Enter, not only pointer clicks.
    await page.locator('.role-btn.teacher').focus();
    record(viewport.name + ' role action has visible keyboard focus',
      await page.locator('.role-btn.teacher').evaluate(el => el.matches(':focus-visible')));
    await page.keyboard.press('Enter');
    await waitForLayout(page);
    record(viewport.name + ' keyboard Enter opens teacher form', await page.locator('#teacherForm').evaluate(el => el.classList.contains('active')));
    record(viewport.name + ' teacher-specific banner is active',
      await page.locator('.entry-story').getAttribute('data-mode') === 'teacher' &&
      (await page.locator('#entryStoryTitle').textContent()).includes('بسازید'));
    record(viewport.name + ' create-class action exposes its dedicated CTA',
      await page.locator('.role-btn.teacher .role-card-action').count() === 1);
    record(viewport.name + ' keyboard role selection moves focus into teacher form',
      await page.locator('#teacherName').evaluate(el => el === document.activeElement));
    await capture(page, 'teacher-form-' + viewport.name);

    const teacherLayout = await page.evaluate(() => {
      const form = document.getElementById('teacherForm').getBoundingClientRect();
      const shell = document.querySelector('.entry-shell').getBoundingClientRect();
      const inputs = [...document.querySelectorAll('#teacherForm .form-input')];
      return {
        formBottom: form.bottom,
        shellBottom: shell.bottom,
        pageHeight: document.documentElement.scrollHeight,
        minInputFont: Math.min(...inputs.map(input => parseFloat(getComputedStyle(input).fontSize)))
      };
    });
    record(viewport.name + ' teacher form is not clipped',
      teacherLayout.formBottom <= teacherLayout.shellBottom + 1 && teacherLayout.shellBottom <= teacherLayout.pageHeight + 1,
      JSON.stringify(teacherLayout));
    if (viewport.mobile) record(viewport.name + ' form inputs remain at least 16px', teacherLayout.minInputFont >= 16, String(teacherLayout.minInputFont));

    record(viewport.name + ' teacher history is secondary and collapsed',
      await page.locator('#teacherForm .history-disclosure').evaluate(el => !el.open));
    record(viewport.name + ' empty teacher history has a clear state',
      (await page.locator('#teacherClassHistory option').first().textContent()).includes('هنوز کلاسی'));
    record(viewport.name + ' teacher password visibility control exists',
      await page.locator('#teacherForm .password-visibility-toggle').count() === 1);

    // Trigger and inspect field-level validation before entering valid values.
    await page.locator('#teacherForm .btn-primary').click();
    await waitForLayout(page);
    const teacherErrors = await page.evaluate(() => ({
      name: document.getElementById('teacherNameError').classList.contains('show'),
      className: document.getElementById('classNameError').classList.contains('show'),
      password: document.getElementById('roomPasswordError').classList.contains('show'),
      focused: document.activeElement?.id,
      invalid: document.getElementById('teacherName').getAttribute('aria-invalid')
    }));
    record(viewport.name + ' teacher validation identifies missing fields',
      teacherErrors.name && teacherErrors.className && teacherErrors.password && teacherErrors.focused === 'teacherName' && teacherErrors.invalid === 'true',
      JSON.stringify(teacherErrors));
    await capture(page, 'teacher-validation-' + viewport.name);

    await page.locator('#teacherName').fill('دکتر احمدی');
    await page.locator('#className').fill('Math1404');
    await page.locator('#roomPassword').fill('Class1234');
    await page.locator('#teacherForm .history-disclosure summary').click();
    record(viewport.name + ' teacher history disclosure opens',
      await page.locator('#teacherClassHistory').isVisible());
    await page.locator('#teacherForm .history-disclosure summary').click();

    await page.locator('#teacherForm .password-visibility-toggle').click();
    record(viewport.name + ' teacher password visibility toggles accessibly',
      await page.locator('#roomPassword').evaluate(el => el.type === 'text') &&
      await page.locator('#teacherForm .password-visibility-toggle').getAttribute('aria-pressed') === 'true');
    await page.locator('#teacherForm .password-visibility-toggle').click();

    await page.locator('#teacherForm .btn-primary').click();
    await waitForLayout(page);
    const success = await page.evaluate(() => {
      const link = document.getElementById('directLinkDisplay');
      return {
        visible: getComputedStyle(document.getElementById('successMessage')).display !== 'none',
        roomId: document.getElementById('roomIdDisplay').textContent,
        password: document.getElementById('roomPassDisplay').textContent,
        linkText: link.textContent,
        linkHref: link.href,
        linkCopy: !!document.querySelector('[onclick*="directLinkDisplay"]')
      };
    });
    record(viewport.name + ' class creation exposes ID, password and direct link',
      success.visible && !!success.roomId && success.password === 'Class1234' &&
      success.linkText === success.linkHref && success.linkHref.includes('/?room=') &&
      success.linkHref.includes('&p=Class1234&sl&broadcast') && success.linkCopy,
      JSON.stringify(success));
    await page.locator('#toast').evaluate(el => el.classList.remove('show'));
    await page.waitForTimeout(650); // allow the success panel's scroll/fade transition to settle
    await capture(page, 'teacher-class-created-' + viewport.name);

    // Return to role selection and test student validation and history.
    await page.locator('#teacherForm .btn-secondary').click();
    await waitForLayout(page);
    record(viewport.name + ' back action restores the default entry banner',
      await page.locator('.entry-story').getAttribute('data-mode') === 'default');
    await page.locator('.role-btn.student').focus();
    await page.keyboard.press('Enter');
    await waitForLayout(page);
    record(viewport.name + ' keyboard Enter opens student form',
      await page.locator('#studentForm').evaluate(el => el.classList.contains('active')));
    record(viewport.name + ' student-specific banner is active',
      await page.locator('.entry-story').getAttribute('data-mode') === 'student' &&
      (await page.locator('#entryStoryTitle').textContent()).includes('ملحق شوید'));
    record(viewport.name + ' join-class action exposes its dedicated CTA',
      await page.locator('.role-btn.student .role-card-action').count() === 1);
    await capture(page, 'student-form-' + viewport.name);
    record(viewport.name + ' student history is secondary and collapsed',
      await page.locator('#studentForm .history-disclosure').evaluate(el => !el.open));
    record(viewport.name + ' empty student history has a clear state',
      (await page.locator('#studentClassHistory option').first().textContent()).includes('هنوز کلاسی'));

    await page.locator('#studentForm .btn-primary').click();
    await waitForLayout(page);
    const studentErrors = await page.evaluate(() => ({
      name: document.getElementById('studentNameError').classList.contains('show'),
      room: document.getElementById('studentRoomIdError').classList.contains('show'),
      password: document.getElementById('studentRoomPasswordError').classList.contains('show'),
      focused: document.activeElement?.id
    }));
    record(viewport.name + ' student validation identifies each missing field',
      studentErrors.name && studentErrors.room && studentErrors.password && studentErrors.focused === 'studentName',
      JSON.stringify(studentErrors));
    await capture(page, 'student-validation-' + viewport.name);

    await page.locator('#studentName').fill('علی حسینی');
    await page.locator('#studentRoomId').fill('class123456');
    await page.locator('#studentRoomPassword').fill('Class1234');
    await page.locator('#studentForm .password-visibility-toggle').click();
    record(viewport.name + ' student password visibility toggles',
      await page.locator('#studentRoomPassword').evaluate(el => el.type === 'text'));
    await page.locator('#studentForm .password-visibility-toggle').click();

    // Exercise parent-page leave and saved-class re-entry with a deterministic
    // iframe replacement stub; real cross-origin hangup is covered by Node tests.
    await page.evaluate(() => {
      localStorage.setItem('teacherClasses', JSON.stringify([{ className: 'Math1404', roomId: 'teacher123', password: 'Teach1234', teacherName: 'دکتر احمدی' }]));
      localStorage.setItem('studentClasses', JSON.stringify([{ roomId: 'saved123', password: 'Saved1234', studentName: 'علی حسینی' }]));
      populateClassHistory();
      window.confirm = () => true;
      window.RemoteVMClassIframeLifecycle = {
        async reset() {
          const oldFrame = document.getElementById('mainVideoFrame');
          const freshFrame = oldFrame.cloneNode(false);
          freshFrame.removeAttribute('src');
          oldFrame.replaceWith(freshFrame);
          return freshFrame;
        }
      };
      currentRole = 'student';
      roomInfo = { roomId: 'class123456', password: 'Class1234' };
      userInfo = { role: 'student', name: 'علی حسینی' };
      localStorage.setItem('roomInfo', JSON.stringify(roomInfo));
      localStorage.setItem('userInfo', JSON.stringify(userInfo));
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('mainHeader').style.display = 'none';
      document.getElementById('classroomHeader').style.display = 'flex';
      document.getElementById('classroomContainer').classList.add('active');
    });
    await page.evaluate(() => leaveClass());
    const leaveState = await page.evaluate(() => ({
      entryVisible: getComputedStyle(document.getElementById('loginScreen')).display !== 'none',
      classroomClosed: !document.getElementById('classroomContainer').classList.contains('active'),
      iframeSrc: document.getElementById('mainVideoFrame').getAttribute('src'),
      savedHistory: JSON.parse(localStorage.getItem('studentClasses') || '[]').some(item => item.roomId === 'saved123'),
      activeSessionCleared: !localStorage.getItem('roomInfo') && !localStorage.getItem('userInfo'),
      banner: document.querySelector('.entry-story').dataset.mode
    }));
    record(viewport.name + ' leave restores entry and preserves saved class history',
      leaveState.entryVisible && leaveState.classroomClosed && leaveState.iframeSrc === null &&
      leaveState.savedHistory && leaveState.activeSessionCleared && leaveState.banner === 'default',
      JSON.stringify(leaveState));
    await page.locator('.role-btn.student').click();
    await page.locator('#studentForm .history-disclosure').evaluate(el => { el.open = true; });
    await page.locator('#studentClassHistory').selectOption('saved123');
    await page.evaluate(() => loadStudentClass());
    record(viewport.name + ' saved class can be selected again without parent reload',
      await page.locator('#studentRoomId').inputValue() === 'saved123' &&
      await page.locator('#studentRoomPassword').inputValue() === 'Saved1234');

    // Theme preference is tested through the actual menu control.
    await page.evaluate(() => {
      applyThemePreference('light', true);
      toggleHamburgerMenu();
    });
    await page.locator('#themeToggleBtn').click();
    const dark = await page.evaluate(() => ({
      theme: document.documentElement.dataset.theme,
      stored: localStorage.getItem('rv3-theme'),
      ariaLabel: document.getElementById('themeToggleBtn').getAttribute('aria-label'),
      label: document.getElementById('themeToggleBtn').textContent
    }));
    record(viewport.name + ' menu theme control switches and persists dark theme',
      dark.theme === 'dark' && dark.stored === 'dark' && dark.ariaLabel.includes('تاریک') && dark.label.includes('تاریک'), JSON.stringify(dark));
    await page.locator('#toast').evaluate(el => el.classList.remove('show'));
    await capture(page, 'entry-dark-theme-' + viewport.name);

    // Render classroom shell without starting a live camera/microphone session.
    await page.evaluate(() => {
      document.getElementById('hamburgerMenu').classList.remove('active');
      document.body.style.overflow = '';
      document.getElementById('toast').classList.remove('show');
      document.getElementById('loginScreen').style.display = 'none';
      document.getElementById('mainHeader').style.display = 'none';
      document.getElementById('classroomHeader').style.display = 'flex';
      document.getElementById('classroomContainer').classList.add('active');
      document.getElementById('whiteboardBtn').classList.add('show');
    });
    await waitForLayout(page);
    if (viewport.mobile) {
      const iconOnly = await page.locator('.classroom-header .top-controls > button').evaluateAll(buttons =>
        buttons.every(button => getComputedStyle(button).fontSize === '0px' && button.getAttribute('aria-label'))
      );
      record(viewport.name + ' classroom header controls are icon-only and labelled', iconOnly);
      const headerLayout = await page.locator('.classroom-header').evaluate(header => ({
        height: header.getBoundingClientRect().height,
        headerDirection: getComputedStyle(header).flexDirection,
        headerWrap: getComputedStyle(header).flexWrap,
        controlsDirection: getComputedStyle(header.querySelector('.top-controls')).flexDirection,
        infoDirection: getComputedStyle(header.querySelector('.class-info')).flexDirection,
        infoWrap: getComputedStyle(header.querySelector('.class-info')).flexWrap
      }));
      record(viewport.name + ' classroom header remains compact and horizontal',
        headerLayout.height <= 70 && headerLayout.headerDirection === 'row' &&
        headerLayout.headerWrap === 'nowrap' && headerLayout.controlsDirection === 'row' && headerLayout.infoDirection === 'row' &&
        headerLayout.infoWrap === 'nowrap', JSON.stringify(headerLayout));
      const targets = await page.locator('.classroom-header .top-controls > button').evaluateAll(buttons =>
        buttons.every(button => {
          const rect = button.getBoundingClientRect();
          return rect.width >= 40 && rect.height >= 40;
        })
      );
      record(viewport.name + ' classroom header controls remain touch-sized', targets);
    }
    await capture(page, 'classroom-header-' + viewport.name);
    const finalWidth = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
    record(viewport.name + ' final state has no horizontal overflow', finalWidth);
    await page.close();
  }

  for (const route of ['help.html', '404.html']) {
    for (const viewport of [viewports[1], viewports[4]]) {
      const page = await browser.newPage({ viewport });
      await page.goto('http://127.0.0.1:4173/' + route, { waitUntil: 'domcontentloaded' });
      await waitForLayout(page);
      await capture(page, route.replace('.html', '') + '-' + viewport.name);
      const width = await page.evaluate(() => ({
        viewport: document.documentElement.clientWidth,
        content: document.documentElement.scrollWidth
      }));
      record(route + ' at ' + viewport.name + ' has no horizontal overflow', width.content <= width.viewport, JSON.stringify(width));
      await page.close();
    }
  }
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

console.log('Visual QA assertions: ' + assertions + '; failures: ' + failures.length);
if (failures.length) process.exitCode = 1;
