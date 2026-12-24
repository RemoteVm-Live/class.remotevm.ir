/* RemoteVM Class V3 — isolated classroom IFRAME API bridge.
   Rebinds safely when the classroom iframe is recreated after leaving. */

(() => {
  'use strict';

  const videoContainer = document.querySelector('.video-container');
  if (!videoContainer) return;

  let iframe = null;
  let activeOrigin = null;
  let connectedPeers = Object.create(null);
  let navigationGeneration = 0;
  let cancelActiveNavigation = null;

  const status = document.createElement('div');
  status.className = 'rv3-connection-status';
  status.id = 'rv3ConnectionStatus';
  status.dataset.state = 'connecting';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'در انتظار ارتباط کلاس';
  videoContainer.appendChild(status);

  const setStatus = (state, message) => {
    status.dataset.state = state;
    status.textContent = message;
  };

  const getOrigin = () => {
    if (!iframe || !iframe.hasAttribute('src')) return null;
    try {
      return new URL(iframe.getAttribute('src'), window.location.href).origin;
    } catch {
      return null;
    }
  };

  const send = (payload) => {
    const origin = getOrigin();
    if (!iframe?.contentWindow || !origin || origin !== activeOrigin) return false;
    iframe.contentWindow.postMessage(payload, origin);
    return true;
  };

  const getSelectedTheme = () =>
    document.documentElement?.dataset?.theme === 'dark' ? 'dark' : 'light';

  // Keep this stylesheet limited to embedded classroom interface chrome. Video/media
  // elements and their rendering are intentionally not modified.
  const buildThemeStylesheet = (theme) => {
    const palette = theme === 'dark'
      ? {
          canvas: '#101918',
          surface: '#182421',
          surfaceRaised: '#22332e',
          text: '#edf4ef',
          muted: '#b0c0b7',
          border: '#40574e',
          accent: '#87d8bd',
          input: '#111c19'
        }
      : {
          canvas: '#f2f4f0',
          surface: '#ffffff',
          surfaceRaised: '#e9eeea',
          text: '#172c30',
          muted: '#5d7070',
          border: '#b9c9c1',
          accent: '#087f78',
          input: '#ffffff'
        };

    return `/* RemoteVM Class synchronized interface theme: ${theme} */
:root {
  color-scheme: ${theme};
  --rv3-embed-canvas: ${palette.canvas};
  --rv3-embed-surface: ${palette.surface};
  --rv3-embed-raised: ${palette.surfaceRaised};
  --rv3-embed-text: ${palette.text};
  --rv3-embed-muted: ${palette.muted};
  --rv3-embed-border: ${palette.border};
  --rv3-embed-accent: ${palette.accent};
}
html, body {
  color: var(--rv3-embed-text) !important;
  background-color: var(--rv3-embed-canvas) !important;
}
button, input, select, textarea {
  color: var(--rv3-embed-text);
  border-color: var(--rv3-embed-border);
}
input, select, textarea {
  background-color: ${palette.input};
}
a { color: var(--rv3-embed-accent); }
[role="dialog"], [role="menu"], .modal, .dialog, .menu, .settings,
#menu, #settings, #options {
  color: var(--rv3-embed-text);
  background-color: var(--rv3-embed-surface);
  border-color: var(--rv3-embed-border);
}
`;
  };

  let selectedTheme = getSelectedTheme();

  const syncIframeTheme = () => {
    selectedTheme = getSelectedTheme();
    return send({ style: buildThemeStylesheet(selectedTheme) });
  };

  window.addEventListener('remotevm:theme-change', (event) => {
    const requestedTheme = event?.detail?.theme;
    if (requestedTheme === 'dark' || requestedTheme === 'light') {
      selectedTheme = requestedTheme;
    } else {
      selectedTheme = getSelectedTheme();
    }
    // The IFRAME API style command updates the embedded UI without navigation.
    // If the frame is not ready yet, requestInitialState applies the latest theme.
    send({ style: buildThemeStylesheet(selectedTheme) });
  });

  const requestInitialState = () => {
    activeOrigin = getOrigin();
    connectedPeers = Object.create(null);
    if (!activeOrigin) {
      setStatus('connecting', 'در انتظار ورود به کلاس');
      return;
    }
    setStatus('connecting', 'در حال برقراری ارتباط');
    send({ getDetailedState: true, cib: 'remotevm-v3-state' });
    send({ getStreamIDs: true, cib: 'remotevm-v3-streams' });
    syncIframeTheme();
  };

  const bindIframe = (nextIframe) => {
    if (!nextIframe || nextIframe === iframe) return iframe;

    if (iframe) iframe.removeEventListener('load', requestInitialState);
    if (cancelActiveNavigation) {
      cancelActiveNavigation(new Error('The classroom iframe was replaced during navigation.'));
      cancelActiveNavigation = null;
    }
    navigationGeneration += 1;
    iframe = nextIframe;
    activeOrigin = null;
    connectedPeers = Object.create(null);

    iframe.addEventListener('load', requestInitialState);
    setStatus('connecting', 'در انتظار ورود به کلاس');
    return iframe;
  };

  const bindCurrentIframe = () => {
    const nextIframe = videoContainer.querySelector('#mainVideoFrame');
    if (nextIframe !== iframe) bindIframe(nextIframe);
  };

  // Bind synchronously when the lifecycle module replaces the browsing context.
  window.addEventListener('remotevm:iframe-reset', (event) => {
    const nextIframe = event?.detail?.iframe || videoContainer.querySelector('#mainVideoFrame');
    bindIframe(nextIframe);
  });

  bindCurrentIframe();

  // Defensive fallback for iframe replacements outside the managed leave flow.
  const iframeObserver = new MutationObserver(bindCurrentIframe);
  iframeObserver.observe(videoContainer, { childList: true, subtree: true });

  // Invalidate pending loads immediately on leave, before waiting for hangup.
  const cancelNavigation = () => {
    navigationGeneration += 1;
    if (cancelActiveNavigation) {
      cancelActiveNavigation(new Error('Classroom navigation was cancelled on leave.'));
      cancelActiveNavigation = null;
    }
  };

  const navigate = (url, timeoutMs = 20000) => {
    bindCurrentIframe();
    if (!iframe || typeof url !== 'string' || !url.trim()) {
      return Promise.reject(new Error('The classroom iframe or destination URL is unavailable.'));
    }

    let destination;
    let expectedOrigin;
    try {
      destination = new URL(url, window.location.href);
      expectedOrigin = new URL(SERVER_URL).origin;
    } catch {
      return Promise.reject(new Error('The classroom destination URL is invalid.'));
    }
    if (destination.origin !== expectedOrigin) {
      return Promise.reject(new Error('The classroom destination does not match the configured backend origin.'));
    }

    if (cancelActiveNavigation) {
      cancelActiveNavigation(new Error('A newer classroom navigation superseded this attempt.'));
      cancelActiveNavigation = null;
    }

    // Each attempt owns a fresh browsing context. Set src before insertion so
    // the blank frame created on leave cannot complete this navigation.
    const previousFrame = iframe;
    if (!previousFrame.parentNode) {
      return Promise.reject(new Error('The classroom iframe is detached.'));
    }
    const targetFrame = document.createElement('iframe');
    for (const attribute of Array.from(previousFrame.attributes)) {
      if (attribute.name !== 'src' && attribute.name !== 'srcdoc') {
        targetFrame.setAttribute(attribute.name, attribute.value);
      }
    }
    bindIframe(targetFrame);
    const generation = ++navigationGeneration;
    return new Promise((resolve, reject) => {
      let settled = false;
      const cleanup = () => {
        targetFrame.removeEventListener('load', onLoad);
        targetFrame.removeEventListener('error', onError);
        window.clearTimeout(timeoutId);
        if (cancelActiveNavigation === cancel) cancelActiveNavigation = null;
      };
      const finish = (error) => {
        if (settled) return;
        settled = true;
        cleanup();
        if (error) reject(error);
        else resolve(targetFrame);
      };
      const cancel = (error) => finish(error || new Error('Classroom navigation was cancelled.'));
      const onLoad = () => {
        if (generation !== navigationGeneration || targetFrame !== iframe) {
          finish(new Error('A stale classroom navigation completed.'));
          return;
        }
        finish();
      };
      const onError = () => finish(new Error('The classroom iframe failed to load.'));
      const timeoutId = window.setTimeout(
        () => finish(new Error('Timed out waiting for the classroom iframe to load.')),
        timeoutMs
      );
      cancelActiveNavigation = cancel;
      targetFrame.addEventListener('load', onLoad, { once: true });
      targetFrame.addEventListener('error', onError, { once: true });
      try {
        targetFrame.src = destination.href;
        activeOrigin = expectedOrigin;
        previousFrame.replaceWith(targetFrame);
      } catch (error) {
        if (previousFrame.isConnected) bindIframe(previousFrame);
        finish(error);
      }
    });
  };

  window.addEventListener('message', (event) => {
    if (!iframe || event.source !== iframe.contentWindow) return;
    if (!activeOrigin || event.origin !== activeOrigin) return;
    if (!event.data || typeof event.data !== 'object') return;

    const data = event.data;

    if (data.action === 'joining-room') {
      setStatus('connecting', 'در حال ورود به کلاس');
    } else if (data.action === 'director-connected') {
      setStatus('connected', 'استاد به کلاس متصل است');
    } else if (data.action === 'guest-connected') {
      if (data.UUID || data.streamID) {
        connectedPeers[data.UUID || data.streamID] = { guest: true };
      }
      setStatus('connected', 'ارتباط کلاس برقرار است');
    } else if (data.action === 'view-connection' || data.action === 'push-connection') {
      const peerId = data.UUID || data.streamID;
      if (peerId) {
        const direction = data.action === 'view-connection' ? 'view' : 'push';
        const peerState = connectedPeers[peerId] || {};
        if (data.value) {
          peerState[direction] = true;
          connectedPeers[peerId] = peerState;
        } else {
          delete peerState[direction];
          if (Object.values(peerState).some(Boolean)) connectedPeers[peerId] = peerState;
          else delete connectedPeers[peerId];
        }
      }
      if (data.value) {
        setStatus('connected', 'ارتباط کلاس برقرار است');
      } else if (!Object.keys(connectedPeers).length) {
        setStatus('connecting', 'در انتظار ارتباط مجدد');
      }
    } else if (data.action === 'disconnect' || data.action === 'disconnected') {
      connectedPeers = Object.create(null);
      setStatus('disconnected', 'ارتباط کلاس قطع شده است');
    }

    window.dispatchEvent(new CustomEvent('remotevm:iframe-message', {
      detail: data
    }));
  });

  window.RemoteVMIframeBridge = Object.freeze({
    send,
    navigate,
    cancelNavigation,
    requestState: () => send({ getDetailedState: true }),
    requestStreams: () => send({ getStreamIDs: true }),
    getConnectedPeerCount: () => Object.keys(connectedPeers).length
  });
})();
