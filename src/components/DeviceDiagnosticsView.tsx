import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Database,
  Globe,
  MonitorSmartphone,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react';
import { checkBackendHealth, type BackendHealthSnapshot } from '../services/backendHealth';
import { RemoteControlTest } from './RemoteControlTest';
import {
  detectDeviceProfile,
  getPlaybackEngineProfile,
  type DeviceProfile,
  type PlaybackEngineProfile,
} from '../utils/deviceProfile';
import {
  buildDeviceDiagnosticsReport,
  formatDiagnosticBytes,
  getStorageUsagePercent,
  readStorageDiagnostics,
  type ServiceWorkerDiagnostics,
  type StorageDiagnostics,
} from '../utils/deviceDiagnostics';

interface DeviceDiagnosticsViewProps {
  onBack: () => void;
}

interface DiagnosticsSnapshot {
  capturedAt: string;
  device: DeviceProfile;
  playback: PlaybackEngineProfile;
  backend: BackendHealthSnapshot;
  storage: StorageDiagnostics;
  serviceWorker: ServiceWorkerDiagnostics;
  browserOnline: boolean | null;
}

const initialServiceWorkerState: ServiceWorkerDiagnostics = {
  supported: false,
  registered: false,
  active: false,
  waiting: false,
  installing: false,
};

async function readServiceWorkerDiagnostics(): Promise<ServiceWorkerDiagnostics> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) {
    return initialServiceWorkerState;
  }
  try {
    const registration = await navigator.serviceWorker.getRegistration();
    return {
      supported: true,
      registered: Boolean(registration),
      active: Boolean(registration?.active),
      waiting: Boolean(registration?.waiting),
      installing: Boolean(registration?.installing),
    };
  } catch {
    return {
      supported: true,
      registered: false,
      active: false,
      waiting: false,
      installing: false,
    };
  }
}

const DiagnosticRow: React.FC<{
  label: string;
  value: React.ReactNode;
}> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] py-2 last:border-b-0">
    <span className="text-xs text-[var(--text-secondary)]">{label}</span>
    <strong className="max-w-[62%] text-right text-xs text-[var(--text-primary)]">{value}</strong>
  </div>
);

export const DeviceDiagnosticsView: React.FC<DeviceDiagnosticsViewProps> = ({ onBack }) => {
  const [snapshot, setSnapshot] = useState<DiagnosticsSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const mountedRef = useRef(true);

  const refreshDiagnostics = useCallback(async () => {
    setLoading(true);
    setMessage(null);
    try {
      const device = detectDeviceProfile();
      const playback = getPlaybackEngineProfile(device);
      const storageApi = typeof navigator !== 'undefined' && navigator.storage
        ? navigator.storage
        : null;
      const [backend, storage, serviceWorker] = await Promise.all([
        checkBackendHealth({ timeoutMs: 6_000 }),
        readStorageDiagnostics(storageApi),
        readServiceWorkerDiagnostics(),
      ]);
      if (!mountedRef.current) return;
      setSnapshot({
        capturedAt: new Date().toISOString(),
        device,
        playback,
        backend,
        storage,
        serviceWorker,
        browserOnline: typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean'
          ? navigator.onLine
          : null,
      });
    } catch {
      if (mountedRef.current) setMessage('No se pudieron completar todas las comprobaciones. Revisá el estado del dispositivo e intentá nuevamente.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    void refreshDiagnostics();
    return () => { mountedRef.current = false; };
  }, [refreshDiagnostics]);

  const handleCopyReport = async () => {
    if (!snapshot) return;
    if (typeof navigator === 'undefined' || !navigator.clipboard?.writeText) {
      setMessage('Este navegador no permite copiar el informe automáticamente.');
      return;
    }
    try {
      const report = buildDeviceDiagnosticsReport(snapshot);
      await navigator.clipboard.writeText(report);
      setMessage('Informe de diagnóstico copiado. No incluye PIN, URL de señales ni credenciales.');
    } catch {
      setMessage('No se pudo copiar el informe. Comprobá los permisos del navegador.');
    }
  };

  const storagePercent = snapshot
    ? getStorageUsagePercent(snapshot.storage.usageBytes, snapshot.storage.quotaBytes)
    : null;

  return (
    <div className="settings-premium-shell pb-20 md:pb-6">
      <div className="miltv-panel space-y-6 rounded-3xl p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              aria-label="Volver a Configuración"
              className="tv-focus flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-white"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--premium-gold-soft)] text-[var(--accent-cyan)]">
              <Activity className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold text-[var(--text-primary)] sm:text-2xl">Diagnóstico del dispositivo</h1>
              <p className="text-xs text-[var(--text-secondary)]">Comprobaciones reales de este equipo y de sus servicios disponibles</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refreshDiagnostics()}
              disabled={loading}
              className="tv-focus inline-flex min-h-10 items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              {loading ? 'Comprobando…' : 'Volver a comprobar'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyReport()}
              disabled={!snapshot}
              className="tv-focus inline-flex min-h-10 items-center gap-2 rounded-xl bg-[var(--accent)] px-3 py-2 text-xs font-bold text-black disabled:opacity-50"
            >
              <Copy className="h-4 w-4" />
              Copiar informe
            </button>
          </div>
        </div>

        <p className="rounded-xl border border-[var(--border-neon)]/40 bg-[var(--bg-card)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
          El diagnóstico consulta los datos que el sistema y el navegador permiten conocer. La prueba del mando muestra las teclas que recibe esta pantalla, pero el navegador no puede identificar si llegan desde un control remoto o desde un teclado.
        </p>

        <RemoteControlTest />

        {loading && !snapshot && (
          <div role="status" className="flex items-center gap-3 rounded-2xl border border-[var(--border-subtle)] p-5 text-sm text-[var(--text-secondary)]">
            <RefreshCw className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" />
            Analizando capacidades del dispositivo, reproductor, API, almacenamiento y PWA…
          </div>
        )}

        {snapshot && (
          <>
            <div className="grid gap-4 lg:grid-cols-2">
              <section className="miltv-card space-y-3 rounded-2xl border border-[var(--border-neon)]/45 p-4">
                <div className="flex items-center gap-2">
                  <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">Equipo detectado</h2>
                  <span className="ml-auto rounded-full bg-[var(--premium-gold-soft)] px-2 py-1 text-[10px] font-bold text-[var(--accent-cyan)]">{snapshot.device.performanceMode === 'lite' ? 'MODO LIGERO' : 'MODO EQUILIBRADO'}</span>
                </div>
                <DiagnosticRow label="Tipo" value={snapshot.device.label} />
                <DiagnosticRow label="Plataforma informada" value={snapshot.device.platform} />
                <DiagnosticRow label="Procesadores lógicos" value={snapshot.device.cores ?? 'No informado'} />
                <DiagnosticRow label="Memoria informada" value={snapshot.device.memoryGb === null ? 'No informada' : snapshot.device.memoryGb + ' GB'} />
                <DiagnosticRow label="Pantalla táctil" value={snapshot.device.touch ? 'Detectada' : 'No detectada'} />
                <DiagnosticRow label="Perfil de entrada remota/teclado" value={snapshot.device.supportsRemote ? 'Compatible por perfil' : 'No detectado'} />
                <DiagnosticRow label="Escritura en almacenamiento local" value={snapshot.device.storageAvailable ? 'Disponible' : 'Bloqueada o no disponible'} />
              </section>

              <section className="miltv-card space-y-3 rounded-2xl border border-[var(--border-neon)]/45 p-4">
                <div className="flex items-center gap-2">
                  <PlayCircle className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">Perfil del reproductor</h2>
                </div>
                <DiagnosticRow label="Resolución máxima prevista" value={snapshot.playback.maxHeight + 'p'} />
                <DiagnosticRow label="HLS nativo preferido" value={snapshot.playback.preferNativeHls ? 'Sí' : 'No'} />
                <DiagnosticRow label="Web Worker" value={snapshot.playback.enableWorker ? 'Habilitado' : 'Deshabilitado'} />
                <DiagnosticRow label="Buffer máximo" value={snapshot.playback.maxMaxBufferLength + ' segundos'} />
                <DiagnosticRow label="Buffer de retorno" value={snapshot.playback.backBufferLength + ' segundos'} />
                <DiagnosticRow label="Memoria de buffer" value={formatDiagnosticBytes(snapshot.playback.maxBufferSize)} />
                <DiagnosticRow label="Timeout manifiesto / segmento" value={snapshot.playback.manifestTimeoutMs + ' / ' + snapshot.playback.fragTimeoutMs + ' ms'} />
              </section>

              <section className="miltv-card space-y-3 rounded-2xl border border-[var(--border-neon)]/45 p-4">
                <div className="flex items-center gap-2">
                  <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">Conectividad y API</h2>
                  {snapshot.backend.available
                    ? <CheckCircle2 className="ml-auto h-4 w-4 text-emerald-400" />
                    : <AlertTriangle className="ml-auto h-4 w-4 text-amber-400" />}
                </div>
                <DiagnosticRow label="Red reportada por el navegador" value={snapshot.browserOnline === null ? 'No informada' : snapshot.browserOnline ? 'Conectado' : 'Sin conexión'} />
                <p className="text-[10px] leading-relaxed text-[var(--text-secondary)]">Este indicador no confirma acceso a Internet, CORS, ni que un canal esté emitiendo.</p>
                <DiagnosticRow label="API MILTVPLUS" value={snapshot.backend.available ? 'Disponible' : 'No disponible · modo local'} />
                <DiagnosticRow label="Versión de API" value={snapshot.backend.version || 'No informada'} />
                <DiagnosticRow label="Metadatos TMDB" value={snapshot.backend.tmdbConfigured === undefined ? 'No informado' : snapshot.backend.tmdbConfigured ? 'Configurado' : 'No configurado'} />
                <DiagnosticRow label="Proveedor VOD de Cine" value={snapshot.backend.cinePlaybackConfigured === undefined ? 'No informado' : snapshot.backend.cinePlaybackConfigured ? 'Configurado' : 'No configurado'} />
                <p role="status" className="text-[11px] leading-relaxed text-[var(--text-secondary)]">{snapshot.backend.detail}</p>
              </section>

              <section className="miltv-card space-y-3 rounded-2xl border border-[var(--border-neon)]/45 p-4">
                <div className="flex items-center gap-2">
                  <Database className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">Almacenamiento del navegador</h2>
                  {snapshot.storage.supported
                    ? <CheckCircle2 className="ml-auto h-4 w-4 text-emerald-400" />
                    : <AlertTriangle className="ml-auto h-4 w-4 text-amber-400" />}
                </div>
                <DiagnosticRow label="API de estimación" value={snapshot.storage.supported ? 'Disponible' : 'No disponible'} />
                <DiagnosticRow label="Uso del origen" value={formatDiagnosticBytes(snapshot.storage.usageBytes)} />
                <DiagnosticRow label="Cuota estimada del origen" value={formatDiagnosticBytes(snapshot.storage.quotaBytes)} />
                <DiagnosticRow label="Almacenamiento persistente" value={snapshot.storage.persistent === null ? 'No informado' : snapshot.storage.persistent ? 'Concedido' : 'No concedido'} />
                {storagePercent !== null && (
                  <div className="space-y-1">
                    <div className="h-2 overflow-hidden rounded-full bg-white/10">
                      <div className="h-full rounded-full bg-[var(--accent-cyan)]" style={{ width: storagePercent + '%' }} />
                    </div>
                    <p className="text-right text-[10px] text-[var(--text-secondary)]">{storagePercent}% de la cuota estimada</p>
                  </div>
                )}
                <p className="text-[10px] leading-relaxed text-[var(--text-secondary)]">La cuota es del origen del navegador y puede incluir cachés, PWA y otros datos; no representa exclusivamente los datos de MILTVPLUS.</p>
              </section>

              <section className="miltv-card space-y-3 rounded-2xl border border-[var(--border-neon)]/45 p-4 lg:col-span-2">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <h2 className="text-sm font-bold text-[var(--text-primary)]">PWA y Service Worker</h2>
                </div>
                <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                  <DiagnosticRow label="Compatibilidad" value={snapshot.serviceWorker.supported ? 'Disponible' : 'No compatible'} />
                  <DiagnosticRow label="Registro" value={snapshot.serviceWorker.registered ? 'Encontrado' : 'No encontrado'} />
                  <DiagnosticRow label="Worker activo" value={snapshot.serviceWorker.active ? 'Sí' : 'No'} />
                  <DiagnosticRow label="Actualización en espera" value={snapshot.serviceWorker.waiting ? 'Sí' : 'No'} />
                  <DiagnosticRow label="Instalación en curso" value={snapshot.serviceWorker.installing ? 'Sí' : 'No'} />
                </div>
              </section>
            </div>

            <p className="text-[10px] text-[var(--text-secondary)]">Última comprobación: {new Date(snapshot.capturedAt).toLocaleString('es-AR')}</p>
          </>
        )}

        {message && <p role="status" className="rounded-xl border border-[var(--border-neon)]/45 p-3 text-xs text-[var(--text-secondary)]">{message}</p>}
      </div>
    </div>
  );
};
