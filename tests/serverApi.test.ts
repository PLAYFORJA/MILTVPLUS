import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import {
  assertSafePublicHttpUrl,
  createRateLimiter,
  getRedirectRequestHeaders,
  isPrivateIpAddress,
} from '../src/server/security.ts';
import { isAllowedHealthHost } from '../server.ts';

process.env.MILTVPLUS_NO_AUTO_LISTEN = '1';

const { createApp } = await import('../server.ts');

async function withTestServer(run: (baseUrl: string) => Promise<void>) {
  const app = await createApp({ enableVite: false, disableRateLimit: true });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${address.port}`;
  try {
    await run(baseUrl);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

test('isPrivateIpAddress and assertSafePublicHttpUrl block internal, loopback, metadata, and CGNAT targets', async () => {
  assert.equal(isPrivateIpAddress('127.0.0.1'), true);
  assert.equal(isPrivateIpAddress('10.0.0.5'), true);
  assert.equal(isPrivateIpAddress('172.16.4.2'), true);
  assert.equal(isPrivateIpAddress('192.168.1.10'), true);
  assert.equal(isPrivateIpAddress('169.254.169.254'), true);
  assert.equal(isPrivateIpAddress('100.64.10.1'), true);
  assert.equal(isPrivateIpAddress('::1'), true);
  assert.equal(isPrivateIpAddress('fe80::1'), true);
  assert.equal(isPrivateIpAddress('fe90::1'), true);
  assert.equal(isPrivateIpAddress('febf::1'), true);
  assert.equal(isPrivateIpAddress('fec0::1'), true);
  assert.equal(isPrivateIpAddress('feff::1'), true);
  // Dotted IPv4-mapped IPv6 is normalized; hexadecimal forms fail closed.
  assert.equal(isPrivateIpAddress('::ffff:127.0.0.1'), true);
  assert.equal(isPrivateIpAddress('::ffff:7f00:1'), true);
  assert.equal(isPrivateIpAddress('::ffff:a00:1'), true);
  assert.equal(isPrivateIpAddress('::ffff:0808:0808'), true);
  assert.equal(isPrivateIpAddress('8.8.8.8'), false);

  await assert.rejects(() => assertSafePublicHttpUrl('http://127.0.0.1:8080/list.m3u'), /PRIVATE_IP_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('https://[::ffff:7f00:1]/internal'), /PRIVATE_IP_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('http://169.254.169.254/latest/meta-data/'), /PRIVATE_IP_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('http://localhost/internal.m3u'), /HOST_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('file:///etc/passwd'), /PROTOCOL_NOT_ALLOWED/);
});

test('featured stream health checks only accept configured hosts and provider suffixes', () => {
  assert.equal(isAllowedHealthHost('stream-gtlc.telecentro.net.ar'), true);
  assert.equal(isAllowedHealthHost('cdn.example.akamaized.net'), true);
  assert.equal(isAllowedHealthHost('attacker.net.ar'), false);
  assert.equal(isAllowedHealthHost('example.morteros.coop'), false);
  assert.equal(isAllowedHealthHost('example.com'), false);
});

test('safe HTTP redirects never forward credentials to a different origin', () => {
  const headers = {
    Accept: 'application/json',
    Authorization: 'Bearer private-provider-token',
    'X-Api-Key': 'private-api-key',
  };
  const sameOrigin = getRedirectRequestHeaders(
    headers,
    new URL('https://provider.example/api'),
    new URL('https://provider.example/v2/api'),
  );
  assert.deepEqual(sameOrigin, headers);

  const crossOrigin = getRedirectRequestHeaders(
    headers,
    new URL('https://provider.example/api'),
    new URL('https://cdn.example/manifest.json'),
  );
  assert.deepEqual(crossOrigin, { Accept: 'application/json' });
});

test('Express API routes return accurate status and block SSRF playlist probes', async () => {
  await withTestServer(async (baseUrl) => {
    const pushTestWithoutSession = await fetch(`${baseUrl}/api/notifications/push-test`, {
      method: 'POST',
    });
    assert.equal(pushTestWithoutSession.status, 401);
    const pushTestBody = await pushTestWithoutSession.json() as { error?: string };
    assert.match(pushTestBody.error || '', /Iniciá sesión/);

    const versionRes = await fetch(`${baseUrl}/api/app/version`);
    assert.equal(versionRes.status, 200);
    const versionBody = (await versionRes.json()) as {
      version: string;
      tmdbConfigured: boolean;
      cinePlaybackConfigured: boolean;
    };
    assert.ok(versionBody.version.length > 0);
    assert.equal(typeof versionBody.tmdbConfigured, 'boolean');
    assert.equal(typeof versionBody.cinePlaybackConfigured, 'boolean');

    const ssrfRes = await fetch(
      `${baseUrl}/api/iptv/playlist?url=${encodeURIComponent('http://127.0.0.1:3000/secret')}`
    );
    assert.equal(ssrfRes.status, 403);

    const badPlaylistRes = await fetch(`${baseUrl}/api/iptv/playlist?url=not-a-url`);
    assert.equal(badPlaylistRes.status, 400);

    const disallowedHealthRes = await fetch(
      `${baseUrl}/api/iptv/health?url=${encodeURIComponent('https://example.com/stream.m3u8')}`
    );
    assert.equal(disallowedHealthRes.status, 403);

    const originalProviderUrl = process.env.CINE_PLAYBACK_PROVIDER_URL;
    delete process.env.CINE_PLAYBACK_PROVIDER_URL;
    try {
      const playbackRes = await fetch(`${baseUrl}/api/cine/playback/movie/550`);
      assert.equal(playbackRes.status, 200);
      const playbackBody = (await playbackRes.json()) as {
        available: boolean;
        configured: boolean;
      };
      assert.equal(playbackBody.available, false);
      assert.equal(playbackBody.configured, false);
    } finally {
      if (originalProviderUrl !== undefined) {
        process.env.CINE_PLAYBACK_PROVIDER_URL = originalProviderUrl;
      }
    }
  });
});

test('createRateLimiter enforces maxRequests per window and returns 429', async () => {
  const app = await createApp({ enableVite: false, disableRateLimit: true });
  app.get('/api/_test/limited', createRateLimiter({ windowMs: 60_000, maxRequests: 2, keyPrefix: 'test' }), (_req, res) => {
    res.json({ ok: true });
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve) => server.once('listening', resolve));
  const address = server.address() as AddressInfo;
  try {
    const target = `http://127.0.0.1:${address.port}/api/_test/limited`;
    assert.equal((await fetch(target)).status, 200);
    assert.equal((await fetch(target)).status, 200);
    const limited = await fetch(target);
    assert.equal(limited.status, 429);
    assert.ok(limited.headers.get('retry-after'));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('CORS preflight and API origin header allow Capacitor native WebViews cleanly', async () => {
  await withTestServer(async (baseUrl) => {
    const res = await new Promise<{ status: number; allowOrigin?: string }>((resolve, reject) => {
      const req = http.request(
        `${baseUrl}/api/app/version`,
        {
          method: 'OPTIONS',
          headers: { Origin: 'capacitor://localhost' },
        },
        (response) => {
          resolve({
            status: response.statusCode || 0,
            allowOrigin: response.headers['access-control-allow-origin'],
          });
        }
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(res.status, 204);
    assert.equal(res.allowOrigin, 'capacitor://localhost');
  });
});
