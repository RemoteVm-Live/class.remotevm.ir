/* RemoteVM Class V3 — keyboard support for role cards. */
(() => {
  'use strict';

  document.querySelectorAll('.role-btn[role="button"]').forEach((button) => {
    button.addEventListener('keydown', (event) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      button.click();
    });
  });
})();
