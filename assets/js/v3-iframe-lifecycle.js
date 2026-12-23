/* RemoteVM Class V3.2 — deterministic VDO.Ninja iframe teardown.
   Sends the documented hangup command, gives the embedded app a bounded
   opportunity to process it, then replaces the browsing context entirely. */

(() => {
  'use strict';

  const SERVER_ORIGIN = new URL(SERVER_URL).origin;
  // Give the backend time to release the previous room session when it does not emit an acknowledgement.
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
    if (!iframe?.contentWindow) return false;

    const currentSrc = iframe.getAttribute('src');
    if (!currentSrc) return false;

    let targetOrigin;
    try {
      targetOrigin = new URL(currentSrc, window.location.href).origin;
    } catch {
      return false;
    }

    // Never send control messages to an unexpected or opaque origin.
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
    const freshIframe = oldIframe.cloneNode(false);
    freshIframe.removeAttribute('src');
    freshIframe.removeAttribute('srcdoc');
    freshIframe.onload = null;
    freshIframe.onerror = null;
    oldIframe.onload = null;
    oldIframe.onerror = null;
    oldIframe.replaceWith(freshIframe);
    return freshIframe;
  }

  async function performReset() {
    const oldIframe = document.getElementById('mainVideoFrame');
    if (!oldIframe) return null;

    await requestHangup(oldIframe);

    try {
      // cloneNode(false) preserves the approved permissions, title, classes,
      // and layout attributes while creating a new Window/browsing context.
      const freshIframe = createFreshIframe(oldIframe);
      window.dispatchEvent(new CustomEvent('remotevm:iframe-reset', {
        detail: { iframe: freshIframe }
      }));
      return freshIframe;
    } catch (error) {
      console.error('RemoteVM Class: iframe replacement failed.', error);

      // Last resort: force the old browsing context to unload. The caller
      // still restores the entry UI and may retry without reloading the page.
      try {
        oldIframe.onload = null;
        oldIframe.onerror = null;
        oldIframe.src = 'about:blank';
      } catch (fallbackError) {
        console.error('RemoteVM Class: iframe fallback reset failed.', fallbackError);
      }
      return document.getElementById('mainVideoFrame');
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
