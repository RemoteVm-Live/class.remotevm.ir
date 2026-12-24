import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(fileURLToPath(new URL('../', import.meta.url)));
const STUB_ORIGIN = 'https://server.online-exam.ir';
const ENTRY_ERROR = 'بارگذاری کلاس انجام نشد';
const ENTRY_SUCCESS = 'به کلاس خوش آمدید';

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
await new Promise(resolveListen => server.listen(0, '127.0.0.1', resolveListen));
const baseUrl = `http://127.0.0.1:${server.address().port}/`;

const iframeStub = `<!doctype html>
<html><head><meta charset="utf-8"><title>RemoteVM classroom stub</title></head>
<body>
<script>
  window.addEventListener('message', function (event) {
    if (event.data && event.data.close === true) {
      setTimeout(function () { parent.postMessage({ action: 'disconnected' }, '*'); }, 10);
    }
  });
  parent.postMessage({ action: 'joined-room-complete' }, '*');
</script>
</body></html>`;

const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || undefined
});

const failures = [];
const requestedStubUrls = [];

async function scenario(name, fn) {
  const started = Date.now();
  try {
    await fn();
    console.log(`PASS ${name} (${Date.now() - started}ms)`);
  } catch (error) {
    failures.push(name);
    console.log(`FAIL ${name} (${Date.now() - started}ms)\n  ${String(error.message).split('\n').join('\n  ')}`);
  }
}

async function openPage() {
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  await context.addInitScript(() => {
    if (window !== window.top) return;
    const tracked = { message: new Set(), 'remotevm:iframe-message': new Set() };
    const nativeAdd = EventTarget.prototype.addEventListener;
    const nativeRemove = EventTarget.prototype.removeEventListener;
    EventTarget.prototype.addEventListener = function (type, listener, options) {
      if (this === window && Object.prototype.hasOwnProperty.call(tracked, type) && listener) {
        tracked[type].add(listener);
      }
      return nativeAdd.call(this, type, listener, options);
    };
    EventTarget.prototype.removeEventListener = function (type, listener, options) {
      if (this === window && Object.prototype.hasOwnProperty.call(tracked, type)) {
        tracked[type].delete(listener);
      }
      return nativeRemove.call(this, type, listener, options);
    };
    window.__listenerStats = () => ({
      message: tracked.message.size,
      hangup: tracked['remotevm:iframe-message'].size
    });
  });
  await context.route(`${STUB_ORIGIN}/**`, async route => {
    const url = route.request().url();
    requestedStubUrls.push(url);
    if (url.includes('roomfail')) {
      // Keep the navigation pending so the bridge's bounded load timeout fires.
      await new Promise(resolveDelay => {
        const timer = setTimeout(resolveDelay, 30000);
        timer.unref?.();
      });
      await route.abort().catch(() => {});
      return;
    }
    await route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: iframeStub });
  });

  const page = await context.newPage();
  const consoleErrors = [];
  const pageErrors = [];
  page.on('console', message => {
    if (message.type() === 'error') consoleErrors.push(message.text());
  });
  page.on('pageerror', error => pageErrors.push(error.message));
  page.on('dialog', dialog => dialog.accept());
  await page.goto(baseUrl, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.RemoteVMIframeBridge && window.RemoteVMClassIframeLifecycle);
  await page.evaluate(() => {
    window.__pageMarker = 'same-document';
  });
  return { context, page, consoleErrors, pageErrors };
}

async function waitForEntryOutcome(page) {
  await page.waitForFunction(() => {
    const loading = document.getElementById('loadingOverlay').classList.contains('active');
    if (loading) return false;
    const active = document.getElementById('classroomContainer').classList.contains('active');
    const errorShown = document.getElementById('toastMessage').textContent.includes('بارگذاری کلاس انجام نشد');
    const loginVisible = getComputedStyle(document.getElementById('loginScreen')).display !== 'none';
    return active || (errorShown && loginVisible);
  }, null, { timeout: 10000 });
  return page.evaluate(() => {
    const iframe = document.getElementById('mainVideoFrame');
    return {
      marker: window.__pageMarker,
      classroomActive: document.getElementById('classroomContainer').classList.contains('active'),
      loading: document.getElementById('loadingOverlay').classList.contains('active'),
      loginVisible: getComputedStyle(document.getElementById('loginScreen')).display !== 'none',
      toast: document.getElementById('toastMessage').textContent,
      iframeSrc: iframe?.getAttribute('src') || null,
      iframeCount: document.querySelectorAll('iframe').length,
      iframeConnected: !!iframe?.isConnected,
      userNameDisplayExists: !!document.getElementById('userNameDisplay'),
      userNameText: document.getElementById('userNameDisplay')?.textContent ?? null,
      roleClass: document.getElementById('userRoleDisplay')?.className ?? null,
      roleIconClass: document.querySelector('#userRoleDisplay i')?.className ?? null,
      roleImageCount: document.querySelectorAll('#userRoleDisplay img').length,
      xssFlag: window.__xss ?? null,
      listeners: window.__listenerStats ? window.__listenerStats() : null
    };
  });
}

async function createTeacherRoom(page, { name, className, roomId, password }) {
  await page.locator('.role-btn.teacher').click();
  await page.locator('#teacherName').fill(name);
  await page.locator('#className').fill(className);
  await page.locator('#roomId').fill(roomId);
  await page.locator('#roomPassword').fill(password);
  await page.locator('button[onclick="createClassroom()"]').click();
  await page.waitForFunction(() => getComputedStyle(document.getElementById('successMessage')).display !== 'none');
}

async function enterClassroom(page, role) {
  const selector = role === 'teacher'
    ? 'button[onclick="enterClassAsTeacher()"]'
    : 'button[onclick="joinClassroom()"]';
  await page.locator(selector).click();
  return waitForEntryOutcome(page);
}

async function leaveClassroom(page) {
  await page.evaluate(() => {
    window.__trackedFrames = window.__trackedFrames || [];
    window.__trackedFrames.push(document.getElementById('mainVideoFrame'));
  });
  await page.locator('button[onclick="leaveClass()"]').click();
  await page.waitForFunction(() => {
    const active = document.getElementById('classroomContainer').classList.contains('active');
    const loginVisible = getComputedStyle(document.getElementById('loginScreen')).display !== 'none';
    return !active && loginVisible && !leaveClassInProgress;
  }, null, { timeout: 10000 });
  return page.evaluate(() => {
    const current = document.getElementById('mainVideoFrame');
    const tracked = window.__trackedFrames || [];
    return {
      marker: window.__pageMarker,
      classroomActive: document.getElementById('classroomContainer').classList.contains('active'),
      loginVisible: getComputedStyle(document.getElementById('loginScreen')).display !== 'none',
      iframeCount: document.querySelectorAll('iframe').length,
      iframeSrc: current?.getAttribute('src') || null,
      trackedFrameCount: tracked.length,
      uniqueTrackedFrameCount: new Set(tracked).size,
      oldFramesDisconnected: tracked.every(frame => frame === current || !frame.isConnected),
      listeners: window.__listenerStats ? window.__listenerStats() : null,
      toast: document.getElementById('toastMessage').textContent
    };
  });
}

function collectEntryIssues(state, { roomId, role, name, consoleErrors, pageErrors, label }, issues) {
  const check = (condition, message) => {
    if (!condition) issues.push(`${label}: ${message}`);
  };
  check(state.classroomActive === true, `classroom did not open; toast="${state.toast}"; #userNameDisplay=${state.userNameDisplayExists}`);
  check(state.loading === false, 'loading overlay is still active');
  check(state.toast.includes(ENTRY_SUCCESS), `expected welcome toast, got "${state.toast}"`);
  check(!state.toast.includes(ENTRY_ERROR), `unexpected error toast "${state.toast}"`);
  check(Boolean(state.iframeSrc && state.iframeSrc.includes(roomId)), `iframe URL "${state.iframeSrc}" does not contain ${roomId}`);
  check(state.iframeCount === 1, `expected exactly one iframe, got ${state.iframeCount}`);
  check(state.iframeConnected === true, 'current iframe is detached');
  check(state.userNameDisplayExists === true, '#userNameDisplay was removed from the DOM');
  check(Boolean(state.userNameText && state.userNameText.includes(name)), `#userNameDisplay text "${state.userNameText}" does not include the user name`);
  check(state.roleClass === `user-role ${role}`, `unexpected role class "${state.roleClass}"`);
  check(
    state.roleIconClass === `fas ${role === 'teacher' ? 'fa-chalkboard-teacher' : 'fa-user-graduate'}`,
    `unexpected role icon "${state.roleIconClass}"`
  );
  check(state.marker === 'same-document', 'the page reloaded unexpectedly');
  check(state.roleImageCount === 0, 'user name was rendered as HTML');
  check(state.xssFlag === null, 'HTML in the user name executed');
  const entryErrors = consoleErrors.filter(text =>
    /Classroom entry failed|Cannot set properties of null|Cannot read properties of null/.test(text)
  );
  check(entryErrors.length === 0, `unexpected entry console errors: ${entryErrors.join(' | ')}`);
  check(pageErrors.length === 0, `unexpected page errors: ${pageErrors.join(' | ')}`);
}

function collectLeaveIssues(state, listenerBaseline, label, issues) {
  const check = (condition, message) => {
    if (!condition) issues.push(`${label}: ${message}`);
  };
  check(state.classroomActive === false, 'classroom still active after leave');
  check(state.loginVisible === true, 'login screen is not visible after leave');
  check(state.iframeCount === 1, `expected one clean blank iframe after leave, got ${state.iframeCount}`);
  check(state.iframeSrc === null, `reset iframe still has src "${state.iframeSrc}"`);
  check(state.oldFramesDisconnected === true, 'an old iframe is still connected');
  check(state.marker === 'same-document', 'the page reloaded during leave');
  check(JSON.stringify(state.listeners) === JSON.stringify(listenerBaseline), `window listeners leaked after leave (${JSON.stringify(state.listeners)} vs ${JSON.stringify(listenerBaseline)})`);
}

function assertNoScenarioIssues(issues) {
  assert.deepEqual(issues, [], `Scenario issues:\n- ${issues.join('\n- ')}`);
}

async function run() {
  await scenario('teacher can leave and enter a second room without reloading', async () => {
    const { context, page, consoleErrors, pageErrors } = await openPage();
    const issues = [];
    try {
      await createTeacherRoom(page, {
        name: 'Teacher One', className: 'Math101', roomId: 'roomt111', password: 'pass1111'
      });
      const first = await enterClassroom(page, 'teacher');
      collectEntryIssues(first, { roomId: 'roomt111', role: 'teacher', name: 'Teacher One', consoleErrors, pageErrors, label: 'teacher first entry' }, issues);
      const baseline = first.listeners;
      if (JSON.stringify(baseline) !== JSON.stringify({ message: 1, hangup: 0 })) {
        issues.push(`teacher first entry: unexpected listener baseline ${JSON.stringify(baseline)}`);
      }

      const left = await leaveClassroom(page);
      collectLeaveIssues(left, baseline, 'teacher leave', issues);

      await createTeacherRoom(page, {
        name: 'Teacher One', className: 'Math102', roomId: 'roomt222', password: 'pass2222'
      });
      const second = await enterClassroom(page, 'teacher');
      collectEntryIssues(second, { roomId: 'roomt222', role: 'teacher', name: 'Teacher One', consoleErrors, pageErrors, label: 'teacher second entry' }, issues);
      if (JSON.stringify(second.listeners) !== JSON.stringify(baseline)) {
        issues.push(`teacher second entry: window listeners changed from ${JSON.stringify(baseline)} to ${JSON.stringify(second.listeners)}`);
      }
      assertNoScenarioIssues(issues);
    } finally {
      await context.close();
    }
  });

  await scenario('student can leave and join a second room without reloading', async () => {
    const { context, page, consoleErrors, pageErrors } = await openPage();
    const issues = [];
    try {
      await page.locator('.role-btn.student').click();
      await page.locator('#studentName').fill('Student One');
      await page.locator('#studentRoomId').fill('roomstu111');
      await page.locator('#studentRoomPassword').fill('pass1111');
      const first = await enterClassroom(page, 'student');
      collectEntryIssues(first, { roomId: 'roomstu111', role: 'student', name: 'Student One', consoleErrors, pageErrors, label: 'student first join' }, issues);
      const baseline = first.listeners;

      const left = await leaveClassroom(page);
      collectLeaveIssues(left, baseline, 'student leave', issues);

      await page.locator('.role-btn.student').click();
      await page.locator('#studentName').fill('Student One');
      await page.locator('#studentRoomId').fill('roomstu222');
      await page.locator('#studentRoomPassword').fill('pass2222');
      const second = await enterClassroom(page, 'student');
      collectEntryIssues(second, { roomId: 'roomstu222', role: 'student', name: 'Student One', consoleErrors, pageErrors, label: 'student second join' }, issues);
      if (JSON.stringify(second.listeners) !== JSON.stringify(baseline)) {
        issues.push(`student second join: window listeners changed from ${JSON.stringify(baseline)} to ${JSON.stringify(second.listeners)}`);
      }
      assertNoScenarioIssues(issues);
    } finally {
      await context.close();
    }
  });

  await scenario('teacher re-entry still works after a 3.2 second delay outside the classroom', async () => {
    const { context, page, consoleErrors, pageErrors } = await openPage();
    const issues = [];
    try {
      await createTeacherRoom(page, {
        name: 'Teacher Delay', className: 'Delay101', roomId: 'roomdelay111', password: 'pass1111'
      });
      const first = await enterClassroom(page, 'teacher');
      collectEntryIssues(first, { roomId: 'roomdelay111', role: 'teacher', name: 'Teacher Delay', consoleErrors, pageErrors, label: 'delayed first entry' }, issues);
      const baseline = first.listeners;

      const left = await leaveClassroom(page);
      collectLeaveIssues(left, baseline, 'delayed leave', issues);
      await page.waitForTimeout(3200);

      await createTeacherRoom(page, {
        name: 'Teacher Delay', className: 'Delay102', roomId: 'roomdelay222', password: 'pass2222'
      });
      const second = await enterClassroom(page, 'teacher');
      collectEntryIssues(second, { roomId: 'roomdelay222', role: 'teacher', name: 'Teacher Delay', consoleErrors, pageErrors, label: 'delayed second entry' }, issues);
      if (JSON.stringify(second.listeners) !== JSON.stringify(baseline)) {
        issues.push(`delayed second entry: window listeners changed from ${JSON.stringify(baseline)} to ${JSON.stringify(second.listeners)}`);
      }
      assertNoScenarioIssues(issues);
    } finally {
      await context.close();
    }
  });

  await scenario('three consecutive teacher cycles keep one iframe and do not leak listeners', async () => {
    const { context, page, consoleErrors, pageErrors } = await openPage();
    const issues = [];
    try {
      let baseline = null;
      let completedCycles = 0;
      for (let cycle = 1; cycle <= 3; cycle += 1) {
        const roomId = `roomcyc10${cycle}`;
        await createTeacherRoom(page, {
          name: 'Teacher Cycle', className: `Cycle10${cycle}`, roomId, password: `pass111${cycle}`
        });
        const entered = await enterClassroom(page, 'teacher');
        collectEntryIssues(entered, { roomId, role: 'teacher', name: 'Teacher Cycle', consoleErrors, pageErrors, label: `cycle ${cycle} enter` }, issues);
        baseline = baseline || entered.listeners;
        if (JSON.stringify(entered.listeners) !== JSON.stringify(baseline)) {
          issues.push(`cycle ${cycle} enter: listeners changed from ${JSON.stringify(baseline)} to ${JSON.stringify(entered.listeners)}`);
        }
        if (!entered.classroomActive) {
          issues.push(`cycle ${cycle} enter: stopping cycle loop because the classroom did not open`);
          break;
        }

        const left = await leaveClassroom(page);
        collectLeaveIssues(left, baseline, `cycle ${cycle} leave`, issues);
        if (left.listeners?.hangup !== 0) issues.push(`cycle ${cycle} leave: hangup listener leaked (${left.listeners?.hangup})`);
        if (left.listeners?.message !== 1) issues.push(`cycle ${cycle} leave: message listener count is ${left.listeners?.message} instead of 1`);
        completedCycles += 1;
      }
      const final = await page.evaluate(() => {
        const tracked = window.__trackedFrames || [];
        const current = document.getElementById('mainVideoFrame');
        return {
          iframeCount: document.querySelectorAll('iframe').length,
          trackedFrameCount: tracked.length,
          uniqueTrackedFrameCount: new Set(tracked).size,
          oldFramesDisconnected: tracked.every(frame => !frame.isConnected),
          currentConnected: !!current?.isConnected,
          listeners: window.__listenerStats()
        };
      });
      if (completedCycles !== 3) issues.push(`expected three completed cycles, got ${completedCycles}`);
      if (final.iframeCount !== 1) issues.push(`expected one iframe after three cycles, got ${final.iframeCount}`);
      if (final.trackedFrameCount !== 3) issues.push(`expected three tracked classroom iframes, got ${final.trackedFrameCount}`);
      if (final.uniqueTrackedFrameCount !== 3) issues.push(`expected three unique classroom iframes, got ${final.uniqueTrackedFrameCount}`);
      if (final.oldFramesDisconnected !== true) issues.push('old iframes must be detached after each cycle');
      if (final.currentConnected !== true) issues.push('the current reset iframe must remain connected');
      if (JSON.stringify(final.listeners) !== JSON.stringify(baseline)) {
        issues.push(`final window listeners changed from ${JSON.stringify(baseline)} to ${JSON.stringify(final.listeners)}`);
      }
      assertNoScenarioIssues(issues);
    } finally {
      await context.close();
    }
  });

  await scenario('HTML in the user name is rendered as text and never executed', async () => {
    const { context, page, consoleErrors, pageErrors } = await openPage();
    const issues = [];
    try {
      const hostileName = '<img src=x onerror="window.__xss=1">';
      await createTeacherRoom(page, {
        name: hostileName, className: 'SafeName', roomId: 'roomxss111', password: 'pass1111'
      });
      const entered = await enterClassroom(page, 'teacher');
      collectEntryIssues(entered, { roomId: 'roomxss111', role: 'teacher', name: hostileName, consoleErrors, pageErrors, label: 'hostile name entry' }, issues);
      if (entered.roleImageCount !== 0) issues.push('hostile name created an <img> inside the role header');
      if (entered.xssFlag !== null) issues.push('hostile name executed script through innerHTML');
      assertNoScenarioIssues(issues);
    } finally {
      await context.close();
    }
  });

  await scenario('a real navigation timeout resets the iframe, restores entry, and allows a later entry', async () => {
    const { context, page, consoleErrors, pageErrors } = await openPage();
    const issues = [];
    try {
      await page.evaluate(() => {
        window.__nativeSetTimeout = window.setTimeout;
        window.setTimeout = function (callback, delay, ...args) {
          return window.__nativeSetTimeout(callback, delay >= 20000 ? 150 : delay, ...args);
        };
        window.__frameBeforeFailure = document.getElementById('mainVideoFrame');
      });
      await createTeacherRoom(page, {
        name: 'Teacher Fail', className: 'Fail101', roomId: 'roomfail111', password: 'pass1111'
      });
      const failed = await enterClassroom(page, 'teacher');
      const check = (condition, message) => {
        if (!condition) issues.push(`timeout scenario: ${message}`);
      };
      check(failed.classroomActive === false, 'failed navigation must not leave the classroom active');
      check(failed.loginVisible === true, 'failed navigation must restore the login screen');
      check(failed.loading === false, 'failed navigation must hide the loading overlay');
      check(failed.toast.includes(ENTRY_ERROR), `expected the classroom load error toast, got "${failed.toast}"`);
      check(failed.iframeSrc === null, 'failed navigation must leave a clean blank iframe');
      check(failed.userNameDisplayExists === true, 'role header must survive a failed navigation');
      check(requestedStubUrls.some(url => url.includes('roomfail111')), 'the failing classroom URL was never requested');
      const failureDetails = await page.evaluate(() => {
        const current = document.getElementById('mainVideoFrame');
        const previous = window.__frameBeforeFailure;
        return { replaced: current !== previous, previousDisconnected: !previous?.isConnected };
      });
      check(failureDetails.replaced === true, 'failed navigation must replace the stalled iframe');
      check(failureDetails.previousDisconnected === true, 'failed navigation must detach the stalled iframe');
      check(
        consoleErrors.some(text => text.includes('Classroom entry failed') && text.includes('Timed out waiting for the classroom iframe to load')),
        `expected a load-timeout console error, got: ${consoleErrors.join(' | ')}`
      );

      await page.evaluate(() => {
        window.setTimeout = window.__nativeSetTimeout;
      });
      // After a failed entry the login screen is restored on the teacher form;
      // a real user goes back to role selection before creating another room.
      await page.locator('#teacherForm button[onclick="backToRoleSelection()"]').click();
      const consoleErrorOffset = consoleErrors.length;
      const pageErrorOffset = pageErrors.length;
      await createTeacherRoom(page, {
        name: 'Teacher Recover', className: 'Recover101', roomId: 'roomok999', password: 'pass9999'
      });
      const recovered = await enterClassroom(page, 'teacher');
      collectEntryIssues(recovered, {
        roomId: 'roomok999',
        role: 'teacher',
        name: 'Teacher Recover',
        consoleErrors: consoleErrors.slice(consoleErrorOffset),
        pageErrors: pageErrors.slice(pageErrorOffset),
        label: 'recovery entry after timeout'
      }, issues);
      assertNoScenarioIssues(issues);
    } finally {
      await context.close();
    }
  });
}

try {
  await run();
} finally {
  await browser.close();
  await new Promise(resolveClose => server.close(resolveClose));
}

console.log(`Re-entry browser regression: ${failures.length ? 'FAIL' : 'PASS'} (${failures.length} failed)`);
if (failures.length) {
  console.log('Failed scenarios: ' + failures.join('; '));
  process.exitCode = 1;
}
