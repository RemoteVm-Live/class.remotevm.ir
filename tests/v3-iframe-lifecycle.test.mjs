import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../assets/js/v3-iframe-lifecycle.js', import.meta.url), 'utf8');

function createHarness({ src = 'https://server.online-exam.ir/?room=room1&p=secret', acknowledge = true } = {}) {
  const messages = [];
  const events = [];
  const listeners = new Map();
  const timers = new Map();
  let timerId = 0;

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
  const makeIframe = (initialSrc = src) => {
    const attributes = new Map([
      ['id', 'mainVideoFrame'],
      ['class', 'video-iframe'],
      ['title', 'محیط کلاس آنلاین VDO.Ninja'],
      ['allow', 'camera; microphone; display-capture; fullscreen'],
      ['allowfullscreen', ''],
      ...(initialSrc ? [['src', initialSrc]] : [])
    ]);
    const iframe = {
      contentWindow: {
        postMessage(data, targetOrigin) {
          messages.push({ data, targetOrigin });
          if (acknowledge && data?.close === true) {
            dispatch({ type: 'remotevm:vdo-message', detail: { action: 'disconnected' } });
          }
        }
      },
      getAttribute(name) { return attributes.has(name) ? attributes.get(name) : null; },
      hasAttribute(name) { return attributes.has(name); },
      removeAttribute(name) { attributes.delete(name); },
      cloneNode() { return makeIframe(this.getAttribute('src')); },
      replaceWith(next) { container.current = next; this.replaced = true; },
      set onload(value) { this._onload = value; },
      get onload() { return this._onload; },
      set onerror(value) { this._onerror = value; },
      get onerror() { return this._onerror; }
    };
    return iframe;
  };
  container.current = makeIframe();

  const document = { getElementById(id) { return id === 'mainVideoFrame' ? container.current : null; } };
  class CustomEvent {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  }
  const context = { window, document, URL, SERVER_URL: 'https://server.online-exam.ir', CustomEvent, console };
  vm.runInNewContext(source, context, { filename: 'v3-iframe-lifecycle.js' });

  return {
    messages, events, timers, window, container,
    lifecycle: window.RemoteVMClassIframeLifecycle,
    runTimers() {
      for (const [id, timer] of [...timers]) {
        timers.delete(id);
        timer.callback();
      }
    }
  };
}

test('normal leave sends the documented close command to the exact backend origin and replaces the iframe', async () => {
  const harness = createHarness();
  const oldIframe = harness.container.current;
  const freshIframe = await harness.lifecycle.reset();

  assert.equal(harness.messages[0].data.close, true);
  assert.equal(harness.messages[0].targetOrigin, 'https://server.online-exam.ir');
  assert.equal(oldIframe.replaced, true);
  assert.equal(freshIframe, harness.container.current);
  assert.equal(freshIframe.getAttribute('src'), null);
  assert.equal(freshIframe.getAttribute('allow'), 'camera; microphone; display-capture; fullscreen');
  assert.equal(freshIframe.getAttribute('title'), 'محیط کلاس آنلاین VDO.Ninja');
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

test('unexpected iframe origins never receive the close command but are still replaced on reset', async () => {
  const harness = createHarness({ src: 'https://unexpected.example/room' });
  const oldIframe = harness.container.current;
  const freshIframe = await harness.lifecycle.reset();
  assert.equal(harness.messages.length, 0);
  assert.equal(oldIframe.replaced, true);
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
  assert.equal(harness.events.filter(event => event.type === 'remotevm:iframe-reset').length, 1);
});
