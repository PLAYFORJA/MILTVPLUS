import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { BUILD_VERSION } from '../src/generated/buildInfo.ts';
import { resolveMiltvplusVersion } from '../src/server/appVersion.ts';
import type { AddressInfo } from 'node:net';
import {
  assertSafePublicHttpUrl,
  executePinnedRequest,
  RequestTimeoutError,
  safePublicHttpRequest,
  createRateLimiter,
  getRedirectRequestHeaders,
  isPrivateIpAddress,
} from '../src/server/security.ts';

process.env.MILTVPLUS_NO_AUTO_LISTEN = '1';
process.env.MILTVPLUS_BUILD_DATE = '2026-12-13';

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

test('bounded media probes truncate oversized responses when servers ignore Range', async () => {
  const payload = Buffer.alloc(1024 * 1024, 0x47);
  const server = http.createServer((_req, res) => {
    res.writeHead(200, {
      'content-type': 'video/mp2t',
      'content-length': String(payload.byteLength),
    });
    res.end(payload);
  });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const target = {
    url: new URL(`http://127.0.0.1:${address.port}/segment.ts`),
    resolvedAddress: null,
    family: null,
  };
  try {
    const result = await executePinnedRequest(
      target,
      { Range: 'bytes=0-2047' },
      2_000,
      2 * 1024,
      Date.now() + 2_000,
      true,
    );
    assert.equal(result.status, 200);
    assert.equal(result.body.byteLength, 2 * 1024);
    assert.equal(result.headers['content-length'], String(payload.byteLength));
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

test('safe HTTP requests still reject oversized bodies unless bounded truncation is explicitly enabled', async () => {
  const payload = Buffer.alloc(1024 * 1024, 0x47);
  const server = http.createServer((_req, res) => {
    res.writeHead(200, { 'content-length': String(payload.byteLength) });
    res.end(payload);
  });
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const target = {
    url: new URL(`http://127.0.0.1:${address.port}/large.bin`),
    resolvedAddress: null,
    family: null,
  };
  try {
    await assert.rejects(
      executePinnedRequest(target, {}, 2_000, 2 * 1024, Date.now() + 2_000),
      /RESPONSE_EXCEEDS_2048_BYTES/,
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});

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
  assert.equal(isPrivateIpAddress('2001:db8::1'), true);
  assert.equal(isPrivateIpAddress('2001:0000::1'), true); // Teredo
  assert.equal(isPrivateIpAddress('2001:01ff::1'), true); // Remaining 2001:0000::/23 special-use range
  assert.equal(isPrivateIpAddress('2001:0200::1'), false); // Public global-unicast range
  assert.equal(isPrivateIpAddress('2001:2::1'), true); // Benchmarking
  assert.equal(isPrivateIpAddress('2002:7f00:1::1'), true); // 6to4 embedding loopback IPv4
  assert.equal(isPrivateIpAddress('2001:4860:4860::8888'), false);
  assert.equal(isPrivateIpAddress('192.0.2.1'), true);
  assert.equal(isPrivateIpAddress('198.51.100.1'), true);
  assert.equal(isPrivateIpAddress('203.0.113.1'), true);
  assert.equal(isPrivateIpAddress('8.8.8.8'), false);

  await assert.rejects(() => assertSafePublicHttpUrl('http://127.0.0.1:8080/list.m3u'), /PRIVATE_IP_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('http://169.254.169.254/latest/meta-data/'), /PRIVATE_IP_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('http://localhost/internal.m3u'), /HOST_NOT_ALLOWED/);
  await assert.rejects(() => assertSafePublicHttpUrl('file:///etc/passwd'), /PROTOCOL_NOT_ALLOWED/);
});

test('Express API routes return accurate status and block SSRF playlist probes', async () => {
  await withTestServer(async (baseUrl) => {
    const versionRes = await fetch(`${baseUrl}/api/app/version`);
    assert.equal(versionRes.status, 200);
    const versionBody = (await versionRes.json()) as {
      version: string;
      buildDate: string;
      tmdbConfigured: boolean;
      cinePlaybackConfigured: boolean;
    };
    assert.ok(versionBody.version.length > 0);
    assert.equal(versionBody.version, resolveMiltvplusVersion({
      releaseVersion: process.env.MILTVPLUS_RELEASE_VERSION,
      packageVersion: process.env.npm_package_version,
      buildVersion: BUILD_VERSION,
    }));
    assert.equal(versionBody.buildDate, '2026-12-13');
    assert.equal(typeof versionBody.tmdbConfigured, 'boolean');
    assert.equal(typeof versionBody.cinePlaybackConfigured, 'boolean');

    const ssrfRes = await fetch(
      `${baseUrl}/api/iptv/playlist?url=${encodeURIComponent('http://127.0.0.1:3000/secret')}`
    );
    assert.equal(ssrfRes.status, 403);

    const insecurePlaylistRes = await fetch(
      `${baseUrl}/api/iptv/playlist?url=${encodeURIComponent('http://example.com/public.m3u')}`
    );
    assert.equal(insecurePlaylistRes.status, 403);

    const badPlaylistRes = await fetch(`${baseUrl}/api/iptv/playlist?url=not-a-url`);
    assert.equal(badPlaylistRes.status, 400);

    const badEpgRes = await fetch(`${baseUrl}/api/epg?url=not-a-url`);
    assert.equal(badEpgRes.status, 400);

    const insecureEpgRes = await fetch(
      `${baseUrl}/api/epg?url=${encodeURIComponent('http://example.com/guide.xml')}`
    );
    assert.equal(insecureEpgRes.status, 403);

    const privateEpgRes = await fetch(
      `${baseUrl}/api/epg?url=${encodeURIComponent('https://127.0.0.1/guide.xml')}`
    );
    assert.equal(privateEpgRes.status, 403);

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

test('createRateLimiter uses Vercel trusted client IP instead of one shared proxy IP', async () => {
  const previousVercel = process.env.VERCEL;
  process.env.VERCEL = '1';
  const app = await createApp({ enableVite: false, disableRateLimit: true });
  app.get('/api/_test/vercel-limited', createRateLimiter({
    windowMs: 60_000,
    maxRequests: 1,
    keyPrefix: 'vercel-test',
  }), (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const target = `http://127.0.0.1:${address.port}/api/_test/vercel-limited`;
  const request = (ip: string) => fetch(target, {
    headers: { 'x-vercel-forwarded-for': ip },
  });
  try {
    assert.equal((await request('8.8.8.8')).status, 200);
    assert.equal((await request('1.1.1.1')).status, 200);
    assert.equal((await request('8.8.8.8')).status, 429);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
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

test('featured health host allowlist does not widen to every .net.ar domain', async () => {
  const { isAllowedHealthHost } = await import('../server.ts');
  assert.equal(isAllowedHealthHost('stream-gtlc.telecentro.net.ar'), true);
  assert.equal(isAllowedHealthHost('cdn.example.akamaized.net'), true);
  assert.equal(isAllowedHealthHost('malicious.net.ar'), false);
  assert.equal(isAllowedHealthHost('telecentro.net.ar.evil.example'), false);
});

test('opaque null origins do not receive API CORS permission', async () => {
  await withTestServer(async (baseUrl) => {
    const res = await new Promise<{ status: number; allowOrigin?: string }>((resolve, reject) => {
      const req = http.request(
        `${baseUrl}/api/app/version`,
        { method: 'OPTIONS', headers: { Origin: 'null' } },
        (response) => resolve({
          status: response.statusCode || 0,
          allowOrigin: response.headers['access-control-allow-origin'],
        }),
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(res.status, 204);
    assert.equal(res.allowOrigin, undefined);
  });
});


test('desktop runtime does not trust client-supplied Vercel forwarding headers', async () => {
  const previousVercel = process.env.VERCEL;
  const previousDesktop = process.env.MILTVPLUS_DESKTOP;
  process.env.VERCEL = '1';
  process.env.MILTVPLUS_DESKTOP = '1';
  const app = await createApp({ enableVite: false, disableRateLimit: true });
  app.get('/api/_test/desktop-limited', createRateLimiter({
    windowMs: 60_000,
    maxRequests: 1,
    keyPrefix: 'desktop-test',
  }), (_req, res) => res.json({ ok: true }));
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const target = `http://127.0.0.1:${address.port}/api/_test/desktop-limited`;
  try {
    assert.equal((await fetch(target, { headers: { 'x-vercel-forwarded-for': '8.8.8.8' } })).status, 200);
    assert.equal((await fetch(target, { headers: { 'x-vercel-forwarded-for': '1.1.1.1' } })).status, 429);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    if (previousVercel === undefined) delete process.env.VERCEL;
    else process.env.VERCEL = previousVercel;
    if (previousDesktop === undefined) delete process.env.MILTVPLUS_DESKTOP;
    else process.env.MILTVPLUS_DESKTOP = previousDesktop;
  }
});


test('safe HTTP redirects never forward credentials to a different origin', () => {
  const headers = {
    Accept: 'application/json',
    Authorization: 'Bearer private-provider-token',
    'X-Api-Key': 'private-api-key',
    Cookie: 'session=private',
    'User-Agent': 'MILTVPLUS/2.6',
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
  assert.deepEqual(crossOrigin, {
    Accept: 'application/json',
    'User-Agent': 'MILTVPLUS/2.6',
  });
});


test('DNS resolution is bounded by the overall public HTTP request timeout', async () => {
  const startedAt = Date.now();
  await assert.rejects(
    safePublicHttpRequest('https://slow.example.com/stream.m3u8', {
      requireHttps: true,
      timeoutMs: 25,
      lookupFn: () => new Promise<never>(() => {}),
    }),
    RequestTimeoutError,
  );
  assert.ok(Date.now() - startedAt < 1_000, 'DNS timeout should release the request promptly.');
});

test('socket requests cannot exceed the remaining overall HTTP deadline', async () => {
  const server = http.createServer(() => {});
  server.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const address = server.address() as AddressInfo;
  const target = {
    url: new URL(`http://127.0.0.1:${address.port}/slow-response`),
    resolvedAddress: null,
    family: null,
  };
  const startedAt = Date.now();
  try {
    await assert.rejects(
      executePinnedRequest(target, {}, 1_000, 1024, Date.now() + 25),
      RequestTimeoutError,
    );
    assert.ok(Date.now() - startedAt < 1_000, 'Socket timeout should respect the total request deadline.');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
