import test from 'node:test';
import assert from 'node:assert/strict';
import {
  findNextRemoteFocusableElement,
  findNextRemoteFocusableButton,
  getRemoteFocusableElements,
} from '../src/utils/tvSpatialNavigation.ts';

type ElementOptions = {
  left?: number;
  top?: number;
  width?: number;
  height?: number;
  rendered?: boolean;
  disabled?: boolean;
  ariaDisabled?: boolean;
  negativeTabIndex?: boolean;
  hiddenAncestor?: boolean;
  inertAncestor?: boolean;
  display?: string;
  visibility?: string;
};

function makeElement(options: ElementOptions = {}): HTMLElement {
  const {
    left = 0,
    top = 0,
    width = 40,
    height = 40,
    rendered = true,
    disabled = false,
    ariaDisabled = false,
    negativeTabIndex = false,
    hiddenAncestor = false,
    inertAncestor = false,
    display = 'block',
    visibility = 'visible',
  } = options;

  const element = {
    tabIndex: negativeTabIndex ? -1 : 0,
    matches: (selector: string) => selector.includes(':disabled') && disabled
      || selector.includes('[aria-disabled="true"]') && ariaDisabled,
    closest: (selector: string) => {
      if (selector.includes('[aria-hidden="true"]') && hiddenAncestor) return {};
      if (selector.includes('[inert]') && inertAncestor) return {};
      return null;
    },
    getClientRects: () => rendered ? [{}] : [],
    getBoundingClientRect: () => ({ left, top, width, height }),
    ownerDocument: {
      defaultView: {
        getComputedStyle: () => ({ display, visibility }),
      },
    },
  };

  return element as unknown as HTMLElement;
}

function makeRoot(elements: HTMLElement[]): ParentNode {
  return {
    querySelectorAll: () => elements,
  } as unknown as ParentNode;
}

test('remote focus candidates exclude disabled, hidden and non-rendered controls', () => {
  const visible = makeElement();
  const candidates = [
    visible,
    makeElement({ disabled: true }),
    makeElement({ ariaDisabled: true }),
    makeElement({ negativeTabIndex: true }),
    makeElement({ hiddenAncestor: true }),
    makeElement({ inertAncestor: true }),
    makeElement({ display: 'none' }),
    makeElement({ visibility: 'hidden' }),
    makeElement({ rendered: false }),
    makeElement({ width: 0 }),
    makeElement({ height: 0 }),
  ];

  assert.deepEqual(getRemoteFocusableElements(makeRoot(candidates)), [visible]);
});

test('D-pad navigation chooses the nearest candidate in the requested direction', () => {
  const current = makeElement({ left: 0, top: 0 });
  const nearestRight = makeElement({ left: 100, top: 0 });
  const fartherRight = makeElement({ left: 220, top: 0 });
  const diagonal = makeElement({ left: 70, top: 100 });
  const left = makeElement({ left: -100, top: 0 });
  const root = makeRoot([current, nearestRight, fartherRight, diagonal, left]);

  assert.equal(findNextRemoteFocusableElement(root, current, 'ArrowRight'), nearestRight);
  assert.equal(findNextRemoteFocusableElement(root, current, 'ArrowLeft'), left);
  assert.equal(findNextRemoteFocusableElement(root, current, 'ArrowDown'), diagonal);
});

test('initial TV focus selects the first visible control and safely handles an empty screen', () => {
  const hidden = makeElement({ visibility: 'hidden' });
  const firstVisible = makeElement({ left: 100 });
  const root = makeRoot([hidden, firstVisible]);

  assert.equal(findNextRemoteFocusableElement(root, null, 'ArrowRight'), firstVisible);
  assert.equal(findNextRemoteFocusableElement(root, null, 'ArrowLeft'), firstVisible);
  assert.equal(findNextRemoteFocusableElement(makeRoot([]), null, 'ArrowDown'), null);
});

test('player D-pad sequence skips disabled and hidden buttons and clamps at both ends', () => {
  const first = makeElement();
  const disabled = makeElement({ disabled: true });
  const hidden = makeElement({ visibility: 'hidden' });
  const last = makeElement({ left: 100 });
  const root = makeRoot([first, disabled, hidden, last]);

  assert.equal(findNextRemoteFocusableButton(root, first as HTMLButtonElement, 'ArrowRight'), last);
  assert.equal(findNextRemoteFocusableButton(root, last as HTMLButtonElement, 'ArrowRight'), last);
  assert.equal(findNextRemoteFocusableButton(root, last as HTMLButtonElement, 'ArrowLeft'), first);
  assert.equal(findNextRemoteFocusableButton(root, null, 'ArrowLeft'), last);
  assert.equal(findNextRemoteFocusableButton(makeRoot([]), null, 'ArrowRight'), null);
});
