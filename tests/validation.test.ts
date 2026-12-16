import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeUriComponentSafely, isValidFourDigitPin, sanitizeDigits } from '../src/utils/validation.ts';

test('sanitizes digits for the local parental PIN input', () => {
  assert.equal(sanitizeDigits('9a8b7c6d5', 4), '9876');
  assert.equal(sanitizeDigits('12a3-45b678', 6), '123456');
  assert.equal(sanitizeDigits('abc', 6), '');
});

test('validates only four-digit parental PIN values', () => {
  assert.equal(isValidFourDigitPin('2468'), true);
  assert.equal(isValidFourDigitPin('0000'), true);
  assert.equal(isValidFourDigitPin('123'), false);
  assert.equal(isValidFourDigitPin('12345'), false);
  assert.equal(isValidFourDigitPin('12a4'), false);
});


test('decodes valid URL path names and safely preserves malformed percent escapes', () => {
  assert.equal(decodeUriComponentSafely('Canal%20Noticias'), 'Canal Noticias');
  assert.equal(decodeUriComponentSafely('%E0%A4%A'), '%E0%A4%A');
});
