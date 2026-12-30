import test from 'node:test'
import assert from 'node:assert/strict'
import { findDirectionalFocusTarget, shouldPreserveNativeInputArrowKey } from '../src/lib/tvNavigation.ts'

function rect(left: number, top: number, width = 100, height = 50) {
  return { left, top, width, height }
}

test('right selects the nearest aligned target rather than a closer diagonal control', () => {
  const result = findDirectionalFocusTarget(
    rect(0, 0),
    [
      { value: 'far-right', rect: rect(180, 0) },
      { value: 'diagonal', rect: rect(110, 150) },
      { value: 'near-right', rect: rect(110, 0) },
    ],
    'right',
  )
  assert.equal(result, 'near-right')
})

test('down prefers a control in the same column', () => {
  const result = findDirectionalFocusTarget(
    rect(0, 0),
    [
      { value: 'same-column', rect: rect(0, 75) },
      { value: 'diagonal', rect: rect(170, 75) },
    ],
    'down',
  )
  assert.equal(result, 'same-column')
})

test('left and up never select controls behind the current focus', () => {
  assert.equal(
    findDirectionalFocusTarget(rect(100, 100), [{ value: 'right', rect: rect(250, 100) }], 'left'),
    null,
  )
  assert.equal(
    findDirectionalFocusTarget(rect(100, 100), [{ value: 'below', rect: rect(100, 250) }], 'up'),
    null,
  )
})

test('zero-sized candidates are ignored', () => {
  assert.equal(
    findDirectionalFocusTarget(
      rect(0, 0),
      [{ value: 'hidden', rect: rect(120, 0, 0, 0) }],
      'right',
    ),
    null,
  )
})

test('search fields keep horizontal cursor movement but allow vertical remote navigation', () => {
  assert.equal(shouldPreserveNativeInputArrowKey('search', 'left'), true)
  assert.equal(shouldPreserveNativeInputArrowKey('search', 'right'), true)
  assert.equal(shouldPreserveNativeInputArrowKey('search', 'up'), false)
  assert.equal(shouldPreserveNativeInputArrowKey('search', 'down'), false)
})

test('range controls keep arrow keys for native value changes', () => {
  for (const direction of ['left', 'right', 'up', 'down'] as const) {
    assert.equal(shouldPreserveNativeInputArrowKey('range', direction), true)
  }
})
