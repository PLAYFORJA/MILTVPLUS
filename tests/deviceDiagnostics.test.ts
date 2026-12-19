import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeviceDiagnosticsReport,
  formatDiagnosticBytes,
  getStorageUsagePercent,
  readStorageDiagnostics,
} from '../src/utils/deviceDiagnostics.ts';
import { detectDeviceProfile, getPlaybackEngineProfile } from '../src/utils/deviceProfile.ts';

test('formats storage values without inventing estimates', () => {
  assert.equal(formatDiagnosticBytes(null), 'No informado');
  assert.equal(formatDiagnosticBytes(-1), 'No informado');
  assert.equal(formatDiagnosticBytes(0), '0 B');
  assert.equal(formatDiagnosticBytes(1024), '1.0 KB');
  assert.equal(formatDiagnosticBytes(1024 * 1024), '1.0 MB');
});

test('calculates storage usage percentage safely and clamps quota overflow', () => {
  assert.equal(getStorageUsagePercent(50, 200), 25);
  assert.equal(getStorageUsagePercent(300, 200), 100);
  assert.equal(getStorageUsagePercent(0, 0), null);
  assert.equal(getStorageUsagePercent(null, 200), null);
  assert.equal(getStorageUsagePercent(-1, 200), null);
});

test('reports unsupported storage estimation explicitly', async () => {
  assert.deepEqual(await readStorageDiagnostics(undefined), {
    supported: false,
    usageBytes: null,
    quotaBytes: null,
    persistent: null,
  });
});

test('reads usage, quota and persistence capability from a storage API', async () => {
  const result = await readStorageDiagnostics({
    estimate: async () => ({ usage: 50, quota: 200 }),
    persisted: async () => true,
  });
  assert.deepEqual(result, {
    supported: true,
    usageBytes: 50,
    quotaBytes: 200,
    persistent: true,
  });
});

test('keeps storage diagnostics usable when estimates or persistence are denied', async () => {
  const result = await readStorageDiagnostics({
    estimate: async () => { throw new Error('denied'); },
    persisted: async () => { throw new Error('denied'); },
  });
  assert.deepEqual(result, {
    supported: true,
    usageBytes: null,
    quotaBytes: null,
    persistent: null,
  });
});

test('builds a useful diagnostic report without raw user agent, credentials or stream URLs', () => {
  const device = detectDeviceProfile();
  const playback = getPlaybackEngineProfile(device);
  const report = buildDeviceDiagnosticsReport({
    capturedAt: '2026-12-19T22:30:00.000Z',
    device: { ...device, platform: 'Win32', connection: '4G' },
    playback,
    backend: {
      available: false,
      cinePlaybackConfigured: false,
      detail: 'API no disponible; modo local.',
    },
    storage: {
      supported: true,
      usageBytes: 1024,
      quotaBytes: 4096,
      persistent: false,
    },
    serviceWorker: {
      supported: true,
      registered: true,
      active: true,
      waiting: false,
      installing: false,
    },
    browserOnline: true,
  });

  assert.match(report, /MILTVPLUS · Diagnóstico/);
  assert.match(report, /modo local/i);
  assert.match(report, /4G/);
  assert.match(report, /Cuota estimada del origen: 4.0 KB/);
  assert.match(report, /Worker activo: Sí/);
  assert.match(report, /no confirma acceso a Internet ni reproducción IPTV/);
  assert.doesNotMatch(report, /javascript:|https?:\/\//i);
  assert.doesNotMatch(report, /parentalPin|PIN=|password|token=/i);
  assert.doesNotMatch(report, /Mozilla\/5\.0/);
});

test('describes configured Cine playback separately from TMDB catalog metadata', () => {
  const device = detectDeviceProfile();
  const report = buildDeviceDiagnosticsReport({
    capturedAt: '2026-12-19T22:30:00.000Z',
    device,
    playback: getPlaybackEngineProfile(device),
    backend: {
      available: true,
      version: '2.6.1',
      tmdbConfigured: true,
      cinePlaybackConfigured: false,
      detail: 'API disponible · TMDB configurado · Proveedor Cine no configurado.',
    },
    storage: { supported: false, usageBytes: null, quotaBytes: null, persistent: null },
    serviceWorker: { supported: false, registered: false, active: false, waiting: false, installing: false },
    browserOnline: null,
  });
  assert.match(report, /TMDB: Configurado/);
  assert.match(report, /Proveedor VOD Cine: No configurado/);
});
