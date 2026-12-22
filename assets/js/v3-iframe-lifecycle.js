/* RemoteVM Class V3 — deterministic VDO.Ninja iframe teardown.
   The embedded page is asked to hang up, then its browsing context is replaced.
   The iframe URL builder and backend remain owned by the existing application. */

(() => {
  'use strict';

  const SERVER_ORIGIN = new URL(SERVER_URL).origin;

  async function requestHangup(iframe) {
    if (!iframe || !iframe.contentWindow) return false;

    const currentSrc = iframe.getAttribute('src');
    if (!currentSrc) return false;

    let targetOrigin;
    try {
      targetOrigin = new URL(currentSrc, window.location.href).origin;
    } catch {
      return false;
    }

    // Only send the VDO.Ninja command to the configured class backend.
    if (targetOrigin !== SERVER_ORIGIN) return false;

    let sent = false;
    try {
      iframe.contentWindow.postMessage({ close: true }, SERVER_ORIGIN);
      sent = true;
    } catch (error) {
      console.warn('RemoteVM Class: iframe hangup request failed.', error);
    }

    // postMessage has no close acknowledgement. Allow the embedded app to
    // process the normal hangup before its browsing context is destroyed.
    await new Promise(resolve => window.setTimeout(resolve, 250));
    return sent;
  }

  async function reset() {
    const oldIframe = document.getElementById('mainVideoFrame');
    if (!oldIframe) return null;

    try {
      await requestHangup(oldIframe);

      // Clone the iframe element to preserve its permissions and presentation
      // attributes while guaranteeing a fresh Window/browsing context.
      const freshIframe = oldIframe.cloneNode(false);
      freshIframe.removeAttribute('src');
      oldIframe.onload = null;
      oldIframe.onerror = null;
      oldIframe.replaceWith(freshIframe);

      window.dispatchEvent(new CustomEvent('remotevm:iframe-reset', {
        detail: { iframe: freshIframe }
      }));

      return freshIframe;
    } catch (error) {
      console.error('RemoteVM Class: iframe reset failed.', error);

      // Last-resort navigation still unloads the previous cross-origin page.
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

  window.RemoteVMClassIframeLifecycle = Object.freeze({
    requestHangup: () => requestHangup(document.getElementById('mainVideoFrame')),
    reset
  });
})();
