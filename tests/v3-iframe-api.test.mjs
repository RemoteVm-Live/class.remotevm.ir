import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../assets/js/v3-iframe-api.js', import.meta.url), 'utf8');

function createHarness() {
  const windowListeners = new Map();
  const messages = [];
  const timers = new Map();
  let timerId = 0;
  let currentIframe;

  const makeIframe = () => {
    const attributes = new Map([['id', 'mainVideoFrame']]);
    const listeners = new Map();
    const frame = {
      parentNode: videoContainer,
      get attributes() { return [...attributes].map(([name, value]) => ({ name, value })); },
      setAttribute(name, value) { attributes.set(name, String(value)); },
      replaceWith(next) { currentIframe = next; },
      contentWindow: {
        postMessage(data, targetOrigin) {
          messages.push({ source: frame.contentWindow, data, targetOrigin });
        }
      },
      addEventListener(type, callback) {
        const entries = listeners.get(type) || [];
        entries.push(callback);
        listeners.set(type, entries);
      },
      removeEventListener(type, callback) {
        listeners.set(type, (listeners.get(type) || []).filter(item => item !== callback));
      },
      dispatch(type) {
        for (const callback of [...(listeners.get(type) || [])]) callback({ type });
      },
      getAttribute(name) { return attributes.has(name) ? attributes.get(name) : null; },
      hasAttribute(name) { return attributes.has(name); },
      get src() { return attributes.get('src') || ''; },
      set src(value) { attributes.set('src', String(value)); },
      get listenerCount() {
        return [...listeners.values()].reduce((sum, entries) => sum + entries.length, 0);
      }
    };
    return frame;
  };

  const videoContainer = {
    querySelector(selector) { return selector === '#mainVideoFrame' ? currentIframe : null; },
    appendChild() {}
  };
  currentIframe = makeIframe();
  const document = {
    documentElement: { dataset: { theme: 'light' } },
    querySelector(selector) { return selector === '.video-container' ? videoContainer : null; },
    createElement(tag) {
      if (tag === 'iframe') return makeIframe();
      return { dataset: {}, setAttribute() {}, className: '', id: '', textContent: '' };
    }
  };
  const window = {
    location: { href: 'https://class.remotevm.ir/' },
    addEventListener(type, callback) {
      const entries = windowListeners.get(type) || [];
      entries.push(callback);
      windowListeners.set(type, entries);
    },
    removeEventListener(type, callback) {
      windowListeners.set(type, (windowListeners.get(type) || []).filter(item => item !== callback));
    },
    dispatchEvent(event) {
      for (const callback of [...(windowListeners.get(event.type) || [])]) callback(event);
    },
    setTimeout(callback, delay) {
      const id = ++timerId;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };
  class CustomEvent {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  }
  class MutationObserver {
    constructor(callback) { this.callback = callback; }
    observe() {}
  }

  vm.runInNewContext(source, {
    window, document, URL, CustomEvent, MutationObserver,
    SERVER_URL: 'https://server.online-exam.ir',
    console
  }, { filename: 'v3-iframe-api.js' });

  return {
    window, messages, timers, bridge: window.RemoteVMIframeBridge,
    oldIframe: currentIframe,
    get currentIframe() { return currentIframe; },
    replaceIframe() {
      currentIframe = makeIframe();
      window.dispatchEvent(new CustomEvent('remotevm:iframe-reset', {
        detail: { iframe: currentIframe }
      }));
      return currentIframe;
    }
  };
}

test('explicit iframe-reset event synchronously binds the replacement frame', async () => {
  const harness = createHarness();
  const oldFrame = harness.oldIframe;
  const newFrame = harness.replaceIframe();

  assert.equal(oldFrame.listenerCount, 0);
  assert.ok(newFrame.listenerCount > 0);

  const navigation = harness.bridge.navigate('https://server.online-exam.ir/?room=room2&p=secret');
  const navigatingFrame = harness.currentIframe;
  assert.notEqual(navigatingFrame, newFrame);
  assert.equal(navigatingFrame.getAttribute('src'), 'https://server.online-exam.ir/?room=room2&p=secret');
  assert.equal(harness.messages.length, 0, 'state requests wait for the new frame load event');

  navigatingFrame.dispatch('load');
  assert.equal(await navigation, navigatingFrame);
  assert.ok(harness.messages.length >= 3, 'state, stream and theme requests are sent after load');
  assert.ok(harness.messages.every(message => message.source === navigatingFrame.contentWindow));
  assert.ok(harness.messages.every(message => message.targetOrigin === 'https://server.online-exam.ir'));
});

test('messages from the old iframe are rejected and messages from the new iframe are accepted', async () => {
  const harness = createHarness();
  const oldFrame = harness.oldIframe;
  const newFrame = harness.replaceIframe();
  const navigation = harness.bridge.navigate('https://server.online-exam.ir/?room=room3&p=secret');
  const navigatingFrame = harness.currentIframe;
  navigatingFrame.dispatch('load');
  await navigation;

  let forwarded = 0;
  harness.window.addEventListener('remotevm:iframe-message', () => forwarded++);
  harness.window.dispatchEvent({
    type: 'message',
    source: oldFrame.contentWindow,
    origin: 'https://server.online-exam.ir',
    data: { action: 'disconnect' }
  });
  assert.equal(forwarded, 0);

  harness.window.dispatchEvent({
    type: 'message',
    source: navigatingFrame.contentWindow,
    origin: 'https://server.online-exam.ir',
    data: { action: 'director-connected' }
  });
  assert.equal(forwarded, 1);
});

test('navigation refuses destinations outside the configured backend origin', async () => {
  const harness = createHarness();
  await assert.rejects(
    harness.bridge.navigate('https://attacker.example/room'),
    /does not match the configured backend origin/
  );
  assert.equal(harness.oldIframe.getAttribute('src'), null);
});


test('a newer navigation cancels the older attempt and only the current load resolves', async () => {
  const harness = createHarness();
  const first = harness.bridge.navigate('https://server.online-exam.ir/?room=first&p=secret');
  const second = harness.bridge.navigate('https://server.online-exam.ir/?room=second&p=secret');

  await assert.rejects(first, /superseded/);
  const current = harness.currentIframe;
  current.dispatch('load');
  assert.equal(await second, current);
});

test('replacing the iframe cancels any pending navigation from the old browsing context', async () => {
  const harness = createHarness();
  const pending = harness.bridge.navigate('https://server.online-exam.ir/?room=old&p=secret');
  const replacement = harness.replaceIframe();

  await assert.rejects(pending, /iframe was replaced/);
  const next = harness.bridge.navigate('https://server.online-exam.ir/?room=new&p=secret');
  const current = harness.currentIframe;
  assert.notEqual(current, replacement);
  current.dispatch('load');
  assert.equal(await next, current);
});

test('leaving cancels a pending navigation before a late load', async () => {
  const harness = createHarness();
  const pending = harness.bridge.navigate('https://server.online-exam.ir/?room=old');
  const old = harness.currentIframe;
  harness.bridge.cancelNavigation();
  await assert.rejects(pending, /cancelled on leave/);
  assert.equal(harness.timers.size, 0);
  old.dispatch('load');
  const next = harness.bridge.navigate('https://server.online-exam.ir/?room=new');
  const fresh = harness.currentIframe;
  fresh.dispatch('load');
  assert.equal(await next, fresh);
});
