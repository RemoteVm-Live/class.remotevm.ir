import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const bridgeSource = fs.readFileSync(new URL('../assets/js/v3-iframe-api.js', import.meta.url), 'utf8');
const pageSource = fs.readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function createBridgeHarness(initialTheme = 'light') {
  const messages = [];
  const windowListeners = new Map();
  let observerCallback;
  const makeIframe = (src = 'https://server.online-exam.ir/?room=test&p=secret&sl&broadcast') => {
    const listeners = new Map();
    return {
      src,
      contentWindow: {
        postMessage(data, targetOrigin) {
          messages.push({ data, targetOrigin, iframe: this });
        }
      },
      hasAttribute(name) { return name === 'src' && Boolean(this.src); },
      getAttribute(name) { return name === 'src' ? this.src : null; },
      addEventListener(name, callback) { listeners.set(name, callback); },
      removeEventListener(name) { listeners.delete(name); },
      fire(name) { listeners.get(name)?.(); },
      listeners
    };
  };

  const iframe = makeIframe();
  const container = { current: iframe, querySelector() { return this.current; }, appendChild() {} };
  const document = {
    documentElement: { dataset: { theme: initialTheme } },
    querySelector(selector) {
      assert.equal(selector, '.video-container');
      return container;
    }
  };
  const window = {
    addEventListener(name, callback) {
      const current = windowListeners.get(name) || [];
      current.push(callback);
      windowListeners.set(name, current);
    },
    dispatchEvent() {},
    setTimeout,
    RemoteVMVdoBridge: null
  };
  class MutationObserver {
    constructor(callback) { observerCallback = callback; }
    observe() {}
    trigger() { observerCallback?.(); }
  }
  const context = { window, document, MutationObserver, URL, Object, CustomEvent: class CustomEvent {} };
  vm.runInNewContext(bridgeSource, context, { filename: 'v3-iframe-api.js' });

  const dispatchTheme = (theme) => {
    document.documentElement.dataset.theme = theme;
    for (const callback of windowListeners.get('remotevm:theme-change') || []) {
      callback({ detail: { theme } });
    }
  };

  return {
    messages, window, document, container, iframe,
    dispatchTheme,
    triggerObserver() { observerCallback?.(); },
    makeIframe
  };
}

const styleMessages = messages => messages.filter(item => item.data && typeof item.data.style === 'string');

test('iframe receives the current light/dark theme after its load event using the exact backend origin', () => {
  for (const theme of ['light', 'dark']) {
    const harness = createBridgeHarness(theme);
    harness.iframe.fire('load');
    const style = styleMessages(harness.messages).at(-1);
    assert.ok(style, 'expected a VDO.Ninja style command');
    assert.equal(style.targetOrigin, 'https://server.online-exam.ir');
    assert.match(style.data.style, new RegExp(`synchronized VDO\\.Ninja UI theme: ${theme}`));
    assert.match(style.data.style, theme === 'dark' ? /#101918/ : /#f2f4f0/);
  }
});

test('live theme changes send IFRAME API style commands without changing iframe src or reloading it', () => {
  const harness = createBridgeHarness('light');
  harness.iframe.fire('load');
  const originalSrc = harness.iframe.src;
  const messageCount = harness.messages.length;

  harness.dispatchTheme('dark');
  const darkStyle = styleMessages(harness.messages).at(-1);
  assert.ok(harness.messages.length > messageCount);
  assert.match(darkStyle.data.style, /synchronized VDO\\.Ninja UI theme: dark/);
  assert.equal(darkStyle.targetOrigin, 'https://server.online-exam.ir');
  assert.equal(harness.iframe.src, originalSrc);

  harness.dispatchTheme('light');
  const lightStyle = styleMessages(harness.messages).at(-1);
  assert.match(lightStyle.data.style, /synchronized VDO\\.Ninja UI theme: light/);
  assert.equal(harness.iframe.src, originalSrc);
});

test('theme selected before iframe readiness and after iframe replacement is applied on the next load', () => {
  const harness = createBridgeHarness('light');
  harness.dispatchTheme('dark'); // The frame has not loaded; no message can be sent yet.
  assert.equal(styleMessages(harness.messages).length, 0);

  harness.iframe.fire('load');
  assert.match(styleMessages(harness.messages).at(-1).data.style, /synchronized VDO\\.Ninja UI theme: dark/);

  const replacement = harness.makeIframe();
  harness.container.current = replacement;
  harness.triggerObserver();
  replacement.fire('load');
  assert.match(styleMessages(harness.messages).at(-1).data.style, /synchronized VDO\\.Ninja UI theme: dark/);
  assert.equal(styleMessages(harness.messages).at(-1).targetOrigin, 'https://server.online-exam.ir');
});

test('the page broadcasts theme changes and retains existing teacher/student URL builders', () => {
  assert.match(pageSource, /window\\.dispatchEvent\\(new CustomEvent\\('remotevm:theme-change'/);
  assert.match(pageSource, /const SERVER_URL\\s*=\\s*['"]https:\\/\\/server\\.online-exam\\.ir['"]/);
  assert.match(pageSource, /\\$\\{SERVER_URL\\}\\/\\?proxy&director=\\$\\{roomInfo\\.roomId\\}&password=\\$\\{roomInfo\\.password\\}&showdirector/);
  assert.match(pageSource, /\\$\\{SERVER_URL\\}\\/\\?room=\\$\\{roomInfo\\.roomId\\}&p=\\$\\{roomInfo\\.password\\}&sl&broadcast/);
});
