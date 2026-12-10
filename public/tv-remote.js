(function () {
  'use strict';

  var tizenKeys = [
    'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
    'ChannelUp', 'ChannelDown', 'Exit'
  ];

  function registerTizenKeys() {
    try {
      var input = window.tizen && window.tizen.tvinputdevice;
      if (!input || typeof input.registerKey !== 'function') return;
      tizenKeys.forEach(function (key) {
        try { input.registerKey(key); } catch (_) { /* Unsupported key on this model. */ }
      });
    } catch (_) { /* Tizen APIs are not available in webOS or browsers. */ }
  }

  function normalizeBackKey(event) {
    var code = event.keyCode || event.which;
    var isBack = event.key === 'Back' || event.key === 'BrowserBack' ||
      code === 10009 || code === 461 || code === 27;
    if (!isBack || event.key === 'Escape') return;
    var target = event.target;
    if (target && target.closest && target.closest('input, textarea, select, [contenteditable="true"]')) return;
    event.preventDefault();
    window.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape',
      code: 'Escape',
      bubbles: true,
      cancelable: true
    }));
  }

  document.addEventListener('DOMContentLoaded', registerTizenKeys);
  registerTizenKeys();
  window.addEventListener('keydown', normalizeBackKey, true);
})();
