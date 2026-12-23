import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function extractFunction(sourceText, name) {
  const start = sourceText.indexOf(`function ${name}(`);
  assert.notEqual(start, -1, `expected function ${name} in index.html`);
  const open = sourceText.indexOf('{', start);
  let depth = 0;
  for (let index = open; index < sourceText.length; index += 1) {
    if (sourceText[index] === '{') depth += 1;
    if (sourceText[index] === '}') depth -= 1;
    if (depth === 0) return sourceText.slice(start, index + 1);
  }
  throw new Error(`unterminated function ${name}`);
}

test('classroom header keeps a stable role icon and name span', () => {
  const header = source.match(/<div class="user-role" id="userRoleDisplay">[\s\S]*?<\/div>/);
  assert.ok(header, 'expected the #userRoleDisplay header markup');
  assert.match(header[0], /<i class="fas fa-user" id="userRoleIcon" aria-hidden="true"><\/i>/);
  assert.match(header[0], /<span id="userNameDisplay">کاربر<\/span>/);
});

test('teacher and student entry flows update the role header through setClassroomUserRole', () => {
  const teacherBody = extractFunction(source, 'enterClassAsTeacher');
  const studentBody = extractFunction(source, 'joinClassroom');

  assert.ok(teacherBody.includes("setClassroomUserRole('teacher', userInfo.name)"));
  assert.ok(studentBody.includes("setClassroomUserRole('student', userInfo.name)"));

  for (const [label, body] of [['teacher', teacherBody], ['student', studentBody]]) {
    assert.doesNotMatch(body, /userRoleDisplay|userRoleIcon|userNameDisplay/, `${label} entry must not touch header elements directly`);
    assert.doesNotMatch(body, /innerHTML/, `${label} entry must not rewrite header markup with innerHTML`);
  }

  assert.equal((source.match(/getElementById\('userRoleDisplay'\)/g) || []).length, 1);
  assert.equal((source.match(/getElementById\('userNameDisplay'\)/g) || []).length, 1);
  assert.equal((source.match(/getElementById\('userRoleIcon'\)/g) || []).length, 1);
});

test('setClassroomUserRole updates classes and text in place for both roles', () => {
  const helperSource = extractFunction(source, 'setClassroomUserRole');
  const makeElements = () => ({
    userRoleDisplay: { className: 'user-role' },
    userRoleIcon: { className: 'fas fa-user' },
    userNameDisplay: { textContent: 'کاربر' }
  });
  const setup = () => {
    const elements = makeElements();
    const document = {
      getElementById(id) { return elements[id] || null; }
    };
    const setClassroomUserRole = vm.runInNewContext(`(${helperSource})`, { document });
    return { elements, setClassroomUserRole, document };
  };

  {
    const { elements, setClassroomUserRole } = setup();
    setClassroomUserRole('teacher', 'Teacher One');
    assert.equal(elements.userRoleDisplay.className, 'user-role teacher');
    assert.equal(elements.userRoleIcon.className, 'fas fa-chalkboard-teacher');
    assert.equal(elements.userNameDisplay.textContent, 'Teacher One (استاد)');
    assert.equal(elements.userRoleDisplay.innerHTML, undefined);
    assert.equal(elements.userNameDisplay.innerHTML, undefined);
  }

  {
    const { elements, setClassroomUserRole } = setup();
    setClassroomUserRole('student', 'Student One');
    assert.equal(elements.userRoleDisplay.className, 'user-role student');
    assert.equal(elements.userRoleIcon.className, 'fas fa-user-graduate');
    assert.equal(elements.userNameDisplay.textContent, 'Student One (دانش‌آموز)');
    assert.equal(elements.userRoleDisplay.innerHTML, undefined);
    assert.equal(elements.userNameDisplay.innerHTML, undefined);
  }
});

test('setClassroomUserRole renders HTML-like names as text and fails clearly when header elements are missing', () => {
  const helperSource = extractFunction(source, 'setClassroomUserRole');
  const hostileName = '<img src=x onerror="window.__xss=1">';
  const elements = {
    userRoleDisplay: { className: 'user-role' },
    userRoleIcon: { className: 'fas fa-user' },
    userNameDisplay: { textContent: 'کاربر' }
  };
  const setClassroomUserRole = vm.runInNewContext(`(${helperSource})`, {
    document: { getElementById(id) { return elements[id] || null; } }
  });

  setClassroomUserRole('teacher', hostileName);
  assert.equal(elements.userNameDisplay.textContent, `${hostileName} (استاد)`);
  assert.equal(elements.userRoleDisplay.innerHTML, undefined);
  assert.equal(elements.userNameDisplay.innerHTML, undefined);

  const brokenHelper = vm.runInNewContext(`(${helperSource})`, {
    document: { getElementById(id) { return id === 'userRoleDisplay' ? {} : null; } }
  });
  assert.throws(() => brokenHelper('teacher', 'Teacher'), /Classroom header elements are missing\./);
});
