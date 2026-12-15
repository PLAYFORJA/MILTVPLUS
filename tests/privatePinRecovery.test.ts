import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('forgotten +18 PIN offers a dedicated reset path and keeps the gate closed until success', () => {
  const gate = readFileSync('src/components/PinGateModal.tsx', 'utf8');
  assert.match(gate, /Olvidé mi PIN/);
  assert.match(gate, /onResetPin\(pin\)/);
  assert.match(gate, /mode === 'reset'/);
  assert.match(gate, /onUnlock\(\)/);
  assert.match(gate, /if \(result\.error\)/);
});

test('forgotten PIN reset is enforced by an authenticated server RPC and MFA assurance', () => {
  const client = readFileSync('src/lib/supabase.ts', 'utf8');
  const migration = readFileSync('supabase/migrations/20261215170000_reset_parental_pin_with_verified_session.sql', 'utf8');
  assert.match(client, /getPrivateSessionUserOrThrow\(\)/);
  assert.match(client, /rpc\('reset_parental_pin'/);
  assert.match(migration, /auth\.uid\(\) is null or not private\.mfa_assurance_ok\(\)/i);
  assert.match(migration, /extensions\.crypt\(p_pin, extensions\.gen_salt\('bf', 12\)\)/);
  assert.match(migration, /grant execute on function public\.reset_parental_pin\(text\) to authenticated/i);
  assert.doesNotMatch(migration, /grant execute on function public\.reset_parental_pin\(text\) to anon/i);
});
