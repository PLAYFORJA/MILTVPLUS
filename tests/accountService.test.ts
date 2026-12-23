import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createAccountService,
  getSessionAssuranceLevel,
  type AccountStorage,
} from '../src/services/accountService.ts';

class MemoryStorage implements AccountStorage {
  private values = new Map<string, string>();
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { this.values.set(key, value); }
  removeItem(key: string) { this.values.delete(key); }
}

function jwt(aal: 'aal1' | 'aal2' = 'aal1'): string {
  const payload = Buffer.from(JSON.stringify({ aal, sub: 'user-1', exp: 4_102_444_800 })).toString('base64url');
  return 'header.' + payload + '.signature';
}

function response(body: unknown, status = 200): Response {
  return new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function session(aal: 'aal1' | 'aal2' = 'aal1', refreshToken = 'refresh-1') {
  return {
    access_token: jwt(aal),
    refresh_token: refreshToken,
    expires_in: 3600,
    user: { id: 'user-1', email: 'test@example.com', user_metadata: { display_name: 'Tester' } },
  };
}

const config = {
  url: 'https://auth.example.test',
  publishableKey: 'sb_publishable_test',
};

test('password login checks verified TOTP factors and persists only after AAL2 succeeds', async () => {
  const storage = new MemoryStorage();
  const calls: string[] = [];
  const service = createAccountService(config, storage, async (input, init) => {
    const url = String(input);
    calls.push((init?.method || 'GET') + ' ' + url);
    if (url.includes('/token?grant_type=password')) return response(session('aal1'));
    if (url.endsWith('/factors')) {
      assert.equal(init?.headers && (init.headers as Record<string, string>).Authorization, 'Bearer ' + jwt('aal1'));
      return response({ all: [{ id: 'factor-1', factor_type: 'totp', status: 'verified' }], totp: [{ id: 'factor-1', factor_type: 'totp', status: 'verified' }] });
    }
    if (url.endsWith('/factors/factor-1/challenge')) return response({ id: 'challenge-1' });
    if (url.endsWith('/factors/factor-1/verify')) {
      assert.deepEqual(JSON.parse(String(init?.body)), { challenge_id: 'challenge-1', code: '123456' });
      return response(session('aal2', 'refresh-2'));
    }
    return response({ message: 'Unexpected request' }, 500);
  });

  const login = await service.signIn('TEST@example.com', 'password-123');
  assert.equal(login.session, null);
  assert.deepEqual(login.pendingMfa, { factorId: 'factor-1', challengeId: 'challenge-1' });
  assert.equal(service.getSession(), null);

  const verified = await service.verifySignInMfa('factor-1', 'challenge-1', '123 456');
  assert.equal(getSessionAssuranceLevel(verified), 'aal2');
  assert.equal(service.getSession()?.refresh_token, 'refresh-2');
  assert.ok(calls.some((call) => call.includes('/factors/factor-1/challenge')));
  assert.ok(calls.some((call) => call.includes('/factors/factor-1/verify')));
});

test('session restore rotates an expired refresh token and persists the new session', async () => {
  const storage = new MemoryStorage();
  const service = createAccountService(config, storage, async (input, init) => {
    const url = String(input);
    if (url.includes('/token?grant_type=password')) return response(session());
    if (url.includes('/factors')) return response({ all: [], totp: [] });
    if (url.includes('/token?grant_type=refresh_token')) {
      assert.deepEqual(JSON.parse(String(init?.body)), { refresh_token: 'refresh-1' });
      return response(session('aal1', 'refresh-rotated'));
    }
    return response({ message: 'Unexpected request' }, 500);
  });

  await service.signIn('test@example.com', 'password-123');
  const current = service.getSession();
  assert.ok(current);
  storage.setItem('miltvplus.auth.session.v1', JSON.stringify({ ...current, expires_at: 1 }));

  const restored = await service.restoreSession();
  assert.equal(restored?.refresh_token, 'refresh-rotated');
  assert.equal(service.getSession()?.refresh_token, 'refresh-rotated');
});

test('registration requests email confirmation and password recovery uses a same-origin callback', async () => {
  const calls: Array<{ url: string; body: unknown }> = [];
  const service = createAccountService(config, new MemoryStorage(), async (input, init) => {
    calls.push({ url: String(input), body: init?.body ? JSON.parse(String(init.body)) : null });
    if (String(input).includes('/signup')) {
      return response({ user: { id: 'user-2', email: 'new@example.com' } });
    }
    if (String(input).includes('/recover')) return response({});
    return response({ message: 'Unexpected request' }, 500);
  });

  const registration = await service.signUp('NEW@example.com', 'password-123', 'Nuevo perfil', 'https://app.example.test/');
  assert.equal(registration.session, null);
  assert.equal(registration.confirmationRequired, true);
  assert.deepEqual(calls[0].body, {
    email: 'new@example.com',
    password: 'password-123',
    data: { display_name: 'Nuevo perfil' },
  });

  await service.requestPasswordRecovery('NEW@example.com', 'https://app.example.test/');
  assert.ok(calls[1].url.includes('/recover?redirect_to='));
  assert.equal((calls[1].body as { email: string }).email, 'new@example.com');
});

test('auth recovery callback stores the verified session without exposing tokens in the returned result', async () => {
  const storage = new MemoryStorage();
  const service = createAccountService(config, storage, async (input, init) => {
    const url = String(input);
    assert.ok(url.endsWith('/user'));
    assert.equal((init?.headers as Record<string, string>).Authorization, 'Bearer ' + jwt('aal1'));
    if (init?.method === 'PUT') {
      assert.deepEqual(JSON.parse(String(init.body)), { password: 'new-password-123' });
    }
    return response({ id: 'user-1', email: 'test@example.com', user_metadata: {} });
  });

  const callback = await service.handleAuthCallback(
    'https://app.example.test/#access_token=' + encodeURIComponent(jwt('aal1'))
      + '&refresh_token=refresh-recovery&type=recovery&expires_in=3600',
  );
  assert.equal(callback, 'recovery');
  assert.equal(service.getSession()?.refresh_token, 'refresh-recovery');
  assert.equal(service.getSession()?.user.email, 'test@example.com');
  const updated = await service.updatePassword('new-password-123');
  assert.equal(updated.user.email, 'test@example.com');
});


test('TOTP enrollment uses a server challenge, verifies the code and stores the AAL2 session', async () => {
  const storage = new MemoryStorage();
  const calls: string[] = [];
  const service = createAccountService(config, storage, async (input, init) => {
    const url = String(input);
    calls.push((init?.method || 'GET') + ' ' + url);
    if (url.includes('/token?grant_type=password')) return response(session());
    if (url.endsWith('/factors')) {
      if ((init?.method || 'GET') === 'POST') {
        return response({ id: 'new-factor', totp: { qr_code: '<svg/>', secret: 'SECRET', uri: 'otpauth://totp/MILTVPLUS' } });
      }
      return response({ all: [], totp: [] });
    }
    if (url.endsWith('/factors/new-factor/challenge')) return response({ id: 'enroll-challenge' });
    if (url.endsWith('/factors/new-factor/verify')) return response(session('aal2', 'refresh-enrolled'));
    return response({ message: 'Unexpected request' }, 500);
  });

  await service.signIn('test@example.com', 'password-123');
  const enrollment = await service.enrollTotp();
  assert.equal(enrollment.id, 'new-factor');
  assert.equal(enrollment.totp.secret, 'SECRET');
  const verified = await service.verifyTotpEnrollment(enrollment.id, '654321');
  assert.equal(getSessionAssuranceLevel(verified), 'aal2');
  assert.equal(service.getSession()?.refresh_token, 'refresh-enrolled');
  assert.ok(calls.some((call) => call.includes('/factors/new-factor/challenge')));
  assert.ok(calls.some((call) => call.includes('/factors/new-factor/verify')));
});
