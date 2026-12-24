import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const css = fs.readFileSync(new URL('../assets/css/v3-design-system.css', import.meta.url), 'utf8');
const loginCss = fs.readFileSync(new URL('../assets/css/v3-login.css', import.meta.url), 'utf8');
const classroomCss = fs.readFileSync(new URL('../assets/css/v3-classroom.css', import.meta.url), 'utf8');
const responsiveCss = fs.readFileSync(new URL('../assets/css/v3-responsive.css', import.meta.url), 'utf8');
const redesignCss = fs.readFileSync(new URL('../assets/css/v3-redesign.css', import.meta.url), 'utf8');
const html = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const help = fs.readFileSync(new URL('../help.html', import.meta.url), 'utf8');
const notFound = fs.readFileSync(new URL('../404.html', import.meta.url), 'utf8');

test('Class V3 uses the approved RemoteVM signature and semantic role tokens', () => {
  assert.match(css, /--rv3-canvas:\s*#050a11/i);
  assert.match(css, /--rv3-surface:\s*#0b1722/i);
  assert.match(css, /--rv3-cyan:\s*#50e4ef/i);
  assert.match(css, /--rv3-success:\s*#79f2c0/i);
  assert.match(css, /--rv3-teacher:\s*#e8ad58/i);
  assert.match(css, /--rv3-student:\s*#50e4ef/i);
  assert.match(css, /prefers-reduced-motion:\s*reduce/);
});

test('entry experience has a distinct responsive composition', () => {
  assert.match(html, /class="entry-shell"/);
  assert.match(html, /class="entry-story"/);
  assert.match(html, /class="entry-signal"/);
  assert.match(loginCss, /grid-template-columns:\s*minmax\(290px/);
  assert.match(loginCss, /@media\(max-width:760px\)/);
  assert.match(loginCss, /@media\(max-width:480px\)/);
  assert.match(responsiveCss, /@media\(min-width:761px\) and \(max-width:1024px\)/);
});

test('existing teacher and student workflows retain their DOM contracts', () => {
  for (const id of [
    'roleSelection', 'teacherForm', 'studentForm', 'teacherClassHistory',
    'teacherName', 'className', 'roomId', 'roomPassword', 'simplePassword',
    'minimalRoom', 'successMessage', 'studentClassHistory', 'studentName',
    'studentRoomId', 'studentRoomPassword', 'roomIdDisplay', 'roomPassDisplay'
  ]) assert.ok(html.includes(`id="${id}"`), `missing required element: ${id}`);
  assert.match(html, /id="whiteboardBtn" onclick="openWhiteboardNewTab\(\)"/);
  assert.match(html, /id="mainVideoFrame"/);
  assert.match(classroomCss, /\.classroom-container\.active/);
});

test('visual update preserves backend, role URL builders and storage contracts', () => {
  assert.match(html, /const SERVER_URL\s*=\s*['"]https:\/\/server\.online-exam\.ir['"]/);
  assert.match(html, /\$\{SERVER_URL\}\/\?proxy&director=\$\{roomInfo\.roomId\}&password=\$\{roomInfo\.password\}&showdirector/);
  assert.match(html, /\$\{SERVER_URL\}\/\?room=\$\{roomInfo\.roomId\}&p=\$\{roomInfo\.password\}&sl&broadcast/);
  assert.match(html, /localStorage\.removeItem\(['"]roomInfo['"]\)/);
  assert.match(html, /localStorage\.removeItem\(['"]userInfo['"]\)/);
});

test('help and not-found pages load the shared editorial design system', () => {
  assert.match(help, /\/assets\/css\/v3-content\.css/);
  assert.match(notFound, /\/assets\/css\/v3-content\.css/);
  assert.match(notFound, /href="https:\/\/class\.remotevm\.ir"/);
  assert.match(notFound, /href="https:\/\/class\.remotevm\.ir\/help\.html"/);
});


test('full V3 redesign replaces the legacy dark template with a grounded learning-studio system', () => {
  assert.match(html, /assets\/css\/v3-redesign\.css/);
  assert.match(redesignCss, /--rv3-canvas:\s*#f2f4f0/i);
  assert.match(redesignCss, /--rv3-text:\s*#172c30/i);
  assert.match(redesignCss, /\.entry-story\s*\{/);
  assert.match(redesignCss, /\.classroom-container\.active/);
  assert.match(redesignCss, /prefers-reduced-motion:\s*reduce/);
  assert.match(redesignCss, /@media\(max-width:480px\)/);
  assert.match(html, /const SERVER_URL\s*=\s*['"]https:\/\/server\.online-exam\.ir['"]/);
});


test('V3 theme defaults to the operating-system preference and supports explicit overrides', () => {
  assert.match(html, /let preference = 'system'/);
  assert.match(html, /prefers-color-scheme:\s*dark/);
  assert.match(html, /root\.dataset\.themePreference = preference/);
  assert.match(html, /root\.dataset\.theme = preference === 'system'/);
  assert.match(html, /function resolveThemePreference\(preference\)/);
  assert.match(html, /function applyThemePreference\(preference, persist\)/);
  assert.match(html, /localStorage\.setItem\(['\"]rv3-theme['\"], validPreference\)/);
  assert.match(html, /themeMediaQuery\.addEventListener\('change'/);
  assert.match(html, /current === 'system' \? 'light'/);
  assert.match(html, /id=\"themeToggleBtn\"/);
  assert.match(html, /تم: سیستم/);
  assert.match(redesignCss, /html\[data-theme=\"dark\"\][\s\S]*?--rv3-header-bg/);
  assert.match(redesignCss, /color-scheme:\s*dark/);
});

test('classroom header uses a single compact row and theme-aware controls', () => {
  assert.match(redesignCss, /header\.classroom-header\s*\{[\s\S]*?flex-wrap:nowrap/);
  assert.match(redesignCss, /\.classroom-header \.top-controls\s*\{[\s\S]*?flex-direction:row/);
  assert.match(redesignCss, /@media\(max-width:760px\)[\s\S]*?height:58px/);
  assert.match(redesignCss, /flex:0 0 40px/);
  assert.match(redesignCss, /--rv3-control-bg/);
  assert.match(redesignCss, /--rv3-menu-bg/);
  assert.match(redesignCss, /\.classroom-container \.fullscreen-btn/);
});
test('mobile classroom header keeps controls icon-only and touch-sized', () => {
  assert.match(redesignCss, /@media\(max-width:760px\)[\s\S]*?font-size:0/);
  assert.match(redesignCss, /min-width:42px/);
  assert.match(html, /aria-label="خروج از کلاس"/);
  assert.match(html, /aria-label="باز کردن تخته وایت‌برد"/);
});

test('teacher class details expose the generated direct join link in success and menu panels', () => {
  assert.match(html, /id="directLinkDisplay"/);
  assert.match(html, /id="menuDirectLink"/);
  assert.match(html, /directLinkDisplay\.href = directLink/);
  assert.match(html, /menuDirectLink\.href = directLink/);
  assert.match(html, /copyText\('directLinkDisplay'\)/);
});


test('role selection uses native accessible buttons with clear teacher/student intent', () => {
  assert.match(html, /<button type="button" class="role-btn teacher"/);
  assert.match(html, /<button type="button" class="role-btn student"/);
  assert.match(html, /aria-describedby="teacherRoleDescription"/);
  assert.match(html, /aria-describedby="studentRoleDescription"/);
  assert.match(html, /role-selection-heading/);
  assert.match(redesignCss, /\.role-btn:focus-visible/);
});

test('teacher and student forms keep history secondary and expose password visibility controls', () => {
  assert.match(html, /<details class="history-disclosure">/);
  assert.match(html, /id="teacherClassHistory"/);
  assert.match(html, /id="studentClassHistory"/);
  assert.match(html, /togglePasswordVisibility\('roomPassword', this\)/);
  assert.match(html, /togglePasswordVisibility\('studentRoomPassword', this\)/);
  assert.match(html, /id="teacherNameError"/);
  assert.match(html, /id="studentNameError"/);
  assert.match(html, /id="studentRoomIdError"/);
  assert.match(html, /clearRequiredFieldError/);
  assert.match(redesignCss, /\.history-disclosure/);
  assert.match(redesignCss, /\.input-with-action/);
});

test('teacher success state exposes a copyable direct link alongside room credentials', () => {
  assert.match(html, /id="roomIdDisplay"/);
  assert.match(html, /id="roomPassDisplay"/);
  assert.match(html, /id="directLinkDisplay"/);
  assert.match(html, /copyText\('directLinkDisplay'\)/);
  assert.match(html, /menuDirectLink/);
  assert.match(redesignCss, /#teacherForm \.info-item/);
});

test('manual theme choice remains menu-accessible and the RemoteVM iframe bridge receives resolved theme changes', () => {
  assert.match(html, /id=\"themeToggleBtn\"/);
  assert.match(html, /function toggleTheme\(\)/);
  assert.match(html, /localStorage\.setItem\(['\"]rv3-theme['\"]/);
  assert.match(html, /detail:\s*\{ theme: nextTheme, preference: validPreference \}/);
  assert.match(redesignCss, /html\[data-theme=\"dark\"\]/);
  assert.match(redesignCss, /html\[data-theme=\"dark\"\] \.history-disclosure/);
});


test('V3.2 entry banners change for create/join flows and reset to the default state', () => {
  assert.match(html, /id="entryStoryEyebrow"/);
  assert.match(html, /id="entryStoryTitle"/);
  assert.match(html, /id="entryStoryDescription"/);
  assert.match(html, /function updateEntryStory\(mode = 'default'\)/);
  assert.match(html, /updateEntryStory\(role\)/);
  assert.match(html, /updateEntryStory\('default'\)/);
  assert.match(html, /02 \/ CREATE CLASS/);
  assert.match(html, /03 \/ JOIN CLASS/);
  assert.match(redesignCss, /\.entry-story\[data-mode="teacher"\]/);
  assert.match(redesignCss, /\.entry-story\[data-mode="student"\]/);
});

test('V3.2 role actions have distinct, accessible, responsive interaction states in both themes', () => {
  assert.match(redesignCss, /\.role-btn:hover/);
  assert.match(redesignCss, /\.role-btn:active/);
  assert.match(redesignCss, /\.role-btn:focus-visible/);
  assert.match(redesignCss, /\.role-btn \.role-card-action/);
  assert.match(redesignCss, /html\[data-theme="dark"\] \.role-btn/);
  assert.match(redesignCss, /@media\(max-width:480px\)[\s\S]*?\.role-btn/);
  assert.match(redesignCss, /prefers-reduced-motion:\s*reduce/);
});

test('V3.2 leave flow resets iframe, preserves class history, and restores entry without a page reload', () => {
  assert.match(html, /await lifecycle\.reset\(\)/);
  assert.match(html, /populateClassHistory\(\);[\s\S]*?updateEntryStory\('default'\)/);
  assert.match(html, /localStorage\.removeItem\(['"]roomInfo['"]\)/);
  assert.match(html, /localStorage\.removeItem\(['"]userInfo['"]\)/);
  assert.doesNotMatch(html, /location\.reload\(/);
});
