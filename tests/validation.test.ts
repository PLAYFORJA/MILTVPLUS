import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidEmail,
  isValidFourDigitPin,
  isValidSixDigitCode,
  sanitizeDigits,
} from '../src/utils/validation.ts';

test('isValidEmail accepts standard emails and rejects malformed ones', () => {
  assert.equal(isValidEmail('usuario@miltvplus.com'), true);
  assert.equal(isValidEmail('  nombre.apellido+tv@sub.dominio.ar  '), true);
  assert.equal(isValidEmail(''), false);
  assert.equal(isValidEmail('sin-arroba.com'), false);
  assert.equal(isValidEmail('usuario@dominio'), false);
  assert.equal(isValidEmail('con espacio@dominio.com'), false);
});

test('isValidSixDigitCode and sanitizeDigits handle TOTP codes accurately', () => {
  assert.equal(sanitizeDigits('12a3-45b678', 6), '123456');
  assert.equal(sanitizeDigits('abc', 6), '');
  assert.equal(isValidSixDigitCode('000000'), true);
  assert.equal(isValidSixDigitCode('482910'), true);
  assert.equal(isValidSixDigitCode('12345'), false);
  assert.equal(isValidSixDigitCode('1234567'), false);
  assert.equal(isValidSixDigitCode('12a456'), false);
});

test('isValidFourDigitPin validates 4-digit parental PINs', () => {
  assert.equal(sanitizeDigits('9a8b7c6d5', 4), '9876');
  assert.equal(isValidFourDigitPin('2468'), true);
  assert.equal(isValidFourDigitPin('0000'), true);
  assert.equal(isValidFourDigitPin('123'), false);
  assert.equal(isValidFourDigitPin('12345'), false);
  assert.equal(isValidFourDigitPin('12a4'), false);
});
