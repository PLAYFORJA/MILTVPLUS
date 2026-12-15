import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell,
  Download,
  HardDrive,
  ArrowLeft,
  Loader2,
  MonitorSmartphone,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { AccountState, AppearanceState, ControlsRegionState, PrivacyState, SettingsSubView } from '../types/tv';
import { parseSettingsBackup } from '../utils/settingsBackup';
import {
  DEFAULT_NOTIFICATION_PREFERENCES,
  DEFAULT_PLAYBACK_PREFERENCES,
  NotificationPreferences,
  PlaybackPreferences,
  loadNotificationPreferencesSupabase,
  loadPlaybackPreferencesSupabase,
  saveNotificationPreferencesSupabase,
  savePlaybackPreferencesSupabase,
} from '../lib/localPersistence';
 
type ExtendedSettingsView = Extract<SettingsSubView, 'reproduccion' | 'notificaciones' | 'dispositivos'>;

interface SettingsExtendedViewsProps {
  view: ExtendedSettingsView;
   account: AccountState;
  privacy: PrivacyState;
  appearance: AppearanceState;
  controls: ControlsRegionState;
  onUpdateAccount: (next: AccountState) => void;
  onUpdatePrivacy: (next: PrivacyState) => void;
  onUpdateAppearance: (next: AppearanceState) => void;
  onUpdateControls: (next: ControlsRegionState) => void;
  autoPlayOnSelect: boolean;
  onAutoPlayChange: (enabled: boolean) => void;
  onBack: () => void;
}

const Switch: React.FC<{
  checked: boolean;
  disabled?: boolean;
  label: string;
  onChange: () => void;
}> = ({ checked, disabled = false, label, onChange }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    disabled={disabled}
    onClick={onChange}
    className={`tv-focus relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
      checked
        ? 'border-[var(--accent-cyan)] bg-[var(--accent)] shadow-[var(--glow-active)]'
        : 'border-slate-600 bg-slate-800'
    }`}
  >
    <span className={`inline-block h-5 w-5 rounded-full bg-white transition-transform ${checked ? 'translate-x-7' : 'translate-x-1'}`} />
  </button>
);

 function settingsLoadErrorMessage(error: unknown, fallback: string): string {
  void error;
   return fallback;
}

export const SettingsExtendedViews: React.FC<SettingsExtendedViewsProps> = ({
  view,
   account,
  privacy,
  appearance,
  controls,
  onUpdateAccount,
  onUpdatePrivacy,
  onUpdateAppearance,
  onUpdateControls,
  autoPlayOnSelect,
  onAutoPlayChange,
  onBack,
}) => {
  const [playback, setPlayback] = useState<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const [notifications, setNotifications] = useState<NotificationPreferences>(DEFAULT_NOTIFICATION_PREFERENCES);
   const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
   const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [storageUsage, setStorageUsage] = useState<{ used: number; quota: number; percent: number } | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [isRequestingPersistence, setIsRequestingPersistence] = useState(false);
  const [showCacheConfirmation, setShowCacheConfirmation] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
   const backup = useMemo(() => ({
    product: 'MILTVPLUS',
    schemaVersion: 2,
    exportedAt: new Date().toISOString(),
    settings: {
      account: {
        username: account.username,
        profiles: account.profiles,
        activeProfileId: account.activeProfileId,
      },
      privacy: {
        dataAnalyticsEnabled: privacy.dataAnalyticsEnabled,
        cookiesAccepted: privacy.cookiesAccepted,
      },
      appearance,
      controls,
      playback,
      notifications,
    },
  }), [account, privacy, appearance, controls, playback, notifications]);
   const refreshStorageUsage = useCallback(async () => {
    try {
      if (!navigator.storage?.estimate) {
        setStorageUsage(null);
        return;
      }
      const estimate = await navigator.storage.estimate();
      if (navigator.storage.persisted) {
        setStoragePersisted(await navigator.storage.persisted());
      } else {
        setStoragePersisted(null);
      }
      if (typeof estimate.usage !== 'number' || typeof estimate.quota !== 'number' || estimate.quota <= 0) {
        setStorageUsage(null);
        return;
      }
      setStorageUsage({
        used: estimate.usage,
        quota: estimate.quota,
        percent: Math.min(100, Math.round((estimate.usage / estimate.quota) * 100)),
      });
    } catch {
      setStorageUsage(null);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    setErrorMessage(null);
    setStatusMessage(null);

    if (view === 'reproduccion') {
      setLoading(true);
      void loadPlaybackPreferencesSupabase()
        .then((value) => { if (!cancelled) setPlayback(value); })
        .catch((error) => { if (!cancelled) setErrorMessage(settingsLoadErrorMessage(error, 'No se pudieron cargar las preferencias de reproducción.')); })
        .finally(() => { if (!cancelled) setLoading(false); });
    } else if (view === 'notificaciones') {
      setLoading(true);
      void loadNotificationPreferencesSupabase()
        .then((value) => { if (!cancelled) setNotifications(value); })
        .catch((error) => { if (!cancelled) setErrorMessage(settingsLoadErrorMessage(error, 'No se pudieron cargar las preferencias de notificaciones.')); })
        .finally(() => { if (!cancelled) setLoading(false); });
    } else if (view === 'dispositivos') {
      void refreshStorageUsage();
    }

    return () => { cancelled = true; };
  }, [view, refreshStorageUsage]);

   const handleRequestPersistentStorage = async () => {
    if (!navigator.storage?.persist) {
      setErrorMessage('Este navegador no permite solicitar almacenamiento persistente.');
      return;
    }
    setIsRequestingPersistence(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const granted = await navigator.storage.persist();
      setStoragePersisted(granted);
      setStatusMessage(granted
        ? 'El navegador concedió almacenamiento persistente para reducir el riesgo de borrar datos locales automáticamente.'
        : 'El navegador no concedió almacenamiento persistente. MILTVPLUS seguirá funcionando con las reglas de almacenamiento del dispositivo.');
    } catch {
      setErrorMessage('No se pudo solicitar almacenamiento persistente en este dispositivo.');
    } finally {
      setIsRequestingPersistence(false);
    }
  };

  const handleClearAppCache = async () => {
    if (!('caches' in window)) {
      setErrorMessage('Este navegador no permite administrar la caché de la aplicación.');
      return;
    }
    setIsClearingCache(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const cacheNames = await window.caches.keys();
      const appCacheNames = cacheNames.filter((name) =>
        name.startsWith('workbox-precache-v2-') ||
        name.startsWith('workbox-runtime-') ||
        name === 'google-fonts-cache' ||
        name === 'gstatic-fonts-cache'
      );
      const results = await Promise.all(appCacheNames.map((name) => window.caches.delete(name)));
      const removed = results.filter(Boolean).length;
      setStatusMessage(removed > 0
        ? `Se eliminaron ${removed} cachés de MILTVPLUS. El contenido se volverá a descargar al navegar.`
        : 'No había cachés de MILTVPLUS para eliminar.');
      setShowCacheConfirmation(false);
      await refreshStorageUsage();
    } catch {
      setErrorMessage('No se pudo limpiar la caché de MILTVPLUS.');
    } finally {
      setIsClearingCache(false);
    }
  };

  const exportSettingsBackup = async () => {
    try {
      const [latestPlayback, latestNotifications] = await Promise.all([
        loadPlaybackPreferencesSupabase(),
        loadNotificationPreferencesSupabase(),
      ]);
      setPlayback(latestPlayback);
      setNotifications(latestNotifications);
      const payload = {
        ...backup,
        exportedAt: new Date().toISOString(),
        settings: {
          ...backup.settings,
          playback: latestPlayback,
          notifications: latestNotifications,
        },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `miltvplus-ajustes-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setErrorMessage(null);
      setStatusMessage('Copia de preferencias descargada: privacidad, apariencia, región, reproducción y notificaciones. No incluye cuentas ni credenciales.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo generar la copia de ajustes.');
    }
  };

  const importSettingsBackup = async (file?: File) => {
    if (!file) return;
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      if (file.size > 1024 * 1024) throw new Error('El archivo supera el límite de 1 MB.');
      const data = parseSettingsBackup(JSON.parse(await file.text()));
      onUpdateAccount({
        ...account,
        username: data.account.username,
        // The authenticated email belongs to Supabase Auth; never replace it from a local backup.
        email: account.email,
        profiles: data.account.profiles,
        activeProfileId: data.account.activeProfileId,
      });
      onUpdatePrivacy({
        ...privacy,
        cookiesAccepted: data.privacy.cookiesAccepted,
        dataAnalyticsEnabled: data.privacy.dataAnalyticsEnabled,
      });
      onUpdateAppearance(data.appearance);
      onUpdateControls({
        ...controls,
        remoteNavigationHints: data.controls.remoteNavigationHints,
        autoPlayOnSelect: data.controls.autoPlayOnSelect,
        language: data.controls.language,
        country: data.controls.country,
        timezone: data.controls.timezone,
      });
      if (data.playback) setPlayback(data.playback);
      if (data.notifications) setNotifications(data.notifications);
      const syncResults = await Promise.allSettled([
        ...(data.playback ? [savePlaybackPreferencesSupabase(data.playback)] : []),
        ...(data.notifications ? [saveNotificationPreferencesSupabase(data.notifications)] : []),
      ]);
      const syncFailed = syncResults.some((result) => result.status === 'rejected');
      setStatusMessage(syncFailed
        ? 'Ajustes importados. Algunas preferencias no pudieron guardarse; revisá el almacenamiento del dispositivo.'
        : 'Ajustes importados y aplicados localmente. El PIN parental del dispositivo no se modificó.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo importar la copia de ajustes.');
    }
  };

  const savePlayback = async (next: PlaybackPreferences) => {
    setPlayback(next);
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await savePlaybackPreferencesSupabase(next);
      setStatusMessage(result.synced
        ? 'Preferencias guardadas en este dispositivo.'
        : 'Preferencias guardadas en este dispositivo. No se sincronizan entre equipos.');
    } catch {
      setErrorMessage('No se pudieron guardar las preferencias locales. Los cambios anteriores se conservaron.');
    } finally {
      setSaving(false);
    }
  };

  const saveNotifications = async (next: NotificationPreferences) => {
    setNotifications(next);
    setSaving(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await saveNotificationPreferencesSupabase(next);
      setStatusMessage(result.synced
        ? 'Preferencias guardadas localmente.'
        : 'Preferencias guardadas en este dispositivo. No se sincronizan entre equipos.');
    } catch {
      setErrorMessage('No se pudieron guardar las preferencias locales.');
    } finally {
      setSaving(false);
    }
  };

  const title = view === 'reproduccion'
    ? 'Reproducción'
    : view === 'notificaciones'
      ? 'Notificaciones'
      : 'Dispositivos y Almacenamiento';
  const subtitle = view === 'reproduccion'
    ? 'Ajustá la calidad, subtítulos e idioma de audio'
    : view === 'notificaciones'
      ? 'Administrá tus preferencias locales de avisos'
      : 'Revisá las copias de ajustes y el espacio utilizado';

  const HeaderIcon = view === 'reproduccion'
    ? PlayCircle
    : view === 'notificaciones'
      ? Bell
      : MonitorSmartphone;

  return (
    <div className="pb-20 md:pb-6">
      <div className="miltv-panel space-y-5 rounded-3xl p-6 sm:p-8">
        <div className="mb-2 flex items-center gap-4">
          <button
            type="button"
            onClick={onBack}
            aria-label="Volver a Configuración"
            className="tv-focus flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-white hover:bg-white/10"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-[var(--accent-cyan)] shadow-[var(--glow-panel)]">
            <HeaderIcon className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">{title}</h1>
            <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
          </div>
        </div>

        {loading && (
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-4 py-3 text-xs text-[var(--text-secondary)]">
            <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-cyan)]" />
            Consultando la configuración...
          </div>
        )}

        {errorMessage && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">{errorMessage}</p>}
        {statusMessage && <p role="status" className="rounded-xl border border-[var(--border-neon)] bg-[var(--accent)]/10 px-4 py-3 text-xs text-[var(--accent-cyan)]">{statusMessage}</p>}

        {view === 'reproduccion' && (
          <div className="space-y-3">
            <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Calidad de video</div>
                <div className="text-xs text-[var(--text-secondary)]">La calidad elegida se aplica cuando la fuente HLS ofrece ese nivel.</div>
              </div>
              <select
                value={playback.playbackQuality}
                disabled={saving || loading}
                onChange={(event) => void savePlayback({ ...playback, playbackQuality: event.target.value as PlaybackPreferences['playbackQuality'] })}
                className="rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-xs text-white"
              >
                <option value="auto">Automática</option>
                <option value="1080p">1080p</option>
                <option value="720p">720p</option>
                <option value="480p">480p</option>
              </select>
            </div>

            <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Subtítulos</div>
                <div className="text-xs text-[var(--text-secondary)]">Mostrar subtítulos cuando la transmisión incluya pistas compatibles.</div>
              </div>
              <Switch checked={playback.subtitlesEnabled} disabled={saving || loading} label="Subtítulos" onChange={() => void savePlayback({ ...playback, subtitlesEnabled: !playback.subtitlesEnabled })} />
            </div>

            <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Idioma de subtítulos</div>
                <div className="text-xs text-[var(--text-secondary)]">Prioriza esta pista si la transmisión la ofrece; si no, usa la predeterminada.</div>
              </div>
              <select aria-label="Idioma de subtítulos" value={playback.subtitleLanguage} disabled={saving || loading}
                onChange={(event) => void savePlayback({ ...playback, subtitleLanguage: event.target.value as PlaybackPreferences['subtitleLanguage'] })}
                className="rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-xs text-white">
                <option value="original">Original</option><option value="es">Español</option><option value="en">English</option><option value="pt">Português</option>
                <option value="fr">Français</option><option value="de">Deutsch</option><option value="it">Italiano</option><option value="ja">日本語</option>
              </select>
            </div>

            <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div className="flex items-center gap-3">
                <Volume2 className="h-5 w-5 text-[var(--accent-cyan)]" />
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">Idioma de audio</div>
                  <div className="text-xs text-[var(--text-secondary)]">Se selecciona si el stream publica pistas de audio alternativas.</div>
                </div>
              </div>
              <select
                value={playback.audioLanguage}
                disabled={saving || loading}
                onChange={(event) => void savePlayback({ ...playback, audioLanguage: event.target.value as PlaybackPreferences['audioLanguage'] })}
                className="rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-xs text-white"
              >
                <option value="Español">Español</option>
                <option value="English">English</option>
                <option value="Português">Português</option>
                <option value="Original">Original</option>
              </select>
            </div>

            <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Velocidad de reproducción</div>
                <div className="text-xs text-[var(--text-secondary)]">Se aplica a los videos compatibles y se conserva como preferencia.</div>
              </div>
              <select
                aria-label="Velocidad de reproducción"
                value={playback.playbackSpeed}
                disabled={saving || loading}
                onChange={(event) => void savePlayback({ ...playback, playbackSpeed: Number(event.target.value) as PlaybackPreferences['playbackSpeed'] })}
                className="rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-xs text-white"
              >
                <option value={0.5}>0,5x</option>
                <option value={0.75}>0,75x</option>
                <option value={1}>1x · Normal</option>
                <option value={1.25}>1,25x</option>
                <option value={1.5}>1,5x</option>
                <option value={2}>2x</option>
              </select>
            </div>

            <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Reproducción automática</div>
                <div className="text-xs text-[var(--text-secondary)]">Iniciar el contenido al seleccionar un canal o título.</div>
              </div>
              <Switch checked={autoPlayOnSelect} disabled={saving || loading} label="Reproducción automática" onChange={() => onAutoPlayChange(!autoPlayOnSelect)} />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] px-4 py-3">
              <p className="text-xs text-[var(--text-secondary)]">Volver a los valores iniciales de calidad, audio, subtítulos y velocidad.</p>
              <button type="button" disabled={saving || loading} onClick={() => void savePlayback(DEFAULT_PLAYBACK_PREFERENCES)} className="tv-focus rounded-lg border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                Restablecer reproducción
              </button>
            </div>
          </div>
        )}

        {view === 'notificaciones' && (
          <div className="space-y-3">
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3 text-xs leading-relaxed text-amber-100">
              Estas preferencias se guardan únicamente en este dispositivo. No se envían avisos automáticos ni se sincronizan entre equipos.
            </p>
            {([
              ['newReleases', 'Nuevos estrenos', 'Avisos cuando se agreguen estrenos al catálogo.'],
              ['newMovies', 'Nuevas películas', 'Avisos de películas incorporadas a Modo Cine.'],
              ['newSeries', 'Nuevas series', 'Avisos de nuevas temporadas y series.'],
              ['reminders', 'Recordatorios', 'Recordatorios que la aplicación tenga habilitados.'],
              ['appUpdates', 'Actualizaciones', 'Avisos de nuevas versiones de MILTVPLUS.'],
            ] as const).map(([key, label, description]) => (
              <div key={key} className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">{label}</div>
                  <div className="text-xs text-[var(--text-secondary)]">{description}</div>
                </div>
                <Switch
                  checked={notifications[key]}
                  disabled={saving || loading}
                  label={label}
                  onChange={() => void saveNotifications({ ...notifications, [key]: !notifications[key] })}
                />
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] px-4 py-3">
              <p className="text-xs text-[var(--text-secondary)]">Restablece las cinco categorías de avisos a sus valores iniciales.</p>
              <button type="button" disabled={saving || loading} onClick={() => void saveNotifications(DEFAULT_NOTIFICATION_PREFERENCES)} className="tv-focus rounded-lg border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                Restablecer notificaciones
              </button>
            </div>


          </div>
        )}

        {view === 'dispositivos' && (
          <div className="space-y-4">
            <div className="miltv-card space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Download className="h-6 w-6 text-[var(--accent-cyan)]" />
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">Copia de seguridad de ajustes</div>
                  <p className="text-xs text-[var(--text-secondary)]">Guardá tus preferencias y configuración para restaurarlas en otro dispositivo.</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={exportSettingsBackup} className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white">
                  <Download className="h-3.5 w-3.5" /> Exportar ajustes
                </button>
                <label className="tv-focus inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-neon)] px-4 py-2 text-xs font-semibold text-[var(--accent-cyan)]">
                  <Upload className="h-3.5 w-3.5" /> Importar ajustes
                  <input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { void importSettingsBackup(event.target.files?.[0]); event.currentTarget.value = ''; }} />
                </label>
              </div>
              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">Incluye apariencia, región, privacidad y preferencias locales. Excluye el correo de acceso, contraseñas, PIN parental, sesiones, tokens y configuración MFA.</p>
            </div>
            <div className="miltv-card rounded-2xl p-5">
              <div className="mb-3 flex items-center gap-3">
                <HardDrive className="h-6 w-6 text-[var(--accent-cyan)]" />
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">Almacenamiento del navegador</div>
                  <div className="text-xs text-[var(--text-secondary)]">Estimación del espacio utilizado por este sitio, cuando el navegador la permite.</div>
                </div>
              </div>
              {storageUsage ? (
                <>
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="text-[var(--text-secondary)]">{(storageUsage.used / 1024 / 1024).toFixed(1)} MB utilizados</span>
                    <span className="font-mono font-bold text-[var(--accent-cyan)]">{storageUsage.percent}%</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-cyan)]" style={{ width: `${storageUsage.percent}%` }} />
                  </div>
                  <p className="mt-2 text-[11px] text-[var(--text-secondary)]">Cuota estimada: {(storageUsage.quota / 1024 / 1024).toFixed(1)} MB.</p>
                  {storagePersisted !== null && (
                    <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                      Almacenamiento persistente: <strong className={storagePersisted ? 'text-emerald-300' : 'text-amber-200'}>{storagePersisted ? 'concedido por el dispositivo' : 'no concedido'}</strong>
                    </p>
                  )}
                </>
              ) : (
                <p className="text-xs text-[var(--text-secondary)]">Este navegador no permite consultar la cuota de almacenamiento.</p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                <button type="button" onClick={() => void refreshStorageUsage()} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-white">
                  <RefreshCw className="h-3.5 w-3.5" /> Actualizar medición
                </button>
                <button type="button" onClick={() => void handleRequestPersistentStorage()} disabled={isRequestingPersistence || storagePersisted === true} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  <ShieldCheck className="h-3.5 w-3.5" /> {isRequestingPersistence ? 'Solicitando…' : storagePersisted ? 'Almacenamiento protegido' : 'Solicitar protección'}
                </button>
              </div>
              {!showCacheConfirmation ? (
                <button type="button" onClick={() => setShowCacheConfirmation(true)} disabled={isClearingCache} className="tv-focus ml-2 mt-3 inline-flex items-center gap-2 rounded-xl border border-rose-500/40 px-3 py-2 text-xs font-semibold text-rose-300 disabled:opacity-50">
                  <Trash2 className="h-3.5 w-3.5" /> Limpiar caché
                </button>
              ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3">
                  <span className="mr-auto text-xs text-amber-200">Se borrarán solo las cachés PWA de MILTVPLUS; tus preferencias locales no se modificarán.</span>
                  <button type="button" onClick={() => void handleClearAppCache()} disabled={isClearingCache} className="tv-focus rounded-lg miltv-active-btn px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{isClearingCache ? 'Limpiando…' : 'Confirmar'}</button>
                  <button type="button" onClick={() => setShowCacheConfirmation(false)} disabled={isClearingCache} className="tv-focus rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">Cancelar</button>
                </div>
              )}
            </div>


          </div>
        )}
      </div>
    </div>
  );
};
