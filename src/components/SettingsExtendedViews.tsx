import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  Download,
  HardDrive,
  Laptop,
  Loader2,
  MonitorSmartphone,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Smartphone,
  Tablet,
  Trash2,
  Tv,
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
  RegisteredDevice,
  loadAndRegisterCurrentDeviceSupabase,
  loadNotificationPreferencesSupabase,
  loadPlaybackPreferencesSupabase,
  removeRegisteredDeviceSupabase,
  revokeOtherSessionsSupabase,
  saveNotificationPreferencesSupabase,
  savePlaybackPreferencesSupabase,
  registerWebPushSubscriptionSupabase,
  isCurrentWebPushSubscriptionRegisteredSupabase,
  removeWebPushSubscriptionSupabase,
  supabase,
} from '../lib/supabase';
import { hasPublicApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { formatDateTimeInTimeZone } from '../utils/dateTime';

type ExtendedSettingsView = Extract<SettingsSubView, 'reproduccion' | 'notificaciones' | 'dispositivos'>;

interface SettingsExtendedViewsProps {
  view: ExtendedSettingsView;
  isSignedIn: boolean;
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

const DEVICE_ICON = {
  desktop: Laptop,
  mobile: Smartphone,
  tablet: Tablet,
  tv: Tv,
  unknown: MonitorSmartphone,
} as const;

function settingsLoadErrorMessage(error: unknown, fallback: string): string {
  const message = error instanceof Error ? error.message : '';
  if (message.includes('MFA_REQUIRED')) return 'Completá la verificación en dos pasos para acceder a la configuración privada de tu cuenta.';
  if (message.includes('SESSION_REQUIRED')) return 'Iniciá sesión para acceder a esta configuración.';
  return fallback;
}

export const SettingsExtendedViews: React.FC<SettingsExtendedViewsProps> = ({
  view,
  isSignedIn,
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
  const [devices, setDevices] = useState<RegisteredDevice[]>([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [removingDeviceId, setRemovingDeviceId] = useState<string | null>(null);
  const [revokingOtherSessions, setRevokingOtherSessions] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [storageUsage, setStorageUsage] = useState<{ used: number; quota: number; percent: number } | null>(null);
  const [storagePersisted, setStoragePersisted] = useState<boolean | null>(null);
  const [appCacheCount, setAppCacheCount] = useState<number | null>(null);
  const [isRequestingPersistence, setIsRequestingPersistence] = useState(false);
  const [showCacheConfirmation, setShowCacheConfirmation] = useState(false);
  const [isClearingCache, setIsClearingCache] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [pushMessage, setPushMessage] = useState<string | null>(null);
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
  const pushPublicKey = import.meta.env.VITE_WEB_PUSH_PUBLIC_KEY as string | undefined;
  const hasRemotePushApi = hasPublicApiBackend();
  const canSendPushTest = Boolean(pushPublicKey) && hasRemotePushApi;

  const refreshStorageUsage = useCallback(async () => {
    try {
      if ('caches' in window) {
        const cacheNames = await window.caches.keys();
        setAppCacheCount(cacheNames.filter((name) =>
          name.startsWith('workbox-precache-v2-') ||
          name.startsWith('workbox-runtime-') ||
          name === 'google-fonts-cache' ||
          name === 'gstatic-fonts-cache'
        ).length);
      } else {
        setAppCacheCount(null);
      }
      if (!navigator.storage?.estimate) {
        setStorageUsage(null);
        setStoragePersisted(null);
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
      if (isSignedIn) {
        setLoading(true);
        void loadAndRegisterCurrentDeviceSupabase()
          .then((value) => { if (!cancelled) setDevices(value); })
          .catch((error) => { if (!cancelled) setErrorMessage(settingsLoadErrorMessage(error, 'No se pudieron consultar los dispositivos registrados de esta cuenta.')); })
          .finally(() => { if (!cancelled) setLoading(false); });
      } else {
        setDevices([]);
      }
    }

    return () => { cancelled = true; };
  }, [view, isSignedIn, refreshStorageUsage]);

  useEffect(() => {
    let cancelled = false;
    if (view === 'notificaciones' && isSignedIn) {
      void isCurrentWebPushSubscriptionRegisteredSupabase()
        .then((registered) => { if (!cancelled) setPushEnabled(registered); })
        .catch((error) => {
          if (!cancelled) {
            setPushEnabled(false);
            setErrorMessage(error instanceof Error
              ? error.message
              : 'No se pudo comprobar la suscripción push de esta cuenta.');
          }
        });
    }
    if (view === 'notificaciones' && !isSignedIn) setPushEnabled(false);
    return () => { cancelled = true; };
  }, [view, isSignedIn]);

  const handleEnablePush = async () => {
    if (!isSignedIn) {
      setErrorMessage('Iniciá sesión para vincular las notificaciones a tu cuenta.');
      return;
    }
    if (!pushPublicKey) {
      setErrorMessage('La clave pública VAPID todavía no está configurada en el entorno de publicación.');
      return;
    }
    if (!hasRemotePushApi) {
      setErrorMessage('Las notificaciones push requieren un backend público configurado. No se activará una suscripción que el servidor no pueda enviar.');
      return;
    }
    if (!('Notification' in window)) {
      setErrorMessage('Este navegador no admite notificaciones web.');
      return;
    }
    setPushBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);
    setPushMessage(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== 'granted') throw new Error(permission === 'denied'
        ? 'Bloqueaste las notificaciones para este sitio. Habilitalas desde los permisos del navegador.'
        : 'No se concedió permiso para mostrar notificaciones.');
      await registerWebPushSubscriptionSupabase(pushPublicKey);
      setPushEnabled(true);
      setPushMessage('Este dispositivo quedó suscripto y vinculado a tu cuenta. Si el servidor está configurado, ya podés enviar una notificación de prueba.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo activar la suscripción push.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleSendPushTest = async () => {
    if (!supabase) {
      setErrorMessage('Supabase no está configurado en esta instancia.');
      return;
    }
    setPushBusy(true);
    setErrorMessage(null);
    setPushMessage(null);
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) throw new Error('La sesión venció. Volvé a iniciar sesión para enviar la prueba.');

      const response = await fetch(resolveApiUrl('/api/notifications/push-test'), {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
      });
      const result = await response.json().catch(() => ({})) as {
        sent?: number;
        expired?: number;
        failed?: number;
        error?: string;
      };
      if (!response.ok) {
        throw new Error(result.error || 'El servidor no pudo procesar la notificación de prueba.');
      }
      const accepted = Number.isFinite(result.sent) ? Math.max(0, Number(result.sent)) : 0;
      const failed = Number.isFinite(result.failed) ? Math.max(0, Number(result.failed)) : 0;
      const expired = Number.isFinite(result.expired) ? Math.max(0, Number(result.expired)) : 0;
      if (accepted === 0) {
        throw new Error(expired > 0
          ? 'La suscripción push venció. Desactivá y volvé a activar las notificaciones.'
          : 'El servicio push no aceptó ningún envío para esta cuenta.');
      }
      const confirmation = `El servicio push aceptó el envío a ${accepted} suscripción(es). Comprobá si llegó el aviso a este dispositivo; la aceptación del proveedor no confirma su recepción.`;
      if (failed > 0) {
        setErrorMessage(`${confirmation} ${failed} envío(s) fallaron.`);
      } else {
        setPushMessage(confirmation);
      }
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo enviar la notificación de prueba.');
    } finally {
      setPushBusy(false);
    }
  };

  const handleDisablePush = async () => {
    setPushBusy(true);
    setErrorMessage(null);
    setPushMessage(null);
    try {
      await removeWebPushSubscriptionSupabase();
      setPushEnabled(false);
      setPushMessage('La suscripción push de este navegador fue cancelada.');
    } catch (error) {
      try {
        const registration = await navigator.serviceWorker.getRegistration();
        const remaining = await registration?.pushManager.getSubscription();
        setPushEnabled(Boolean(remaining));
      } catch {
        // Keep the last known state if the browser cannot query its push subscription.
      }
      setErrorMessage(error instanceof Error ? error.message : 'No se pudo cancelar la suscripción push.');
    } finally {
      setPushBusy(false);
    }
  };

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
      setStatusMessage('Copia completa descargada: perfiles, privacidad, apariencia, región, reproducción y notificaciones. No incluye credenciales ni sesiones.');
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
        ? 'Ajustes importados. Algunas preferencias quedaron aplicadas localmente, pero no se pudieron sincronizar con la cuenta; revisá la conexión y volvé a guardarlas.'
        : 'Ajustes importados. Se conservaron la sesión, el PIN parental y la verificación MFA actuales por seguridad.');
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
        ? 'Preferencias guardadas y sincronizadas con tu cuenta.'
        : 'Preferencias guardadas en este dispositivo. Iniciá sesión para sincronizarlas entre dispositivos.');
    } catch {
      setErrorMessage('No se pudo sincronizar la configuración con Supabase. Los cambios locales se conservaron.');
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
        ? 'Preferencias guardadas en tu cuenta.'
        : 'Preferencias guardadas en este dispositivo. Iniciá sesión para sincronizarlas.');
    } catch {
      setErrorMessage('No se pudieron sincronizar las preferencias. Los cambios locales se conservaron.');
    } finally {
      setSaving(false);
    }
  };

  const handleRefreshDevices = async () => {
    if (!isSignedIn) {
      setErrorMessage('Iniciá sesión para consultar los dispositivos de tu cuenta.');
      return;
    }
    setLoading(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const currentDevices = await loadAndRegisterCurrentDeviceSupabase();
      setDevices(currentDevices);
      setStatusMessage('Lista de dispositivos actualizada desde tu cuenta.');
    } catch (error) {
      setErrorMessage(settingsLoadErrorMessage(error, 'No se pudieron actualizar los dispositivos registrados.'));
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveDevice = async (device: RegisteredDevice) => {
    setRemovingDeviceId(device.id);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      await removeRegisteredDeviceSupabase(device.id);
      setDevices((current) => current.filter((item) => item.id !== device.id));
      setStatusMessage('Registro eliminado. Esta acción no cierra la sesión ni revoca el acceso remoto de ese dispositivo.');
    } catch {
      setErrorMessage('No se pudo eliminar el registro del dispositivo.');
    } finally {
      setRemovingDeviceId(null);
    }
  };

  const handleRevokeOtherSessions = async () => {
    setRevokingOtherSessions(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await revokeOtherSessionsSupabase();
      if (result.error) {
        setErrorMessage(result.error);
        return;
      }
      setDevices((current) => current.filter((item) => item.isCurrentDevice));
      setStatusMessage('Se cerraron las demás sesiones activas de tu cuenta en Supabase Auth y se conservó únicamente este dispositivo.');
    } catch {
      setErrorMessage('No se pudieron cerrar las otras sesiones en este momento.');
    } finally {
      setRevokingOtherSessions(false);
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
      ? 'Configurá preferencias y probá la entrega push'
      : 'Administrá los equipos registrados y revisá el espacio utilizado';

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
              Estas preferencias se guardan en tu cuenta, pero los avisos automáticos por estrenos, películas, series, recordatorios y actividad todavía no están conectados a eventos del catálogo. La notificación de prueba verifica el envío del servidor; la recepción debe comprobarse en el dispositivo.
            </p>
            {([
              ['newReleases', 'Nuevos estrenos', 'Avisos cuando se agreguen estrenos al catálogo.'],
              ['newMovies', 'Nuevas películas', 'Avisos de películas incorporadas a Modo Cine.'],
              ['newSeries', 'Nuevas series', 'Avisos de nuevas temporadas y series.'],
              ['reminders', 'Recordatorios', 'Recordatorios que la aplicación tenga habilitados.'],
              ['appUpdates', 'Actualizaciones', 'Avisos de nuevas versiones de MILTVPLUS.'],
              ['accountActivity', 'Actividad de la cuenta', 'Avisos relacionados con cambios de cuenta.'],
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
              <p className="text-xs text-[var(--text-secondary)]">Restablece las seis categorías de avisos a sus valores iniciales.</p>
              <button type="button" disabled={saving || loading} onClick={() => void saveNotifications(DEFAULT_NOTIFICATION_PREFERENCES)} className="tv-focus rounded-lg border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)] disabled:opacity-50">
                Restablecer notificaciones
              </button>
            </div>
            <div className="miltv-card space-y-3 rounded-2xl p-5">
              <div>
                <div className="text-sm font-bold text-[var(--text-primary)]">Notificaciones push en este dispositivo</div>
                <p className="text-xs text-[var(--text-secondary)]">Solicita permiso y registra la suscripción solo cuando hay un backend público disponible para enviar los avisos.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={pushBusy || pushEnabled || !isSignedIn || !canSendPushTest} onClick={() => void handleEnablePush()} className="tv-focus rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50">
                  {pushBusy ? 'Procesando…' : pushEnabled ? 'Suscripción activa en este dispositivo' : 'Activar notificaciones push'}
                </button>
                {pushEnabled && canSendPushTest && <button type="button" disabled={pushBusy} onClick={() => void handleSendPushTest()} className="tv-focus rounded-xl border border-[var(--border-neon)] px-4 py-2 text-xs font-semibold text-[var(--accent-cyan)] disabled:opacity-50">{pushBusy ? 'Enviando prueba…' : 'Enviar notificación de prueba'}</button>}
                {pushEnabled && <button type="button" disabled={pushBusy} onClick={() => void handleDisablePush()} className="tv-focus rounded-xl border border-rose-400/40 px-4 py-2 text-xs font-semibold text-rose-200 disabled:opacity-50">Desactivar en este dispositivo</button>}
              </div>
              {pushMessage && <p className="text-xs text-emerald-200">{pushMessage}</p>}
              {pushEnabled && canSendPushTest && <p className="text-[11px] text-[var(--text-secondary)]">La prueba envía un aviso fijo únicamente a tu cuenta. Requiere que el backend tenga configurada la clave privada de servicio y las claves VAPID.</p>}
              {!pushPublicKey && <p className="text-[11px] text-amber-200">Push no disponible: falta configurar `VITE_WEB_PUSH_PUBLIC_KEY`.</p>}
              {pushPublicKey && !hasRemotePushApi && <p className="text-[11px] text-amber-200">Push no disponible: esta versión no tiene un backend público configurado. No se registrará una suscripción que no pueda recibir avisos.</p>}
              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                Permiso del navegador: {typeof Notification === 'undefined' ? 'no compatible' : Notification.permission}. {pushEnabled ? 'La suscripción se guardó en Supabase.' : 'La suscripción aún no está activa.'}
              </p>
            </div>
            <p className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3 text-xs text-amber-200">
              El envío real requiere backend público, `SUPABASE_SERVICE_ROLE_KEY` solo en servidor, claves VAPID coincidentes y la Edge Function `send-push` desplegada. Si falta alguno, la activación permanece deshabilitada.
            </p>
          </div>
        )}

        {view === 'dispositivos' && (
          <div className="space-y-4">
            <div className="miltv-card space-y-3 rounded-2xl p-5">
              <div className="flex items-center gap-3">
                <Download className="h-6 w-6 text-[var(--accent-cyan)]" />
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">Copia de seguridad de ajustes</div>
                  <p className="text-xs text-[var(--text-secondary)]">Guardá perfiles y preferencias para restaurarlos en otro dispositivo.</p>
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
              <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">Incluye perfiles, apariencia, región y privacidad no sensible. Excluye el correo de acceso, contraseñas, PIN parental, sesiones, tokens y configuración MFA.</p>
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
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Cachés de la aplicación detectadas: <strong className="text-[var(--text-primary)]">{appCacheCount === null ? 'No disponible en este dispositivo' : appCacheCount}</strong></p>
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
                  <span className="mr-auto text-xs text-amber-200">Se borrarán solo las cachés PWA de MILTVPLUS; no se eliminarán tu cuenta ni tus preferencias.</span>
                  <button type="button" onClick={() => void handleClearAppCache()} disabled={isClearingCache} className="tv-focus rounded-lg miltv-active-btn px-3 py-1.5 text-xs font-semibold text-white disabled:opacity-50">{isClearingCache ? 'Limpiando…' : 'Confirmar'}</button>
                  <button type="button" onClick={() => setShowCacheConfirmation(false)} disabled={isClearingCache} className="tv-focus rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">Cancelar</button>
                </div>
              )}
            </div>

            <div className="miltv-card rounded-2xl p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">Dispositivos registrados</div>
                  <div className="text-xs text-[var(--text-secondary)]">Equipos que iniciaron sesión en esta cuenta desde MILTVPLUS.</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full border border-[var(--border-neon)] px-3 py-1 text-xs font-semibold text-[var(--accent-cyan)]">{devices.length}</span>
                  <button type="button" onClick={() => void handleRefreshDevices()} disabled={!isSignedIn || loading} className="tv-focus inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-neon)] px-3 py-1.5 text-[11px] font-semibold text-[var(--accent-cyan)] disabled:opacity-50">
                    <RefreshCw className="h-3.5 w-3.5" /> Actualizar
                  </button>
                </div>
              </div>
              {!isSignedIn ? (
                <p className="rounded-xl border border-amber-400/30 bg-amber-400/5 px-4 py-3 text-xs text-amber-200">Iniciá sesión para registrar y administrar tus dispositivos.</p>
              ) : devices.length === 0 && !loading ? (
                <p className="text-xs text-[var(--text-secondary)]">Todavía no hay dispositivos registrados.</p>
              ) : (
                <div className="space-y-2.5">
                  {devices.map((device) => {
                    const Icon = DEVICE_ICON[device.deviceType];
                    return (
                      <div key={device.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A]/70 px-4 py-3">
                        <div className="flex min-w-0 items-center gap-3">
                          <Icon className="h-5 w-5 shrink-0 text-[var(--accent-cyan)]" />
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <div className="truncate text-sm font-semibold text-[var(--text-primary)]">{device.deviceName}</div>
                              {device.isCurrentDevice && <span className="rounded-full border border-[var(--border-neon)] px-2 py-0.5 text-[9px] font-bold text-[var(--accent-cyan)]">Este dispositivo</span>}
                            </div>
                            <div className="truncate text-[11px] text-[var(--text-secondary)]">{device.platform}</div>
                            <div className="text-[10px] text-[var(--text-secondary)]">Última actividad: {formatDateTimeInTimeZone(device.lastSeenAt, controls.timezone)}</div>
                          </div>
                        </div>
                        <button
                          type="button"
                          disabled={device.isCurrentDevice || removingDeviceId === device.id}
                          onClick={() => void handleRemoveDevice(device)}
                          title={device.isCurrentDevice ? 'Este equipo está en uso' : 'Quitar el registro de este dispositivo'}
                          className="tv-focus inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 px-3 py-1.5 text-[11px] font-semibold text-rose-300 disabled:opacity-50"
                        >
                          {removingDeviceId === device.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Trash2 className="h-3.5 w-3.5" />}
                          Quitar registro
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              {isSignedIn && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/5 p-3">
                  <p className="text-xs text-amber-100">
                    Para revocar el acceso real de otros navegadores o equipos, cerrá todas las demás sesiones activas de Supabase Auth.
                  </p>
                  <button
                    type="button"
                    disabled={revokingOtherSessions}
                    onClick={() => void handleRevokeOtherSessions()}
                    className="tv-focus shrink-0 rounded-xl border border-rose-400/50 bg-rose-950/60 px-3.5 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-600/30 disabled:opacity-50"
                  >
                    {revokingOtherSessions ? 'Cerrando sesiones…' : 'Cerrar otras sesiones'}
                  </button>
                </div>
              )}
              <p className="mt-3 text-[11px] text-[var(--text-secondary)]">Quitar un registro solo borra su entrada informativa. Para desconectar otros equipos usá «Cerrar otras sesiones».</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
