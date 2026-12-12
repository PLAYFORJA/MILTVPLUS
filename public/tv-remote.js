(function () {
  'use strict';

  var tizenKeys = [
    'MediaPlayPause', 'MediaPlay', 'MediaPause', 'MediaStop',
    'MediaRewind', 'MediaFastForward', 'ChannelUp', 'ChannelDown', 'Exit'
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

  function isEditableElement(target) {
    if (!target || !target.closest) return false;
    if (target.closest('textarea, select, [contenteditable="true"], [role="slider"]')) return true;
    var input = target.closest('input');
    if (!input) return false;
    var type = (input.getAttribute('type') || 'text').toLowerCase();
    return type !== 'button' && type !== 'submit' && type !== 'checkbox' && type !== 'radio';
  }

  function exitTizenApp() {
    try {
      if (window.tizen && window.tizen.application && typeof window.tizen.application.getCurrentApplication === 'function') {
        window.tizen.application.getCurrentApplication().exit();
        return true;
      }
    } catch (_) { /* Ignore on non-Tizen runtimes. */ }
    return false;
  }

  function findNextSpatialTarget(direction) {
    var selector = 'button:not([disabled]), a[href], summary, input:not([disabled]), select:not([disabled]), [tabindex="0"], .tv-focus';
    var activeDialog = Array.prototype.slice.call(document.querySelectorAll('[role="dialog"], [aria-modal="true"]')).find(function (dialog) {
      var dialogRect = dialog.getBoundingClientRect();
      return dialog.getAttribute('aria-hidden') !== 'true' &&
        !dialog.closest('[aria-hidden="true"], [inert]') &&
        dialog.getClientRects().length > 0 &&
        dialogRect.width > 0 &&
        dialogRect.height > 0;
    }) || null;
    var focusScope = activeDialog || document;
    var candidates = Array.prototype.slice.call(focusScope.querySelectorAll(selector)).filter(function (el) {
      if (!el || el.matches(':disabled, [aria-disabled="true"]')) return false;
      if (el.getAttribute('tabindex') === '-1' || el.closest('[aria-hidden="true"], [inert]')) return false;
      var rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && el.getClientRects().length > 0;
    });
    if (candidates.length === 0) return null;

    var active = document.activeElement;
    if (active && candidates.indexOf(active) === -1 && typeof active.closest === 'function') {
      var activeCandidate = active.closest(selector);
      if (activeCandidate && candidates.indexOf(activeCandidate) !== -1) active = activeCandidate;
    }
    if (!active || candidates.indexOf(active) === -1) return candidates[0];

    var origin = active.getBoundingClientRect();
    var ox = origin.left + origin.width / 2;
    var oy = origin.top + origin.height / 2;
    var best = null;
    var bestScore = Infinity;

    for (var i = 0; i < candidates.length; i += 1) {
      var el = candidates[i];
      if (el === active) continue;
      var rect = el.getBoundingClientRect();
      var cx = rect.left + rect.width / 2;
      var cy = rect.top + rect.height / 2;
      var dx = cx - ox;
      var dy = cy - oy;

      var inDirection =
        (direction === 'ArrowRight' && dx > 8) ||
        (direction === 'ArrowLeft' && dx < -8) ||
        (direction === 'ArrowDown' && dy > 8) ||
        (direction === 'ArrowUp' && dy < -8);
      if (!inDirection) continue;

      var primary = (direction === 'ArrowLeft' || direction === 'ArrowRight') ? Math.abs(dx) : Math.abs(dy);
      var secondary = (direction === 'ArrowLeft' || direction === 'ArrowRight') ? Math.abs(dy) : Math.abs(dx);
      var score = primary + secondary * 2.2;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }
    return best;
  }

  function findTopVisibleDialog() {
    var dialogs = Array.prototype.slice.call(
      document.querySelectorAll('[role="dialog"], [aria-modal="true"]')
    );
    var visibleDialogs = dialogs.filter(function (dialog) {
      if (!dialog || dialog.getAttribute('aria-hidden') === 'true' ||
          dialog.closest('[aria-hidden="true"], [inert]')) return false;
      if (dialog.getClientRects().length === 0) return false;
      var rect = dialog.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return false;
      var style = window.getComputedStyle ? window.getComputedStyle(dialog) : null;
      return !style || (style.display !== 'none' && style.visibility !== 'hidden');
    });
    // Dialogs rendered later in the DOM are normally the topmost stacked overlay.
    return visibleDialogs.length ? visibleDialogs[visibleDialogs.length - 1] : null;
  }

  function dispatchSyntheticKey(keyName) {
    var dialog = keyName === 'Escape' ? findTopVisibleDialog() : null;
    var target = dialog || document.activeElement || document.body || document;
    target.dispatchEvent(new KeyboardEvent('keydown', {
      key: keyName,
      code: keyName,
      bubbles: true,
      cancelable: true
    }));
  }

  function handleRemoteKey(event) {
    var code = event.keyCode || event.which;

    if (event.key === 'Exit' || code === 10182) {
      if (exitTizenApp()) {
        event.preventDefault();
      }
      return;
    }

    var isBack = event.key === 'Back' || event.key === 'BrowserBack' ||
      code === 10009 || code === 461 || code === 27;
    if (isBack && event.key !== 'Escape') {
      if (isEditableElement(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      dispatchSyntheticKey('Escape');
      return;
    }

    if (
      (code === 179 || code === 415 || code === 19 || code === 10252) &&
      event.key !== 'MediaPlayPause' &&
      event.key !== 'PlayPause' &&
      event.key !== 'MediaPlay' &&
      event.key !== 'MediaPause'
    ) {
      if (isEditableElement(event.target)) return;
      event.preventDefault();
      event.stopPropagation();
      dispatchSyntheticKey('MediaPlayPause');
      return;
    }

    if (code === 427 && event.key !== 'ChannelUp') {
      event.preventDefault();
      event.stopPropagation();
      dispatchSyntheticKey('ChannelUp');
      return;
    }
    if (code === 428 && event.key !== 'ChannelDown') {
      event.preventDefault();
      event.stopPropagation();
      dispatchSyntheticKey('ChannelDown');
      return;
    }

    if (
      (event.key === 'ArrowUp' || event.key === 'ArrowDown' ||
        event.key === 'ArrowLeft' || event.key === 'ArrowRight') &&
      !isEditableElement(event.target)
    ) {
      if (document.fullscreenElement) return;
      // Layout owns spatial navigation inside the main viewport; avoid moving focus twice.
      if (event.target && event.target.closest && event.target.closest('[data-main-viewport]')) return;
      if (event.target && event.target.closest && event.target.closest('[data-sidebar]')) return;
      if (event.target && event.target.closest && event.target.closest('[data-player-container]')) {
        return;
      }
      var next = findNextSpatialTarget(event.key);
      if (next) {
        event.preventDefault();
        next.focus({ preventScroll: false });
        if (typeof next.scrollIntoView === 'function') {
          next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        }
      }
    }
  }

  document.addEventListener('DOMContentLoaded', registerTizenKeys);
  registerTizenKeys();
  window.addEventListener('keydown', handleRemoteKey, true);
})();
