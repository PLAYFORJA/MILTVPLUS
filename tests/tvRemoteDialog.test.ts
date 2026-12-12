import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

function runRemoteBackWithDialogs(dialogs) {
  let keydownHandler;
  const dispatched = [];
  const body = { dispatchEvent(event) { dispatched.push({ target: 'body', event }); return true; }, closest() { return null; } };
  const document = {
    activeElement: body,
    body,
    querySelectorAll(selector) {
      assert.equal(selector, '[role="dialog"], [aria-modal="true"]');
      return dialogs;
    },
    addEventListener() {},
  };
  const window = {
    addEventListener(name, handler) { if (name === 'keydown') keydownHandler = handler; },
    getComputedStyle(element) { return element.computedStyle; },
  };
  class MockKeyboardEvent {
    constructor(type, init) { this.type = type; Object.assign(this, init); }
  }
  const context = { document, window, KeyboardEvent: MockKeyboardEvent, Array, Infinity };
  vm.runInNewContext(readFileSync('public/tv-remote.js', 'utf8'), context);
  const source = { closest() { return null; } };
  const event = {
    key: 'Back', keyCode: 0, target: source,
    preventDefault() { this.defaultPrevented = true; },
    stopPropagation() { this.propagationStopped = true; },
  };
  keydownHandler(event);
  return { dispatched, event };
}

function makeDialog({ hidden = false, visibility = 'visible', name }) {
  return {
    name,
    computedStyle: { display: 'block', visibility },
    getAttribute(attribute) { return attribute === 'aria-hidden' && hidden ? 'true' : null; },
    closest() { return null; },
    getClientRects() { return hidden ? [] : [{}]; },
    getBoundingClientRect() { return { width: 100, height: 100 }; },
    dispatchEvent(event) { this.lastEvent = event; return true; },
  };
}

test('remote Back dispatches Escape to the topmost visible dialog, not a hidden earlier dialog', () => {
  const hidden = makeDialog({ hidden: true, name: 'hidden' });
  const visible = makeDialog({ name: 'visible' });
  const { event } = runRemoteBackWithDialogs([hidden, visible]);
  assert.equal(hidden.lastEvent, undefined);
  assert.equal(visible.lastEvent?.key, 'Escape');
  assert.equal(event.defaultPrevented, true);
});

test('remote Back never dispatches Escape to a dialog hidden by CSS visibility', () => {
  const hidden = makeDialog({ visibility: 'hidden', name: 'css-hidden' });
  const { dispatched } = runRemoteBackWithDialogs([hidden]);
  assert.equal(hidden.lastEvent, undefined);
  assert.equal(dispatched.length, 1);
  assert.equal(dispatched[0].target, 'body');
});

test('remote Back dispatches Escape to the last visible dialog when overlays are stacked', () => {
  const first = makeDialog({ name: 'first' });
  const top = makeDialog({ name: 'top' });
  runRemoteBackWithDialogs([first, top]);
  assert.equal(first.lastEvent, undefined);
  assert.equal(top.lastEvent?.key, 'Escape');
});
