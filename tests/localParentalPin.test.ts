import test, { afterEach, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { webcrypto } from 'node:crypto';
import { hasLocalParentalPin, setLocalParentalPin, verifyLocalParentalPin } from '../src/utils/localParentalPin.ts';

class MemoryStorage {
  private readonly values = new Map<string, string>();
  get length(): number { return this.values.size; }
  key(index: number): string | null { return Array.from(this.values.keys())[index] ?? null; }
  getItem(key: string): string | null { return this.values.get(key) ?? null; }
  setItem(key: string, value: string): void { this.values.set(key, String(value)); }
  removeItem(key: string): void { this.values.delete(key); }
}

const originalWindow = Object.getOwnPropertyDescriptor(globalThis, 'window');
const originalCrypto = Object.getOwnPropertyDescriptor(globalThis, 'crypto');
let storage: MemoryStorage;

beforeEach(() => {
  storage = new MemoryStorage();
  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { localStorage: storage },
  });
  Object.defineProperty(globalThis, 'crypto', {
    configurable: true,
    value: webcrypto,
  });
});

afterEach(() => {
  if (originalWindow) Object.defineProperty(globalThis, 'window', originalWindow);
  else Reflect.deleteProperty(globalThis, 'window');
  if (originalCrypto) Object.defineProperty(globalThis, 'crypto', originalCrypto);
  else Reflect.deleteProperty(globalThis, 'crypto');
});

test('stores a salted PIN hash and verifies it without storing the PIN itself', async () => {
  assert.deepEqual(await setLocalParentalPin('2468'), {});
  const raw = storage.getItem('miltvplus.parental-pin.v1') || '';
  assert.equal(raw.includes('2468'), false);
  const record = JSON.parse(raw);
  assert.equal(record.iterations, 150_000);
  assert.equal(record.failedAttempts, 0);
  assert.equal(record.lockedUntil, 0);
  assert.equal((await verifyLocalParentalPin('2468')).valid, true);
  assert.equal((await verifyLocalParentalPin('1357')).valid, false);
});

test('temporarily blocks verification after five incorrect PIN attempts and unlocks after expiry', async () => {
  assert.deepEqual(await setLocalParentalPin('2468'), {});
  for (let attempt = 1; attempt <= 5; attempt += 1) {
    const result = await verifyLocalParentalPin('0000');
    assert.equal(result.valid, false);
    if (attempt === 5) assert.match(result.error || '', /bloqueado durante 30 segundos/);
  }

  const blocked = await verifyLocalParentalPin('2468');
  assert.equal(blocked.valid, false);
  assert.match(blocked.error || '', /Demasiados intentos/);

  const record = JSON.parse(storage.getItem('miltvplus.parental-pin.v1') || '{}');
  storage.setItem('miltvplus.parental-pin.v1', JSON.stringify({ ...record, lockedUntil: Date.now() - 1 }));
  assert.equal((await verifyLocalParentalPin('2468')).valid, true);
  const resetRecord = JSON.parse(storage.getItem('miltvplus.parental-pin.v1') || '{}');
  assert.equal(resetRecord.failedAttempts, 0);
  assert.equal(resetRecord.lockedUntil, 0);
});

test('counts concurrent incorrect PIN attempts and applies the lockout atomically', async () => {
  assert.deepEqual(await setLocalParentalPin('2468'), {});

  const attempts = await Promise.all(
    Array.from({ length: 8 }, () => verifyLocalParentalPin('0000'))
  );
  assert.equal(attempts.every((result) => !result.valid), true);

  const record = JSON.parse(storage.getItem('miltvplus.parental-pin.v1') || '{}');
  assert.equal(record.failedAttempts, 0);
  assert.ok(record.lockedUntil > Date.now(), 'five concurrent failures must activate the temporary lockout');

  const correctPinWhileLocked = await verifyLocalParentalPin('2468');
  assert.equal(correctPinWhileLocked.valid, false);
  assert.match(correctPinWhileLocked.error || '', /Demasiados intentos/);
});

test('requires the current PIN to change an existing PIN and applies the same attempt protection', async () => {
  assert.deepEqual(await setLocalParentalPin('2468'), {});
  const rejected = await setLocalParentalPin('1357', '0000');
  assert.match(rejected.error || '', /PIN incorrecto/);
  assert.deepEqual(await setLocalParentalPin('1357', '2468'), {});
  assert.equal((await verifyLocalParentalPin('1357')).valid, true);
});

test('fails closed when the stored PIN hash has an unsafe PBKDF2 iteration count', async () => {
  assert.deepEqual(await setLocalParentalPin('2468'), {});
  const record = JSON.parse(storage.getItem('miltvplus.parental-pin.v1') || '{}');
  storage.setItem('miltvplus.parental-pin.v1', JSON.stringify({ ...record, iterations: 2_000_000_000 }));

  const status = await hasLocalParentalPin();
  assert.equal(status.configured, false);
  assert.match(status.error || '', /protección local está dañada/);
  assert.match((await setLocalParentalPin('1357')).error || '', /No se permite reemplazar el PIN/);

  const result = await verifyLocalParentalPin('2468');
  assert.equal(result.valid, false);
  assert.match(result.error || '', /protección local está dañada/);
});

test('fails closed when lockout metadata is missing or tampered', async () => {
  const tamperRecords: Array<(record: Record<string, unknown>) => Record<string, unknown>> = [
    (record) => {
      const copy = { ...record };
      delete copy.failedAttempts;
      return copy;
    },
    (record) => {
      const copy = { ...record };
      delete copy.lockedUntil;
      return copy;
    },
    (record) => ({ ...record, failedAttempts: 99 }),
    (record) => ({ ...record, lockedUntil: -1 }),
    (record) => ({ ...record, lockedUntil: Date.now() + 60_000 }),
  ];

  for (const tamperRecord of tamperRecords) {
    storage.removeItem('miltvplus.parental-pin.v1');
    assert.deepEqual(await setLocalParentalPin('2468'), {});
    const record = JSON.parse(storage.getItem('miltvplus.parental-pin.v1') || '{}') as Record<string, unknown>;
    storage.setItem('miltvplus.parental-pin.v1', JSON.stringify(tamperRecord(record)));

    const status = await hasLocalParentalPin();
    assert.equal(status.configured, false);
    assert.match(status.error || '', /protección local está dañada/);
    assert.match((await setLocalParentalPin('1357')).error || '', /No se permite reemplazar el PIN/);
    const verification = await verifyLocalParentalPin('2468');
    assert.equal(verification.valid, false);
    assert.match(verification.error || '', /protección local está dañada/);
  }
});


test('fails closed when the stored PIN record is malformed JSON', async () => {
  assert.deepEqual(await setLocalParentalPin('2468'), {});
  storage.setItem('miltvplus.parental-pin.v1', '{not-valid-json');

  const status = await hasLocalParentalPin();
  assert.equal(status.configured, false);
  assert.match(status.error || '', /protección local está dañada/);
  assert.match((await setLocalParentalPin('1357')).error || '', /No se permite reemplazar el PIN/);
  const verification = await verifyLocalParentalPin('2468');
  assert.equal(verification.valid, false);
  assert.match(verification.error || '', /protección local está dañada/);
});


