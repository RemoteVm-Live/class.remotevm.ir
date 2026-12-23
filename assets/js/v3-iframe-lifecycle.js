/* RemoteVM Class V3.3 — deterministic VDO.Ninja iframe teardown.
   Mirrors the proven call.remotevm pattern: request hangup, invalidate the old
   browsing context, then create a fresh iframe element for the next attempt. */

(() => {
  'use strict';

  const SERVER_ORIGIN = new URL(SERVER_URL).origin;
  const HANGUP_GRACE_MS = 1200;
  let resetPromise = null;

  function waitForDisconnectOrGracePeriod() {
    return new Promise(resolve => {
      let settled = false;
      const finish = () => {
        if (settled) return;
        settled = true;
        window.removeEventListener('remotevm:vdo-message', onVdoMessage);
        window.clearTimeout(timeoutId);
        resolve();
      };
      const onVdoMessage = event => {
        const action = event?.detail?.action;
        if (action === 'disconnect' || action === 'disconnected') finish();
      };
      const timeoutId = window.setTimeout(finish, HANGUP_GRACE_MS);
      window.addEventListener('remotevm:vdo-message', onVdoMessage);
    });
  }

  async function requestHangup(iframe) {
    if (!iframe?.contentWindow || !iframe.getAttribute('src')) return false;

    let targetOrigin;
    try {
      targetOrigin = new URL(iframe.getAttribute('src'), window.location.href).origin;
    } catch {
      return false;
    }
    if (targetOrigin !== SERVER_ORIGIN) return false;

    try {
      const disconnectWait = waitForDisconnectOrGracePeriod();
      iframe.contentWindow.postMessage({ close: true }, SERVER_ORIGIN);
      await disconnectWait;
      return true;
    } catch (error) {
      console.warn('RemoteVM Class: iframe hangup request failed.', error);
      return false;
    }
  }

  function createFreshIframe(oldIframe) {
    const freshIframe = document.createElement('iframe');

    // Copy only declarative attributes. Never copy src/srcdoc or JS handlers:
    // the new element must own a genuinely new browsing context.
    for (const attribute of Array.from(oldIframe.attributes)) {
      if (attribute.name === 'src' || attribute.name === 'srcdoc') continue;
      freshIframe.setAttribute(attribute.name, attribute.value);
    }

    oldIframe.onload = null;
    oldIframe.onerror = null;
    oldIframe.remove();
    const parent = oldIframe.parentNode;
    if (parent) parent.appendChild(freshIframe);
    else throw new Error('The previous classroom iframe has no parent container.');

    return freshIframe;
  }

  async function performReset() {
    const oldIframe = document.getElementById('mainVideoFrame');
    if (!oldIframe) return null;

    // The hangup request is best-effort (VDO.Ninja does not guarantee an ACK).
    // Regardless of ACK/timeout, destroy the old browsing context before reuse.
    await requestHangup(oldIframe);

    const parent = oldIframe.parentNode;
    try {
      const freshIframe = createFreshIframe(oldIframe);
      window.dispatchEvent(new CustomEvent('remotevm:iframe-reset', {
        detail: { iframe: freshIframe }
      }));
      return freshIframe;
    } catch (error) {
      console.error('RemoteVM Class: iframe replacement failed.', error);
      // A replacement failure is surfaced to the caller; do not pretend that
      // the old context was reset or silently permit a new join attempt.
      if (oldIframe.isConnected) {
        try {
          oldIframe.onload = null;
          oldIframe.onerror = null;
          oldIframe.src = 'about:blank';
        } catch (fallbackError) {
          console.error('RemoteVM Class: iframe fallback reset failed.', fallbackError);
        }
      }
      if (!parent) return null;
      throw error;
    }
  }

  function reset() {
    if (resetPromise) return resetPromise;
    resetPromise = performReset().finally(() => {
      resetPromise = null;
    });
    return resetPromise;
  }

  window.RemoteVMClassIframeLifecycle = Object.freeze({
    requestHangup: () => requestHangup(document.getElementById('mainVideoFrame')),
    reset
  });
})();
