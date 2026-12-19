import type { BackendHealthSnapshot } from '../services/backendHealth';
import type {
  DeviceProfile,
  PlaybackEngineProfile,
} from './deviceProfile';

export interface BrowserStorageEstimateApi {
  estimate: () => Promise<{ usage?: number; quota?: number }>;
  persisted?: () => Promise<boolean>;
}

export interface StorageDiagnostics {
  supported: boolean;
  usageBytes: number | null;
  quotaBytes: number | null;
  persistent: boolean | null;
}

export interface ServiceWorkerDiagnostics {
  supported: boolean;
  registered: boolean;
  active: boolean;
  waiting: boolean;
  installing: boolean;
}

export interface DeviceDiagnosticsSnapshot {
  capturedAt: string;
  device: DeviceProfile;
  playback: PlaybackEngineProfile;
  backend: BackendHealthSnapshot;
  storage: StorageDiagnostics;
  serviceWorker: ServiceWorkerDiagnostics;
  browserOnline: boolean | null;
}

function validByteCount(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;
}

export function formatDiagnosticBytes(value: number | null | undefined): string {
  const bytes = validByteCount(value);
  if (bytes === null) return 'No informado';
  if (bytes < 1024) return Math.round(bytes) + ' B';

  const units = ['KB', 'MB', 'GB', 'TB'];
  let size = bytes / 1024;
  let unit = 0;
  while (size >= 1024 && unit < units.length - 1) {
    size /= 1024;
    unit += 1;
  }
  return size.toFixed(1) + ' ' + units[unit];
}

export function getStorageUsagePercent(
  usageBytes: number | null | undefined,
  quotaBytes: number | null | undefined,
): number | null {
  const usage = validByteCount(usageBytes);
  const quota = validByteCount(quotaBytes);
  if (usage === null || quota === null || quota <= 0) return null;
  return Math.round(Math.min(100, (usage / quota) * 100));
}

export async function readStorageDiagnostics(
  storage: BrowserStorageEstimateApi | null | undefined,
): Promise<StorageDiagnostics> {
  if (!storage || typeof storage.estimate !== 'function') {
    return {
      supported: false,
      usageBytes: null,
      quotaBytes: null,
      persistent: null,
    };
  }

  let usageBytes: number | null = null;
  let quotaBytes: number | null = null;
  let persistent: boolean | null = null;
  try {
    const estimate = await storage.estimate();
    usageBytes = validByteCount(estimate.usage);
    quotaBytes = validByteCount(estimate.quota);
  } catch {
    // The API can exist while the browser denies an estimate.
  }

  if (typeof storage.persisted === 'function') {
    try {
      persistent = await storage.persisted();
    } catch {
      persistent = null;
    }
  }

  return { supported: true, usageBytes, quotaBytes, persistent };
}

/** Build a shareable report with no PIN, raw user agent, stream URL, or credentials. */
export function buildDeviceDiagnosticsReport(snapshot: DeviceDiagnosticsSnapshot): string {
  const { device, playback, backend, storage, serviceWorker } = snapshot;
  const lines = [
    'MILTVPLUS · Diagnóstico del dispositivo',
    'Generado: ' + snapshot.capturedAt,
    '',
    'DISPOSITIVO',
    'Tipo: ' + device.label + ' (' + device.kind + ')',
    'Plataforma informada: ' + device.platform,
    'CPU lógica: ' + (device.cores === null ? 'No informada' : String(device.cores)),
    'Memoria: ' + (device.memoryGb === null ? 'No informada' : String(device.memoryGb) + ' GB'),
    'Pantalla táctil: ' + (device.touch ? 'Sí' : 'No detectada'),
    'Entrada remota/teclado prevista: ' + (device.supportsRemote ? 'Sí' : 'No detectada'),
    'Perfil de rendimiento: ' + (device.performanceMode === 'lite' ? 'Ligero' : 'Equilibrado'),
    'Almacenamiento local disponible: ' + (device.storageAvailable ? 'Sí' : 'No'),
    'Conexión reportada: ' + device.connection,
    'navigator.onLine: ' + (snapshot.browserOnline === null ? 'No disponible' : snapshot.browserOnline ? 'true' : 'false'),
    'Nota: el indicador del navegador no confirma acceso a Internet ni reproducción IPTV.',
    '',
    'PERFIL DEL REPRODUCTOR',
    'Resolución máxima prevista: ' + playback.maxHeight + 'p',
    'HLS nativo preferido: ' + (playback.preferNativeHls ? 'Sí' : 'No'),
    'Web Worker habilitado: ' + (playback.enableWorker ? 'Sí' : 'No'),
    'Buffer máximo: ' + playback.maxMaxBufferLength + ' segundos',
    'Buffer de retorno: ' + playback.backBufferLength + ' segundos',
    'Tamaño máximo de buffer: ' + formatDiagnosticBytes(playback.maxBufferSize),
    'Timeout manifiesto: ' + playback.manifestTimeoutMs + ' ms',
    'Timeout segmento: ' + playback.fragTimeoutMs + ' ms',
    'Timeout de bloqueo: ' + playback.stallTimeoutMs + ' ms',
    '',
    'API MILTVPLUS',
    'Estado: ' + (backend.available ? 'Disponible' : 'No disponible; modo local'),
    'Versión API: ' + (backend.version || 'No informada'),
    'TMDB: ' + (backend.tmdbConfigured === undefined ? 'No informado' : backend.tmdbConfigured ? 'Configurado' : 'No configurado'),
    'Proveedor VOD Cine: ' + (backend.cinePlaybackConfigured === undefined ? 'No informado' : backend.cinePlaybackConfigured ? 'Configurado' : 'No configurado'),
    'Detalle: ' + backend.detail,
    '',
    'ALMACENAMIENTO DEL NAVEGADOR',
    'API de estimación: ' + (storage.supported ? 'Disponible' : 'No disponible'),
    'Uso del origen: ' + formatDiagnosticBytes(storage.usageBytes),
    'Cuota estimada del origen: ' + formatDiagnosticBytes(storage.quotaBytes),
    'Almacenamiento persistente: ' + (storage.persistent === null ? 'No informado' : storage.persistent ? 'Concedido' : 'No concedido'),
    'Nota: el uso/cuota corresponde al origen del navegador, no exclusivamente a los datos de MILTVPLUS.',
    '',
    'PWA / SERVICE WORKER',
    'Service Worker compatible: ' + (serviceWorker.supported ? 'Sí' : 'No'),
    'Registro encontrado: ' + (serviceWorker.registered ? 'Sí' : 'No'),
    'Worker activo: ' + (serviceWorker.active ? 'Sí' : 'No'),
    'Actualización en espera: ' + (serviceWorker.waiting ? 'Sí' : 'No'),
    'Instalación en curso: ' + (serviceWorker.installing ? 'Sí' : 'No'),
    '',
    'Privacidad: este informe omite el PIN parental, direcciones de streams, tokens, credenciales y el user agent completo.',
  ];
  return lines.join('\n');
}
