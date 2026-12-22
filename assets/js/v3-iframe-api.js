/* RemoteVM Class V3 — isolated VDO.Ninja IFRAME API bridge.
   Uses the existing iframe URL and backend unchanged. */

(() => {
  'use strict';

  const iframe = document.getElementById('mainVideoFrame');
  const videoContainer = iframe?.closest('.video-container');
  if (!iframe || !videoContainer) return;

  const status = document.createElement('div');
  status.className = 'rv3-connection-status';
  status.id = 'rv3ConnectionStatus';
  status.dataset.state = 'connecting';
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.textContent = 'در انتظار ارتباط کلاس';
  videoContainer.appendChild(status);

  let activeOrigin = null;
  let connectedPeers = Object.create(null);

  const setStatus = (state, message) => {
    status.dataset.state = state;
    status.textContent = message;
  };

  const getOrigin = () => {
    if (!iframe.src) return null;
    try {
      return new URL(iframe.src, window.location.href).origin;
    } catch {
      return null;
    }
  };

  const send = (payload) => {
    const origin = getOrigin();
    if (!origin || !iframe.contentWindow || origin !== activeOrigin) return false;
    iframe.contentWindow.postMessage(payload, origin);
    return true;
  };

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
  };

  iframe.addEventListener('load', requestInitialState);

  window.addEventListener('message', (event) => {
    if (event.source !== iframe.contentWindow) return;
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

    window.dispatchEvent(new CustomEvent('remotevm:vdo-message', {
      detail: data
    }));
  });

  window.RemoteVMVdoBridge = Object.freeze({
    send,
    requestState: () => send({ getDetailedState: true }),
    requestStreams: () => send({ getStreamIDs: true }),
    getConnectedPeerCount: () => Object.keys(connectedPeers).length
  });

  // A newly assigned src is observed through the iframe load event.
  // Leaving the classroom clears the active origin and peer state.
  const resetObserver = new MutationObserver(() => {
    if (!iframe.getAttribute('src')) {
      activeOrigin = null;
      connectedPeers = Object.create(null);
      setStatus('connecting', 'در انتظار ورود به کلاس');
    }
  });
  resetObserver.observe(iframe, { attributes: true, attributeFilter: ['src'] });
})();
