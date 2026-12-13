import test from 'node:test';
import assert from 'node:assert/strict';
import { getPushDeliveryFailure } from '../src/utils/pushDeliveryResult.ts';

test('reports no active subscription separately from provider delivery errors', () => {
  assert.deepEqual(getPushDeliveryFailure({ sent: 0, expired: 0, failed: 0 }), {
    status: 409,
    message: 'No hay una suscripción push activa para esta cuenta.',
  });
  assert.equal(getPushDeliveryFailure({ sent: 0, expired: 0, failed: 1 })?.status, 502);
});

test('reports expired subscriptions as a recoverable client state', () => {
  assert.equal(getPushDeliveryFailure({ sent: 0, expired: 1, failed: 0 })?.status, 409);
});

test('accepts successful or partial delivery when at least one provider accepted it', () => {
  assert.equal(getPushDeliveryFailure({ sent: 1, expired: 0, failed: 0 }), null);
  assert.equal(getPushDeliveryFailure({ sent: 1, expired: 0, failed: 2 }), null);
});

test('rejects malformed service responses', () => {
  assert.equal(getPushDeliveryFailure({})?.status, 502);
});
