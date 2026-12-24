import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const lifecycleSource = fs.readFileSync(
  new URL('../assets/js/v3-iframe-lifecycle.js', import.meta.url),
  'utf8'
);
const indexSource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function makeFrame(attributes = {}) {
  const attrs = new Map(Object.entries(attributes));
  const calls = [];
  const frame = {
    get attributes() { return [...attrs].map(([name, value]) => ({ name, value })); },
    nextSibling: null,
    parentNode: harness.container,
    isConnected: true,
    calls,
    onload: () => {},
    onerror: () => {},
    contentWindow: {
      postMessage(payload, targetOrigin) {
        calls.push({ payload, targetOrigin });
      }
    },
    getAttribute(name) { return attrs.has(name) ? attrs.get(name) : null; },
    setAttribute(name, value) { attrs.set(name, String(value)); },
    removeAttribute(name) { attrs.delete(name); },
    cloneNode() {
      return makeFrame(Object.fromEntries(attrs.entries()));
    },
    remove() {
      this.isConnected = false;
      this.replaced = true;
      if (harness.currentFrame === this) harness.currentFrame = null;
    },
    replaceWith(replacement) {
      harness.currentFrame = replacement;
      this.replaced = true;
    }
  };
  Object.defineProperty(frame, 'src', {
    get() { return attrs.get('src') || ''; },
    set(value) { attrs.set('src', String(value)); }
  });
  return frame;
}

let harness;

function setup(src = 'https://server.online-exam.ir/?room=room123&p=secret&sl&broadcast') {
  const delays = [];
  const events = [];
  harness = { container: { insertBefore(next) { next.parentNode = this; harness.currentFrame = next; } } };
  harness.currentFrame = makeFrame({
      id: 'mainVideoFrame',
      class: 'video-iframe',
      title: 'محیط کلاس آنلاین external classroom service',
      allow: 'camera; microphone; display-capture; fullscreen',
      allowfullscreen: '',
      src
    });

  const document = {
    createElement(tag) { assert.equal(tag, 'iframe'); return makeFrame(); },
    getElementById(id) {
      return id === 'mainVideoFrame' ? harness.currentFrame : null;
    }
  };
  const window = {
    location: { href: 'https://class.remotevm.ir/' },
    setTimeout(callback, delay) {
      delays.push(delay);
      queueMicrotask(callback);
      return delays.length;
    },
    clearTimeout() {},
    addEventListener() {},
    removeEventListener() {},
    dispatchEvent(event) { events.push(event); }
  };
  class CustomEvent {
    constructor(type, init) { this.type = type; this.detail = init?.detail; }
  }

  vm.runInNewContext(lifecycleSource, {
    document, window, URL, SERVER_URL: 'https://server.online-exam.ir',
    CustomEvent, console
  });

  return { delays, events, window };
}

test('leave requests a normal classroom hangup using the exact backend origin', async () => {
  const { delays, window: vmWindow } = setup();
  const oldFrame = harness.currentFrame;

  await vmWindow.RemoteVMClassIframeLifecycle.reset();
  assert.equal(oldFrame.calls.length, 1);
  assert.equal(oldFrame.calls[0].payload.close, true);
  assert.deepEqual(Object.keys(oldFrame.calls[0].payload), ['close']);
  assert.equal(oldFrame.calls[0].targetOrigin, 'https://server.online-exam.ir');
  assert.deepEqual(delays, [1200]);
});

test('reset replaces the iframe browsing context and preserves its permissions', async () => {
  const { window: vmWindow } = setup();
  const oldFrame = harness.currentFrame;

  await vmWindow.RemoteVMClassIframeLifecycle.reset();

  const freshFrame = harness.currentFrame;
  assert.notEqual(freshFrame, oldFrame);
  assert.equal(oldFrame.replaced, true);
  assert.equal(freshFrame.getAttribute('src'), null);
  assert.equal(freshFrame.getAttribute('id'), 'mainVideoFrame');
  assert.equal(freshFrame.getAttribute('allow'), 'camera; microphone; display-capture; fullscreen');
  assert.equal(freshFrame.getAttribute('allowfullscreen'), '');
  assert.equal(freshFrame.getAttribute('title'), 'محیط کلاس آنلاین external classroom service');
  assert.equal(oldFrame.onload, null);
  assert.equal(oldFrame.onerror, null);
});

test('reset does not send a hangup command to an unexpected iframe origin', async () => {
  const { window: vmWindow } = setup('https://untrusted.example/room');
  const oldFrame = harness.currentFrame;

  await vmWindow.RemoteVMClassIframeLifecycle.reset();

  assert.equal(oldFrame.calls.length, 0);
  assert.notEqual(harness.currentFrame, oldFrame);
});

test('leaveClass awaits deterministic reset and never navigates to an empty iframe URL', () => {
  const leaveStart = indexSource.indexOf('async function leaveClass()');
  const leaveEnd = indexSource.indexOf('function showLoading(', leaveStart);
  assert.ok(leaveStart >= 0 && leaveEnd > leaveStart, 'leaveClass must remain a complete function');
  const leaveBody = indexSource.slice(leaveStart, leaveEnd);
  assert.match(leaveBody, /await lifecycle\.reset\(\)/);
  assert.doesNotMatch(leaveBody, /mainVideoFrame['"]\)\.src\s*=\s*['"]['"]/);
  assert.match(indexSource, /assets\/js\/v3-iframe-lifecycle\.js/);
});
