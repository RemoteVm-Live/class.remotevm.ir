/* Presentation only: do not change iframe lifecycle or navigation. */
(() => {
  'use strict';
  const header = document.getElementById('classroomHeader');
  const info = header?.querySelector('.class-info');
  const controls = header?.querySelector('.top-controls');
  const label = document.getElementById('videoLabel');
  const fullscreen = document.getElementById('fullscreenBtn');
  const status = document.getElementById('rv3ConnectionStatus');
  if (!header || !info || !controls || !label || !fullscreen) return;

  // Keep controls outside the embedded cross-origin classroom viewport.
  const toggle = document.createElement('button');
  toggle.type = 'button';
  toggle.className = 'rv3-details-toggle';
  toggle.setAttribute('aria-label', 'نمایش اطلاعات کلاس');
  toggle.setAttribute('aria-expanded', 'false');
  toggle.setAttribute('aria-controls', 'rv3-classroom-details');
  toggle.innerHTML = '<i class="fas fa-user-circle" aria-hidden="true"></i>';
  const details = document.createElement('div');
  details.id = 'rv3-classroom-details';
  details.className = 'rv3-classroom-details';
  const role = document.getElementById('userRoleDisplay');
  const timer = document.getElementById('classTimer')?.parentElement;
  if (role) details.appendChild(role);
  if (timer) details.appendChild(timer);
  details.appendChild(label);
  info.append(toggle, details);
  controls.insertBefore(fullscreen, controls.firstChild);
  const setOpen = (open) => {
    header.classList.toggle('rv3-details-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    toggle.setAttribute('aria-label', open ? 'بستن اطلاعات کلاس' : 'نمایش اطلاعات کلاس');
  };
  toggle.addEventListener('click', () => setOpen(!header.classList.contains('rv3-details-open')));
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header.classList.contains('rv3-details-open')) {
      setOpen(false);
      toggle.focus();
    }
  });
  document.addEventListener('click', (event) => {
    if (!info.contains(event.target)) setOpen(false);
  });
  if (status) {
    header.appendChild(status);
    let timerId;
    let previous = '';
    const update = () => {
      const key = status.dataset.state + ':' + status.textContent;
      if (key === previous) return;
      previous = key;
      clearTimeout(timerId);
      status.classList.add('rv3-status-visible');
      // A confirmed disconnection remains visible until the state changes.
      if (status.dataset.state !== 'disconnected') {
        timerId = setTimeout(() => status.classList.remove('rv3-status-visible'), 3500);
      }
    };
    new MutationObserver(update).observe(status, {
      attributes: true, attributeFilter: ['data-state'], childList: true, characterData: true, subtree: true
    });
    update();
  }
})();
