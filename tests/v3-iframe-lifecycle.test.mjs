import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../assets/js/v3-iframe-lifecycle.js', import.meta.url), 'utf8');

function createHarness({ src = 'https://server.online-exam.ir/?room=room1&p=secret', acknowledge = true, throwOnPost = false } = {}) {
  const messages = [];
  const events = [];
  const listeners = new Map();
  const timers = new Map();
  let timerId = 0;
  let createdCount = 0;

  const dispatch = event => {
    events.push(event);
    for (const callback of listeners.get(event.type) || []) callback(event);
  };
  const window = {
    location: { href: 'https://class.remotevm.ir/' },
    addEventListener(type, callback) {
      const callbacks = listeners.get(type) || [];
      callbacks.push(callback);
      listeners.set(type, callbacks);
    },
    removeEventListener(type, callback) {
      listeners.set(type, (listeners.get(type) || []).filter(item => item !== callback));
    },
    dispatchEvent: dispatch,
    setTimeout(callback, delay) {
      const id = ++timerId;
      timers.set(id, { callback, delay });
      return id;
    },
    clearTimeout(id) { timers.delete(id); }
  };

  const container = { current: null };
  const makeIframe = (initialSrc = null) => {
    const attributes = new Map([
      ['id', 'mainVideoFrame'],
      ['class', 'video-iframe'],
      ['title', 'محیط کلاس آنلاین external classroom service'],
      ['allow', 'camera; microphone; display-capture; fullscreen'],
      ['allowfullscreen', ''],
      ...(initialSrc ? [['src', initialSrc]] : [])
    ]);
    const iframe = {
      parentNode: container,
      nextSibling: null,
      isConnected: true,
      attributes: [...attributes].map(([name, value]) => ({ name, value })),
      contentWindow: {
        postMessage(data, targetOrigin) {
          if (throwOnPost) throw new Error('postMessage failed');
          messages.push({ data, targetOrigin });
          if (acknowledge && data?.close === true) {
            dispatch({ type: 'remotevm:iframe-message', detail: { action: 'disconnected' } });
          }
        }
      },
      getAttribute(name) { return attributes.has(name) ? attributes.get(name) : null; },
      hasAttribute(name) { return attributes.has(name); },
      setAttribute(name, value) {
        attributes.set(name, String(value));
        this.attributes = [...attributes].map(([key, val]) => ({ name: key, value: val }));
      },
      removeAttribute(name) { attributes.delete(name); },
      remove() {
        this.isConnected = false;
        this.parentNode = null;
        if (container.current === this) container.current = null;
      },
      set onload(value) { this._onload = value; },
      get onload() { return this._onload; },
      set onerror(value) { this._onerror = value; },
      get onerror() { return this._onerror; }
    };
    return iframe;
  };
  container.current = makeIframe(src);
  container.insertBefore = (next, reference) => {
    assert.equal(reference, null);
    next.parentNode = container;
    next.isConnected = true;
    container.current = next;
  };

  const document = {
    getElementById(id) { return id === 'mainVideoFrame' ? container.current : null; },
    createElement(tag) {
      assert.equal(tag, 'iframe');
      createdCount++;
      return makeIframe();
    }
  };
  class CustomEvent {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  }
  const context = { window, document, URL, SERVER_URL: 'https://server.online-exam.ir', CustomEvent, console };
  vm.runInNewContext(source, context, { filename: 'v3-iframe-lifecycle.js' });

  return {
    messages, events, timers, window, container,
    listenerCount: type => (listeners.get(type) || []).length,
    lifecycle: window.RemoteVMClassIframeLifecycle,
    get createdCount() { return createdCount; },
    runTimers() {
      for (const [id, timer] of [...timers]) {
        timers.delete(id);
        timer.callback();
      }
    }
  };
}

test('normal leave sends close, removes the old iframe and creates a clean iframe element', async () => {
  const harness = createHarness();
  const oldIframe = harness.container.current;
  const freshIframe = await harness.lifecycle.reset();

  assert.equal(harness.messages[0].data.close, true);
  assert.equal(harness.messages[0].targetOrigin, 'https://server.online-exam.ir');
  assert.equal(oldIframe.isConnected, false);
  assert.notEqual(freshIframe, oldIframe);
  assert.equal(freshIframe, harness.container.current);
  assert.equal(freshIframe.getAttribute('src'), null);
  assert.equal(freshIframe.getAttribute('allow'), 'camera; microphone; display-capture; fullscreen');
  assert.equal(freshIframe.getAttribute('title'), 'محیط کلاس آنلاین external classroom service');
  assert.equal(harness.createdCount, 1);
  assert.ok(harness.events.some(event => event.type === 'remotevm:iframe-reset'));
});

test('disconnect acknowledgement ends the hangup wait without waiting for the grace timeout', async () => {
  const harness = createHarness({ acknowledge: true });
  const result = await harness.lifecycle.requestHangup();
  assert.equal(result, true);
  assert.equal(harness.timers.size, 0);
});

test('missing acknowledgement is bounded by the hangup grace timeout', async () => {
  const harness = createHarness({ acknowledge: false });
  const pending = harness.lifecycle.requestHangup();
  await Promise.resolve();
  assert.equal(harness.timers.size, 1);
  assert.equal([...harness.timers.values()][0].delay, 1200);
  harness.runTimers();
  assert.equal(await pending, true);
});

test('unexpected iframe origins never receive the close command but are still replaced', async () => {
  const harness = createHarness({ src: 'https://unexpected.example/room', acknowledge: false });
  const oldIframe = harness.container.current;
  const pending = harness.lifecycle.reset();
  await Promise.resolve();
  harness.runTimers();
  const freshIframe = await pending;
  assert.equal(harness.messages.length, 0);
  assert.equal(oldIframe.isConnected, false);
  assert.notEqual(freshIframe, oldIframe);
  assert.equal(freshIframe.getAttribute('src'), null);
});

test('concurrent reset requests share one teardown operation', async () => {
  const harness = createHarness({ acknowledge: false });
  const first = harness.lifecycle.reset();
  const second = harness.lifecycle.reset();
  assert.equal(first, second);
  await Promise.resolve();
  harness.runTimers();
  await first;
  assert.equal(harness.messages.length, 1);
  assert.equal(harness.createdCount, 1);
  assert.equal(harness.events.filter(event => event.type === 'remotevm:iframe-reset').length, 1);
});

test('hangup failure still replaces the frame and releases listener and timer', async () => {
  const harness = createHarness({ throwOnPost: true });
  const old = harness.container.current;
  const fresh = await harness.lifecycle.reset();
  assert.notEqual(fresh, old);
  assert.equal(old.isConnected, false);
  assert.equal(harness.timers.size, 0);
  assert.equal(harness.listenerCount('remotevm:iframe-message'), 0);
});
