import React, { useCallback, useEffect, useRef, useState } from 'react';
import { PWAInstallButton } from './PWAInstallButton';
import { AlertCircle, CheckCircle2, Download, Info, RefreshCw, ShieldCheck, Smartphone, Wifi } from 'lucide-react';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';

const INSTALLED_APP_VERSION = import.meta.env.VITE_APP_VERSION || '2.6.0';

interface DesktopUpdateStatus {
  supported: boolean;
  state: 'idle' | 'checking' | 'available' | 'current' | 'downloading' | 'downloaded' | 'installing' | 'error';
  version: string;
  message: string;
  percent?: number;
  checkedAt?: string;
}

interface DesktopUpdateBridge {
  getStatus: () => Promise<DesktopUpdateStatus>;
  check: () => Promise<DesktopUpdateStatus>;
  download: () => Promise<DesktopUpdateStatus>;
  install: () => Promise<DesktopUpdateStatus>;
  onStatus: (callback: (status: DesktopUpdateStatus) => void) => () => void;
}

declare global {
  interface Window {
    miltvplusDesktopUpdates?: DesktopUpdateBridge;
  }
}

interface ReleaseInfo {
  version: string;
  buildDate: string;
  releaseType: string;
  summary: string;
  releaseNotes: string[];
  termsVersion: string;
  platforms: {
    web: { supported: boolean; method: string };
    android: { apkAvailable: boolean; message: string };
  };
}

function compareVersions(left: string, right: string): number {
  const a = left.split('.').map((part) => Number.parseInt(part, 10) || 0);
  const b = right.split('.').map((part) => Number.parseInt(part, 10) || 0);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] || 0) - (b[index] || 0);
    if (difference !== 0) return difference > 0 ? 1 : -1;
  }
  return 0;
}

export const SettingsUpdatesView: React.FC = () => {
  const isElectron = typeof navigator !== 'undefined' && navigator.userAgent.includes('Electron');
  const [release, setRelease] = useState<ReleaseInfo | null>(null);
  const [checking, setChecking] = useState(false);
  const [installing, setInstalling] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [termsExpanded, setTermsExpanded] = useState(false);
  const [status, setStatus] = useState('Todavía no se realizó una comprobación.');
  const [error, setError] = useState<string | null>(null);
  const [waitingAvailable, setWaitingAvailable] = useState(false);
  const [desktopUpdate, setDesktopUpdate] = useState<DesktopUpdateStatus | null>(null);
  const [desktopBusy, setDesktopBusy] = useState(false);
  const [desktopError, setDesktopError] = useState<string | null>(null);
  const registrationRef = useRef<ServiceWorkerRegistration | null>(null);
  const waitingWorkerRef = useRef<ServiceWorker | null>(null);
  const observedRegistrationRef = useRef<ServiceWorkerRegistration | null>(null);

  const detectWaitingWorker = useCallback((registration: ServiceWorkerRegistration) => {
    if (registration.waiting && navigator.serviceWorker.controller) {
      waitingWorkerRef.current = registration.waiting;
      setWaitingAvailable(true);
      setStatus('Los archivos de la nueva versión están descargados y listos para aplicar.');
    }
  }, []);

  const checkForUpdates = useCallback(async () => {
    setChecking(true);
    setError(null);
    setTermsAccepted(false);
    setStatus('Consultando la versión publicada y comprobando los archivos web…');
    try {
      if (!hasApiBackend()) {
        setStatus(`Versión instalada v${INSTALLED_APP_VERSION}. Esta compilación empaquetada no tiene un servidor remoto de actualizaciones configurado (VITE_API_BASE_URL).`);
        return;
      }
      const response = await fetch(resolveApiUrl('/api/app/version'), { cache: 'no-store' });
      if (!response.ok) throw new Error(`El servidor respondió HTTP ${response.status}.`);
      const data = (await response.json()) as ReleaseInfo;
      setRelease(data);

      if (!('serviceWorker' in navigator)) {
        setStatus('Este navegador no admite actualizaciones PWA instalables. La web recibirá los cambios al volver a cargarla.');
        return;
      }

      const registration = registrationRef.current || await navigator.serviceWorker.getRegistration();
      if (!registration) {
        setStatus('No hay una PWA instalada o un Service Worker registrado en este navegador. La página web se actualiza al recargarla.');
        return;
      }
      registrationRef.current = registration;
      if (observedRegistrationRef.current !== registration) {
        registration.addEventListener('updatefound', () => {
          const installingWorker = registration.installing;
          installingWorker?.addEventListener('statechange', () => detectWaitingWorker(registration));
        });
        observedRegistrationRef.current = registration;
      }
      await registration.update();
      detectWaitingWorker(registration);

      if (compareVersions(data.version, INSTALLED_APP_VERSION) > 0 && !registration.waiting) {
        setStatus('Hay una versión web más reciente publicada. El navegador está preparando sus archivos; volvé a comprobar en unos segundos.');
      } else if (registration.waiting) {
        setStatus('Actualización web descargada. Revisá los cambios y aceptá las condiciones para aplicarla.');
      } else {
        setStatus(`MILTVPLUS está actualizado en este navegador (v${INSTALLED_APP_VERSION}).`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo comprobar la actualización.');
      setStatus('No se pudo completar la comprobación.');
    } finally {
      setChecking(false);
    }
  }, [detectWaitingWorker]);

  useEffect(() => {
    if (!('serviceWorker' in navigator)) return;
    let active = true;
    let registration: ServiceWorkerRegistration | null = null;
    const onControllerChange = () => {
      if (active) window.location.reload();
    };
    const onUpdateFound = () => {
      const installingWorker = registration?.installing;
      installingWorker?.addEventListener('statechange', () => {
        if (active && installingWorker.state === 'installed' && registration) {
          detectWaitingWorker(registration);
        }
      });
    };
    void navigator.serviceWorker.getRegistration().then((current) => {
      if (!active || !current) return;
      registration = current;
      registrationRef.current = current;
      detectWaitingWorker(current);
      current.addEventListener('updatefound', onUpdateFound);
      navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    });
    return () => {
      active = false;
      registration?.removeEventListener('updatefound', onUpdateFound);
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, [detectWaitingWorker]);

  const applyWebUpdate = async () => {
    const worker = waitingWorkerRef.current;
    if (!termsAccepted || !worker) return;
    setInstalling(true);
    setStatus('Aplicando la actualización web. La aplicación se recargará al finalizar…');
    worker.postMessage({ type: 'SKIP_WAITING' });
  };

  const updateAvailable = waitingAvailable ||
    Boolean(release && compareVersions(release.version, INSTALLED_APP_VERSION) > 0);

  useEffect(() => {
    const bridge = window.miltvplusDesktopUpdates;
    if (!bridge) return;
    let active = true;
    const unsubscribe = bridge.onStatus((next) => {
      if (active) setDesktopUpdate(next);
    });
    void bridge.getStatus()
      .then((next) => { if (active) setDesktopUpdate(next); })
      .catch((cause) => { if (active) setDesktopError(cause instanceof Error ? cause.message : 'No se pudo consultar el actualizador de Windows.'); });
    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const runDesktopUpdateAction = async (action: 'check' | 'download' | 'install') => {
    const bridge = window.miltvplusDesktopUpdates;
    if (!bridge || desktopBusy) return;
    setDesktopBusy(true);
    setDesktopError(null);
    try {
      const result = await bridge[action]();
      setDesktopUpdate(result);
    } catch (cause) {
      setDesktopError(cause instanceof Error ? cause.message : 'No se pudo completar la operación de actualización.');
    } finally {
      setDesktopBusy(false);
    }
  };

  return (
    <div className="space-y-5">
      {!isElectron && (
            <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/70 p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#071a42] text-[var(--accent-cyan)]">
              <Wifi className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">Actualización web / PWA</h2>
              <p className="text-xs text-[var(--text-secondary)]">Versión instalada: {INSTALLED_APP_VERSION}</p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <PWAInstallButton />
            <button type="button" onClick={() => void checkForUpdates()} disabled={checking || installing}
              className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-60">
              <RefreshCw className={`h-3.5 w-3.5 ${checking ? 'animate-spin' : ''}`} />
              {checking ? 'Comprobando…' : 'Buscar actualización'}
            </button>
          </div>
        </div>

        <div className="rounded-xl border border-[var(--border-subtle)] bg-black/20 p-3 text-xs text-[var(--text-secondary)]" role="status">
          <div className="flex items-start gap-2">
            {error ? <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" /> : <Info className="h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />}
            <span>{error || status}</span>
          </div>
        </div>

        {release && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-[var(--border-neon)] px-3 py-1 text-xs font-bold text-white">Versión {release.version}</span>
              <span className="rounded-full bg-[var(--accent)]/15 px-3 py-1 text-xs font-semibold text-[var(--accent-cyan)]">{release.releaseType}</span>
              <span className="text-xs text-[var(--text-secondary)]">Publicada: {release.buildDate}</span>
            </div>
            <p className="text-sm leading-relaxed text-[var(--text-primary)]">{release.summary}</p>
            <div>
              <h3 className="text-xs font-bold text-white">Qué cambia en esta actualización</h3>
              <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[var(--text-secondary)]">
                {release.releaseNotes.map((note) => <li key={note} className="flex gap-2"><CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--accent-cyan)]" />{note}</li>)}
              </ul>
            </div>
          </div>
        )}

        {updateAvailable && (
          <div className="space-y-3 rounded-xl border border-[var(--border-neon)]/70 bg-[#071a42]/40 p-4">
            <div className="flex items-center gap-2 text-sm font-bold text-white"><ShieldCheck className="h-4 w-4 text-[var(--accent-cyan)]" />Confirmación antes de instalar</div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">La actualización web está disponible. Para aplicarla, leé las condiciones y aceptalas expresamente. Se recargará la página; tus datos de cuenta y preferencias no deberían borrarse.</p>
            <button type="button" onClick={() => setTermsExpanded((value) => !value)} className="text-xs font-semibold text-[var(--accent-cyan)] underline">
              {termsExpanded ? 'Ocultar términos y condiciones' : 'Leer términos y condiciones'}
            </button>
            {termsExpanded && (
              <div className="max-h-48 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-black/30 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                <p className="font-bold text-white">Condiciones de instalación · {release?.termsVersion}</p>
                <p className="mt-2">Al aceptar, autorizás a MILTVPLUS a activar los archivos web de la versión indicada y recargar la aplicación. La actualización requiere conexión a internet y un navegador compatible. No se garantiza compatibilidad con dispositivos o navegadores modificados. La instalación puede tardar y no debe interrumpirse. Tus datos locales y de cuenta se conservan según el funcionamiento normal de la aplicación, pero siempre es recomendable mantener una conexión estable y no borrar los datos del navegador durante el proceso. Esta aceptación corresponde únicamente a la actualización web/PWA mostrada; no instala ni modifica una APK de Android.</p>
              </div>
            )}
            <label className="flex items-start gap-2 text-xs text-[var(--text-primary)]">
              <input type="checkbox" checked={termsAccepted} onChange={(event) => setTermsAccepted(event.target.checked)} className="mt-0.5 accent-cyan-400" />
              <span>Leí y acepto los términos y condiciones de esta actualización.</span>
            </label>
            <button type="button" onClick={() => void applyWebUpdate()} disabled={!termsAccepted || !waitingAvailable || installing}
              className="tv-focus inline-flex w-full items-center justify-center gap-2 rounded-xl miltv-active-btn px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-50">
              <Download className="h-4 w-4" />{installing ? 'Instalando actualización…' : 'Aceptar e instalar actualización web'}
            </button>
            {!waitingAvailable && <p className="text-[11px] text-amber-200">La versión fue detectada, pero el navegador todavía no terminó de descargar el paquete web. No se habilita la instalación hasta que esté listo.</p>}
          </div>
        )}

        {!updateAvailable && release && (
          <div className="flex items-center gap-2 text-xs text-emerald-300"><CheckCircle2 className="h-4 w-4" />No hay una actualización web pendiente para esta instalación.</div>
        )}
      </div>

      )}

      {isElectron && (
        <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/70 p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#071a42] text-[var(--accent-cyan)]"><Download className="h-5 w-5" /></div>
              <div>
                <h2 className="font-display text-base font-bold text-white">Actualizaciones de Windows</h2>
                <p className="text-xs text-[var(--text-secondary)]">MILTVPLUS Desktop · versión instalada {INSTALLED_APP_VERSION}</p>
              </div>
            </div>
            <button type="button" onClick={() => void runDesktopUpdateAction('check')}
              disabled={desktopBusy || desktopUpdate?.state === 'checking'}
              className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
              <RefreshCw className={`h-3.5 w-3.5 ${desktopUpdate?.state === 'checking' ? 'animate-spin' : ''}`} />
              Buscar versión
            </button>
          </div>
          <div className="rounded-xl border border-[var(--border-subtle)] bg-black/20 p-3 text-xs text-[var(--text-secondary)]" role="status">
            <div className="flex items-start gap-2">
              {desktopUpdate?.state === 'error' || desktopError
                ? <AlertCircle className="h-4 w-4 shrink-0 text-amber-400" />
                : <Info className="h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />}
              <span>{desktopError || desktopUpdate?.message || 'Consultando el estado del actualizador de Windows…'}</span>
            </div>
            {typeof desktopUpdate?.percent === 'number' && desktopUpdate.state === 'downloading' && (
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-800">
                <div className="h-full rounded-full bg-cyan-400 transition-all" style={{ width: `${desktopUpdate.percent}%` }} />
              </div>
            )}
          </div>
          {(desktopUpdate?.state === 'checking' || desktopUpdate?.state === 'downloading') && (
            <div className="space-y-2" role="status" aria-live="polite">
              <div className="flex items-center justify-between text-[11px] text-[var(--text-secondary)]">
                <span>{desktopUpdate.state === 'checking' ? 'Buscando una versión estable…' : 'Descarga en curso'}</span>
                {desktopUpdate.state === 'downloading' && <span className="font-mono tabular-nums">{desktopUpdate.percent ?? 0}%</span>}
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-slate-800" role="progressbar"
                aria-label={desktopUpdate.state === 'checking' ? 'Comprobando actualizaciones' : 'Descargando actualización'}
                aria-valuemin={0} aria-valuemax={100}
                aria-valuenow={desktopUpdate.state === 'downloading' ? (desktopUpdate.percent ?? 0) : undefined}>
                {desktopUpdate.state === 'checking'
                  ? <div className="h-full w-1/3 rounded-full bg-cyan-400 animate-pulse" />
                  : <div className="h-full rounded-full bg-cyan-400 transition-all duration-300" style={{ width: `${desktopUpdate.percent ?? 0}%` }} />}
              </div>
            </div>
          )}
          {desktopUpdate?.state === 'available' && (
            <button type="button" onClick={() => void runDesktopUpdateAction('download')} disabled={desktopBusy}
              className="tv-focus inline-flex w-full items-center justify-center gap-2 rounded-xl miltv-active-btn px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
              <Download className="h-4 w-4" />Actualizar ahora · v{desktopUpdate.version}
            </button>
          )}
          {desktopUpdate?.state === 'downloaded' && (
            <button type="button" onClick={() => void runDesktopUpdateAction('install')} disabled={desktopBusy}
              className="tv-focus inline-flex w-full items-center justify-center gap-2 rounded-xl miltv-active-btn px-4 py-3 text-sm font-bold text-white disabled:opacity-50">
              <RefreshCw className="h-4 w-4" />Reiniciar e instalar v{desktopUpdate.version}
            </button>
          )}
          <p className="text-[11px] text-[var(--text-secondary)]">
            La comprobación se inicia únicamente cuando pulsás «Buscar versión». La descarga y el reinicio se controlan desde esta pantalla; el instalador oficial verifica la firma y los hashes del manifiesto de publicación.
          </p>
        </div>
      )}

      <div className="miltv-card rounded-2xl p-5 space-y-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#071a42] text-[var(--accent-cyan)]"><Smartphone className="h-5 w-5" /></div>
          <div>
            <h2 className="font-display text-base font-bold text-white">Actualización Android (APK)</h2>
            <p className="text-xs text-[var(--text-secondary)]">Canal de instalación independiente de la web</p>
          </div>
        </div>
        <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
          {release?.platforms.android.message || 'No hay un paquete Android firmado publicado para instalar desde la aplicación.'}
        </p>
        <p className="text-[11px] text-amber-200">El APK de depuración generado por CI no se ofrece como actualización para usuarios: no garantiza la misma firma de instalación entre compilaciones. Para habilitar instalaciones reales hace falta publicar APKs de versión firmados con una clave persistente y distribuirlos desde un canal estable.</p>
      </div>
    </div>
  );
};
