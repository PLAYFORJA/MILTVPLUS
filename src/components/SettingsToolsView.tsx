import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, ClipboardCopy, Download, HardDrive, RefreshCw, ShieldCheck, Upload, Wifi, Wrench } from 'lucide-react';
import type { AccountState, AppearanceState, ControlsRegionState, PrivacyState } from '../types/tv';

interface SettingsToolsViewProps {
  account: AccountState; privacy: PrivacyState; appearance: AppearanceState; controls: ControlsRegionState;
  onUpdateAccount: (next: AccountState) => void; onUpdatePrivacy: (next: PrivacyState) => void;
  onUpdateAppearance: (next: AppearanceState) => void; onUpdateControls: (next: ControlsRegionState) => void;
  onBack: () => void;
}
type BackupPayload = {
  product: 'MILTVPLUS'; schemaVersion: 1; exportedAt: string;
  settings: {
    account: Pick<AccountState, 'username' | 'email' | 'profiles' | 'activeProfileId'>;
    privacy: PrivacyState; appearance: AppearanceState; controls: ControlsRegionState;
  };
};
const safeProfiles = (value: unknown): AccountState['profiles'] => {
  if (!Array.isArray(value) || value.length === 0) throw new Error('La copia no contiene perfiles válidos.');
  return value.map((profile) => {
    if (!profile || typeof profile !== 'object') throw new Error('Hay un perfil inválido en la copia.');
    const item = profile as Record<string, unknown>;
    if (typeof item.id !== 'string' || typeof item.name !== 'string' || typeof item.email !== 'string') throw new Error('Los perfiles deben incluir identificador, nombre y correo válidos.');
    return { id: item.id.slice(0, 80), name: item.name.slice(0, 60), email: item.email.slice(0, 254), isKids: item.isKids === true };
  });
};

export const SettingsToolsView: React.FC<SettingsToolsViewProps> = ({
  account, privacy, appearance, controls, onUpdateAccount, onUpdatePrivacy, onUpdateAppearance, onUpdateControls, onBack,
}) => {
  const [online, setOnline] = useState(navigator.onLine);
  const [swStatus, setSwStatus] = useState('Consultando…');
  const [storageStatus, setStorageStatus] = useState('Consultando…');
  const [cacheCount, setCacheCount] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [diagnostics, setDiagnostics] = useState<Record<string, string>>({});
  const backup = useMemo<BackupPayload>(() => ({
    product: 'MILTVPLUS', schemaVersion: 1, exportedAt: new Date().toISOString(),
    settings: {
      account: { username: account.username, email: account.email, profiles: account.profiles, activeProfileId: account.activeProfileId },
      privacy, appearance, controls,
    },
  }), [account, privacy, appearance, controls]);

  const refreshDiagnostics = useCallback(async () => {
    setBusy(true); setError(null); setStatus(null);
    const next: Record<string, string> = {
      'Conexión': navigator.onLine ? 'Conectado' : 'Sin conexión',
      'Navegador': navigator.userAgent,
      'Pantalla': `${window.screen.width} × ${window.screen.height}`,
      'Idioma del navegador': navigator.language,
      'Zona horaria': Intl.DateTimeFormat().resolvedOptions().timeZone,
      'Service Worker': 'No disponible',
      'Almacenamiento': 'No disponible',
      'Notificaciones': typeof Notification === 'undefined' ? 'No compatible' : Notification.permission,
      'Fullscreen': document.fullscreenEnabled ? 'Disponible' : 'No disponible',
      'Media Session': 'mediaSession' in navigator ? 'Disponible' : 'No disponible',
    };
    try {
      if ('serviceWorker' in navigator) {
        const registrations = await navigator.serviceWorker.getRegistrations();
        next['Service Worker'] = registrations.length ? `${registrations.length} registro(s) activo(s)` : 'Sin registro';
      }
      if (navigator.storage?.estimate) {
        const estimate = await navigator.storage.estimate();
        const used = estimate.usage || 0; const quota = estimate.quota || 0;
        next['Almacenamiento'] = `${(used / 1048576).toFixed(1)} MB usados / ${(quota / 1048576).toFixed(1)} MB de cuota`;
        setStorageStatus(next['Almacenamiento']);
      } else setStorageStatus('El navegador no expone la cuota.');
      if ('caches' in window) {
        const names = await caches.keys();
        const own = names.filter((name) => /workbox|miltvplus/i.test(name));
        setCacheCount(own.length); next['Cachés PWA'] = `${own.length} caché(s) detectada(s)`;
      } else next['Cachés PWA'] = 'API no disponible';
      setSwStatus(next['Service Worker']); setDiagnostics(next);
      setStatus('Diagnóstico actualizado con capacidades reales de este dispositivo.');
    } catch {
      setDiagnostics(next); setError('El diagnóstico se completó parcialmente; el navegador bloqueó alguna consulta.');
    } finally { setBusy(false); }
  }, []);

  useEffect(() => {
    const onOnline = () => setOnline(true); const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline); window.addEventListener('offline', onOffline);
    void refreshDiagnostics();
    return () => { window.removeEventListener('online', onOnline); window.removeEventListener('offline', onOffline); };
  }, [refreshDiagnostics]);

  const exportBackup = () => {
    try {
      const blob = new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const anchor = document.createElement('a');
      anchor.href = url; anchor.download = `miltvplus-ajustes-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor); anchor.click(); anchor.remove(); URL.revokeObjectURL(url);
      setError(null); setStatus('Copia de ajustes descargada. Guardala en un lugar seguro.');
    } catch { setError('No se pudo generar la copia de seguridad.'); }
  };

  const importBackup = async (file?: File) => {
    if (!file) return;
    setError(null); setStatus(null);
    try {
      if (file.size > 1024 * 1024) throw new Error('El archivo supera el límite de 1 MB.');
      const parsed = JSON.parse(await file.text()) as Partial<BackupPayload>;
      if (parsed.product !== 'MILTVPLUS' || parsed.schemaVersion !== 1 || !parsed.settings) throw new Error('El archivo no es una copia compatible de MILTVPLUS.');
      const data = parsed.settings as BackupPayload['settings'];
      if (!data.account || !data.privacy || !data.appearance || !data.controls) throw new Error('La copia está incompleta.');
      const profiles = safeProfiles(data.account.profiles);
      if (!profiles.some((profile) => profile.id === data.account.activeProfileId)) throw new Error('El perfil activo no existe dentro de la copia.');
      if (!['azul-neon', 'morado', 'oscuro'].includes(data.appearance.theme) || !['auto', 'light', 'dark'].includes(data.appearance.screenMode) || !['normal', 'large', 'xlarge'].includes(data.appearance.fontSize)) throw new Error('La configuración visual contiene valores no permitidos.');
      if (!['Español', 'English', 'Português'].includes(data.controls.language) || typeof data.controls.country !== 'string' || typeof data.controls.timezone !== 'string') throw new Error('La región o el idioma de la copia no son válidos.');
      onUpdateAccount({
        ...account,
        username: String(data.account.username || profiles.find((p) => p.id === data.account.activeProfileId)?.name || 'Usuario').slice(0, 60),
        email: String(data.account.email || '').slice(0, 254), profiles, activeProfileId: data.account.activeProfileId,
      });
      onUpdatePrivacy({
        twoFactorEnabled: privacy.twoFactorEnabled, parentalLockEnabled: privacy.parentalLockEnabled,
        cookiesAccepted: data.privacy.cookiesAccepted === true, dataAnalyticsEnabled: data.privacy.dataAnalyticsEnabled === true,
      });
      onUpdateAppearance({
        theme: data.appearance.theme, screenMode: data.appearance.screenMode, fontSize: data.appearance.fontSize,
        visualEffects: data.appearance.visualEffects === true,
      });
      onUpdateControls({
        ...controls, remoteNavigationHints: data.controls.remoteNavigationHints === true,
        autoPlayOnSelect: data.controls.autoPlayOnSelect === true, language: data.controls.language,
        country: data.controls.country.slice(0, 80), timezone: data.controls.timezone.slice(0, 80),
      });
      setStatus('Ajustes importados. Se conservaron la sesión, el PIN parental y la verificación MFA actuales por seguridad.');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo importar la copia.'); }
  };

  const clearPwaCache = async () => {
    if (!('caches' in window)) { setError('Este navegador no permite administrar cachés.'); return; }
    setBusy(true); setError(null); setStatus(null);
    try {
      const names = await caches.keys(); const targets = names.filter((name) => /workbox|miltvplus/i.test(name));
      const results = await Promise.all(targets.map((name) => caches.delete(name)));
      setStatus(`Se eliminaron ${results.filter(Boolean).length} caché(s) de la aplicación. El contenido se descargará nuevamente al navegar.`);
      await refreshDiagnostics();
    } catch { setError('No se pudo limpiar la caché de la aplicación.'); }
    finally { setBusy(false); }
  };

  const checkUpdates = async () => {
    setBusy(true); setError(null); setStatus(null);
    try {
      if (!('serviceWorker' in navigator)) throw new Error('Este entorno no admite actualizaciones PWA automáticas.');
      const registration = await navigator.serviceWorker.getRegistration();
      if (!registration) throw new Error('No hay un Service Worker registrado en esta instalación.');
      await registration.update();
      setStatus(registration.waiting ? 'Hay una actualización descargada. Recargá la aplicación para aplicarla.' : 'Se consultó el servidor. Si existe una nueva versión, el Service Worker la descargará en segundo plano.');
      await refreshDiagnostics();
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'No se pudo consultar actualizaciones.'); }
    finally { setBusy(false); }
  };

  const copyDiagnostics = async () => {
    const report = Object.entries({ ...diagnostics, 'Estado actual': online ? 'En línea' : 'Sin conexión' }).map(([key, value]) => `${key}: ${value}`).join('\n');
    try { await navigator.clipboard.writeText(report); setStatus('Informe técnico copiado al portapapeles.'); setError(null); }
    catch { setError('El navegador bloqueó el portapapeles. Podés seleccionar y copiar los datos del informe.'); }
  };

  return (
    <div className="pb-20 md:pb-6"><div className="miltv-panel space-y-5 rounded-3xl p-6 sm:p-8">
      <div className="flex items-center gap-4">
        <button type="button" onClick={onBack} aria-label="Volver a Configuración" className="tv-focus flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-white hover:bg-white/10"><ArrowLeft className="h-5 w-5" /></button>
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-[var(--accent-cyan)]"><Wrench className="h-6 w-6" /></div>
        <div><h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">Herramientas del sistema</h1><p className="text-xs text-[var(--text-secondary)]">Diagnóstico, mantenimiento y copias de ajustes</p></div>
      </div>
      {error && <p role="alert" className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-300">{error}</p>}
      {status && <p role="status" className="rounded-xl border border-[var(--border-neon)] bg-[var(--accent)]/10 px-4 py-3 text-xs text-[var(--accent-cyan)]">{status}</p>}
      <section className="miltv-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center gap-3"><Wifi className="h-5 w-5 text-[var(--accent-cyan)]" /><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Estado y diagnóstico</h2><p className="text-xs text-[var(--text-secondary)]">Información detectada directamente en este equipo.</p></div><span className={online ? 'ml-auto text-xs font-bold text-emerald-300' : 'ml-auto text-xs font-bold text-amber-300'}>{online ? 'EN LÍNEA' : 'SIN CONEXIÓN'}</span></div>
        <div className="grid gap-2 sm:grid-cols-2">{Object.entries(diagnostics).map(([key, value]) => <div key={key} className="rounded-xl border border-[var(--border-subtle)] bg-black/15 p-3"><div className="text-[10px] uppercase tracking-wide text-[var(--text-secondary)]">{key}</div><div className="mt-1 break-words text-xs text-[var(--text-primary)]">{value}</div></div>)}</div>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void refreshDiagnostics()} className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> Actualizar diagnóstico</button><button type="button" disabled={!Object.keys(diagnostics).length} onClick={() => void copyDiagnostics()} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-4 py-2 text-xs font-semibold text-[var(--accent-cyan)] disabled:opacity-50"><ClipboardCopy className="h-3.5 w-3.5" /> Copiar informe</button></div>
      </section>
      <section className="miltv-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center gap-3"><ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" /><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Mantenimiento de la aplicación</h2><p className="text-xs text-[var(--text-secondary)]">Acciones disponibles según las APIs que soporte este dispositivo.</p></div></div>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={busy} onClick={() => void checkUpdates()} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-4 py-2 text-xs font-semibold text-white disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> Buscar actualizaciones</button><button type="button" disabled={busy || cacheCount === 0} onClick={() => void clearPwaCache()} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-amber-400/40 px-4 py-2 text-xs font-semibold text-amber-200 disabled:opacity-50"><HardDrive className="h-3.5 w-3.5" /> Limpiar caché PWA</button></div>
        <p className="text-[11px] text-[var(--text-secondary)]">Service Worker: {swStatus}. Almacenamiento: {storageStatus}. Limpiar caché puede requerir descargar recursos nuevamente.</p>
      </section>
      <section className="miltv-card space-y-3 rounded-2xl p-5">
        <div className="flex items-center gap-3"><Download className="h-5 w-5 text-[var(--accent-cyan)]" /><div><h2 className="text-sm font-bold text-[var(--text-primary)]">Copia de seguridad de ajustes</h2><p className="text-xs text-[var(--text-secondary)]">Exportá o restaurá preferencias visuales, región, perfiles y privacidad no sensible.</p></div></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={exportBackup} className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"><Download className="h-3.5 w-3.5" /> Exportar ajustes</button><label className="tv-focus inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[var(--border-neon)] px-4 py-2 text-xs font-semibold text-[var(--accent-cyan)]"><Upload className="h-3.5 w-3.5" /> Importar ajustes<input type="file" accept="application/json,.json" className="sr-only" onChange={(event) => { void importBackup(event.target.files?.[0]); event.currentTarget.value = ''; }} /></label></div>
        <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">Por seguridad, la copia no contiene contraseñas, PIN parental, tokens, sesiones ni claves privadas. La importación conserva la sesión y los factores MFA existentes.</p>
      </section>
      <div className="flex items-start gap-2 rounded-xl border border-[var(--border-subtle)] p-3 text-[11px] text-[var(--text-secondary)]"><CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cyan)]" /> Las acciones se ejecutan en este dispositivo. Las funciones que dependen del servidor o de permisos del navegador se informan como no disponibles, sin simular resultados.</div>
    </div></div>
  );
};
