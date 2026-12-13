import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getNewPasswordPolicyError,
  MIN_NEW_PASSWORD_LENGTH,
  NEW_PASSWORD_POLICY_MESSAGE,
} from '../src/utils/passwordPolicy.ts';

test('requires 12 characters for newly created or changed passwords', () => {
  assert.equal(MIN_NEW_PASSWORD_LENGTH, 12);
  assert.equal(getNewPasswordPolicyError('12345678901'), NEW_PASSWORD_POLICY_MESSAGE);
  assert.equal(getNewPasswordPolicyError('123456789012'), null);
});

test('accepts long passphrases without forcing arbitrary character classes', () => {
  assert.equal(getNewPasswordPolicyError('mate y peliculas son mi frase segura'), null);
});

test('does not trim or silently alter the password supplied by the user', () => {
  assert.equal(getNewPasswordPolicyError('  passphrase-long  '), null);
});
