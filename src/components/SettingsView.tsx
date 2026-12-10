import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bell,
  PlayCircle,
  MonitorSmartphone,
  Ban,
  Check,
  ChevronRight,
  Cookie,
  Database,
  Eye,
  Globe,
  History,
  Info,
  KeyRound,
  Lock,
  LogOut,
  Monitor,
  Moon,
  Pencil,
  RefreshCw,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Sun,
  Tv,
  User,
  Users,
} from 'lucide-react';
import {
  isSupabaseConfigured,
  signInWithSupabase,
  signOutSupabase,
  signUpWithSupabase,
  updatePasswordSupabase,
  setParentalPinSupabase,
  setParentalLockEnabledSupabase,
} from '../lib/supabase';
import { fetchTmdbCatalog } from '../services/tmdbService';
import {
  AccountState,
  AppearanceState,
  AppTheme,
  Channel,
  ControlsRegionState,
  FontSizeMode,
  PrivacyState,
  ScreenMode,
  SettingsSubView,
  WatchHistoryEntry,
} from '../types/tv';
import { parseM3uPlaylist } from '../utils/m3uParser';
import { PWAInstallButton } from './PWAInstallButton';
import { SettingsExtendedViews } from './SettingsExtendedViews';

interface SettingsViewProps {
  subView: SettingsSubView;
  onChangeSubView: (view: SettingsSubView) => void;
  account: AccountState;
  onUpdateAccount: (next: AccountState) => void;
  onAuthSessionChanged: () => void;
  privacy: PrivacyState;
  onUpdatePrivacy: (next: PrivacyState) => void;
  appearance: AppearanceState;
  onUpdateAppearance: (next: AppearanceState) => void;
  controls: ControlsRegionState;
  onUpdateControls: (next: ControlsRegionState) => void;
  history: WatchHistoryEntry[];
  onClearHistory: () => void;
  onClearAllCache: () => void;
  onSyncChannels: (channels: Channel[]) => void;
  isAdultUnlocked: boolean;
  onToggleAdultLockSession: () => void;
}

const ToggleSwitch: React.FC<{
  checked: boolean;
  onChange: () => void;
  label: string;
}> = ({ checked, onChange, label }) => (
  <button
    type="button"
    role="switch"
    aria-checked={checked}
    aria-label={label}
    onClick={onChange}
    className={`tv-focus relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border transition-colors ${
      checked
        ? 'border-[var(--accent-cyan)] bg-[var(--accent)] shadow-[var(--glow-active)]'
        : 'border-slate-600 bg-slate-800'
    }`}
  >
    <span
      className={`inline-block h-5 w-5 transform rounded-full bg-white transition-transform ${
        checked ? 'translate-x-7' : 'translate-x-1'
      }`}
    />
  </button>
);

export const SettingsView: React.FC<SettingsViewProps> = ({
  subView,
  onChangeSubView,
  account,
  onUpdateAccount,
  onAuthSessionChanged,
  privacy,
  onUpdatePrivacy,
  appearance,
  onUpdateAppearance,
  controls,
  onUpdateControls,
  history,
  onClearHistory,
  onClearAllCache,
  onSyncChannels,
  isAdultUnlocked,
  onToggleAdultLockSession,
}) => {
  // Cuentas interactive states
  const [editingProfile, setEditingProfile] = useState(false);
  const [draftName, setDraftName] = useState(account.username);
  const [draftEmail, setDraftEmail] = useState(account.email);
  const [showPasswordBox, setShowPasswordBox] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordStatus, setPasswordStatus] = useState<string | null>(null);
  const [showProfilesBox, setShowProfilesBox] = useState(false);
  const [newProfileName, setNewProfileName] = useState('');

  // Supabase Auth form states
  const [showAuthForm, setShowAuthForm] = useState(false);
  const [authMode, setAuthMode] = useState<'login' | 'register'>('login');
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authUsername, setAuthUsername] = useState('');
  const [authMessage, setAuthMessage] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  // Privacidad interactive states
  const [activePrivacyPanel, setActivePrivacyPanel] = useState<
    null | 'data' | 'history' | 'block' | 'cookies'
  >('block');
  const [pinDraft, setPinDraft] = useState('');
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [pinUpdated, setPinUpdated] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [showDisablePinForm, setShowDisablePinForm] = useState(false);
  const [disablePinDraft, setDisablePinDraft] = useState('');
  const [disablePinError, setDisablePinError] = useState<string | null>(null);
  const [parentalLockError, setParentalLockError] = useState<string | null>(null);
  const [isCheckingDisablePin, setIsCheckingDisablePin] = useState(false);

  // Real Actualizaciones & Catalog Sync state
  const [isUpdatingApp, setIsUpdatingApp] = useState(false);
  const [updateProgress, setUpdateProgress] = useState(0);
  const [updateStepLabel, setUpdateStepLabel] = useState<string | null>(null);
  const [updateCheckedMsg, setUpdateCheckedMsg] = useState<string | null>(null);
  const [appVersionInfo, setAppVersionInfo] = useState<{
    version: string;
    buildDate: string;
    releaseNotes: string[];
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void fetch('/api/app/version')
      .then(async (response) => {
        if (!response.ok) throw new Error('No se pudo consultar la versión.');
        return response.json() as Promise<{ version: string; buildDate: string; releaseNotes: string[] }>;
      })
      .then((info) => {
        if (!cancelled) setAppVersionInfo(info);
      })
      .catch(() => {
        if (!cancelled) setAppVersionInfo(null);
      });
    return () => { cancelled = true; };
  }, []);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftName.trim()) return;
    onUpdateAccount({
      ...account,
      username: draftName.trim(),
      email: draftEmail.trim() || account.email,
    });
    setEditingProfile(false);
  };

  const handleSavePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      setPasswordStatus('La contraseña debe tener al menos 6 caracteres.');
      return;
    }
    const res = await updatePasswordSupabase(newPassword);
    if (res.error) {
      setPasswordStatus(res.error);
      return;
    }
    setPasswordStatus('Contraseña actualizada correctamente.');
    setNewPassword('');
    window.setTimeout(() => {
      setPasswordStatus(null);
      setShowPasswordBox(false);
    }, 1800);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authEmail.trim() || authPassword.length < 6) {
      setAuthMessage('Ingresa un correo válido y una contraseña de al menos 6 caracteres.');
      return;
    }
    setAuthLoading(true);
    setAuthMessage(null);

    if (authMode === 'login') {
      const res = await signInWithSupabase(authEmail.trim(), authPassword);
      setAuthLoading(false);
      if (res.error) {
        setAuthMessage(res.error);
        return;
      }
      setAuthMessage('Sesión iniciada y sincronizada con Supabase.');
      setShowAuthForm(false);
      setAuthPassword('');
      onAuthSessionChanged();
    } else {
      const res = await signUpWithSupabase(
        authEmail.trim(),
        authPassword,
        authUsername.trim() || authEmail.split('@')[0]
      );
      setAuthLoading(false);
      if (res.error) {
        setAuthMessage(res.error);
        return;
      }
      if (res.needsConfirmation) {
        setAuthMessage('Cuenta creada. Revisa tu correo para confirmar y luego inicia sesión.');
      } else {
        setAuthMessage('Registro completado y conectado con Supabase.');
        setShowAuthForm(false);
        onAuthSessionChanged();
      }
      setAuthPassword('');
    }
  };

  const handleAddProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProfileName.trim()) return;
    const id = `prof-${Date.now()}`;
    onUpdateAccount({
      ...account,
      profiles: [
        ...account.profiles,
        { id, name: newProfileName.trim(), email: account.email },
      ],
      activeProfileId: id,
    });
    setNewProfileName('');
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) {
      setPinError('El PIN debe tener exactamente 4 dígitos numéricos.');
      return;
    }
    setPinError(null);
    const result = await setParentalPinSupabase(pinDraft, currentPinDraft);
    if (result.error) {
      setPinError(result.error);
      return;
    }
    setPinDraft('');
    setCurrentPinDraft('');
    onToggleAdultLockSession();
    setPinUpdated(true);
    window.setTimeout(() => setPinUpdated(false), 2500);
  };

  const handleEnableParentalLock = async () => {
    setParentalLockError(null);
    const result = await setParentalLockEnabledSupabase(true);
    if (result.error) {
      setParentalLockError(result.error);
      return;
    }
    onUpdatePrivacy({ ...privacy, parentalLockEnabled: true });
    onToggleAdultLockSession();
  };

  const handleRequestParentalLockToggle = () => {
    if (privacy.parentalLockEnabled) {
      setShowDisablePinForm(true);
      setDisablePinError(null);
      setDisablePinDraft('');
      setParentalLockError(null);
      return;
    }
    void handleEnableParentalLock();
  };

  const handleConfirmDisableParentalLock = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(disablePinDraft) || isCheckingDisablePin) return;
    setIsCheckingDisablePin(true);
    setDisablePinError(null);
    try {
      const result = await setParentalLockEnabledSupabase(false, disablePinDraft);
      if (result.error) {
        setDisablePinError(result.error);
        setDisablePinDraft('');
        return;
      }
      onUpdatePrivacy({ ...privacy, parentalLockEnabled: false });
      onToggleAdultLockSession();
      setShowDisablePinForm(false);
      setDisablePinDraft('');
      setParentalLockError(null);
    } catch {
      setDisablePinError('No se pudo verificar el PIN. Intentá nuevamente.');
    } finally {
      setIsCheckingDisablePin(false);
    }
  };

  const handleRunRealUpdateSync = async () => {
    if (isUpdatingApp) return;
    setIsUpdatingApp(true);
    setUpdateProgress(12);
    setUpdateCheckedMsg(null);
    setUpdateStepLabel('Consultando versión del servidor (/api/app/version)...');

    let versionLabel = appVersionInfo?.version || '2.5.0';
    let versionStatus: 'ok' | 'error' = 'error';
    let m3uStatus: 'ok' | 'empty' | 'error' = 'error';
    let tmdbStatus: 'ok' | 'not_configured' | 'error' = 'error';
    let serviceWorkerStatus: 'updated' | 'not_available' | 'error' = 'not_available';
    let detectedChannelsCount = 0;
    let consultedTitlesCount = 0;

    try {
      const verRes = await fetch('/api/app/version');
      if (verRes.ok) {
        const verData = (await verRes.json()) as {
          version: string;
          buildDate: string;
          releaseNotes: string[];
        };
        versionLabel = verData.version;
        versionStatus = 'ok';
        setAppVersionInfo(verData);
      }

      setUpdateProgress(42);
      setUpdateStepLabel('Consultando señales IPTV en español (.m3u)...');
      try {
        const m3uRes = await fetch(
          `/api/iptv/playlist?url=${encodeURIComponent('https://iptv-org.github.io/iptv/languages/spa.m3u')}`
        );
        if (!m3uRes.ok) throw new Error(`HTTP ${m3uRes.status}`);
        const m3uText = await m3uRes.text();
        const parsed = parseM3uPlaylist(m3uText, 'Entretenimiento', 'Global').slice(0, 25);
        if (parsed.length === 0) {
          m3uStatus = 'empty';
        } else {
          onSyncChannels(parsed);
          detectedChannelsCount = parsed.length;
          m3uStatus = 'ok';
        }
      } catch {
        m3uStatus = 'error';
      }

      setUpdateProgress(75);
      setUpdateStepLabel('Consultando catálogo de películas y series con TMDB API...');
      try {
        const tmdbRes = await fetchTmdbCatalog('Todo');
        if (!tmdbRes.configured) {
          tmdbStatus = 'not_configured';
        } else {
          consultedTitlesCount = tmdbRes.items.length;
          tmdbStatus = 'ok';
        }
      } catch {
        tmdbStatus = 'error';
      }

      setUpdateProgress(92);
      setUpdateStepLabel('Verificando Service Worker PWA...');
      try {
        if ('serviceWorker' in navigator) {
          const reg = await navigator.serviceWorker.getRegistration();
          if (reg) {
            await reg.update();
            serviceWorkerStatus = 'updated';
          }
        }
      } catch {
        serviceWorkerStatus = 'error';
      }

      const nowTime = new Date().toLocaleTimeString('es-ES', {
        hour: '2-digit',
        minute: '2-digit',
      });
      const details = [
        versionStatus === 'ok' ? 'versión del servidor verificada' : 'versión del servidor no verificada',
        m3uStatus === 'ok'
          ? `${detectedChannelsCount} canales IPTV válidos encontrados`
          : m3uStatus === 'empty'
            ? 'la lista IPTV no devolvió canales válidos'
            : 'la lista IPTV no se pudo consultar',
        tmdbStatus === 'ok'
          ? `${consultedTitlesCount} títulos TMDB consultados`
          : tmdbStatus === 'not_configured'
            ? 'TMDB requiere el token privado del servidor'
            : 'TMDB no está disponible',
        serviceWorkerStatus === 'updated'
          ? 'PWA verificada'
          : serviceWorkerStatus === 'error'
            ? 'no se pudo verificar la PWA'
            : 'PWA no disponible en este entorno',
      ];
      const hasWarnings =
        versionStatus !== 'ok' || m3uStatus !== 'ok' || tmdbStatus !== 'ok' || serviceWorkerStatus !== 'updated';
      setUpdateProgress(100);
      setUpdateStepLabel(hasWarnings ? 'Verificación finalizada con avisos' : 'Verificación completada');
      setUpdateCheckedMsg(
        `v${versionLabel} · ${hasWarnings ? 'Resultado parcial' : 'Todo correcto'} (${nowTime}) · ${details.join(' · ')}.`
      );
    } catch {
      setUpdateStepLabel('No se pudo completar la verificación');
      setUpdateCheckedMsg(
        'No se pudo consultar la versión del servidor. Revisá la conexión y volvé a intentar.'
      );
    } finally {
      setIsUpdatingApp(false);
    }
  };

  const BackHeader: React.FC<{
    icon: React.ReactNode;
    title: string;
    subtitle: string;
  }> = ({ icon, title, subtitle }) => (
    <div className="mb-6 flex items-center gap-4">
      {subView !== 'menu' && (
        <button
          type="button"
          onClick={() => onChangeSubView('menu')}
          aria-label="Volver a Configuración"
          className="tv-focus flex h-10 w-10 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-white hover:bg-white/10"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
      )}
      <div className="flex items-center gap-3.5">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-[var(--accent-cyan)] shadow-[var(--glow-panel)]">
          {icon}
        </div>
        <div>
          <h1 className="font-display text-2xl font-bold text-[var(--text-primary)]">
            {title}
          </h1>
          <p className="text-xs text-[var(--text-secondary)]">{subtitle}</p>
        </div>
      </div>
    </div>
  );

  // 1. MAIN SETTINGS 3x2 GRID + ACTUALIZACIONES BAR
  if (subView === 'menu') {
    const cards: {
      id: SettingsSubView;
      title: string;
      desc: string;
      icon: React.ReactNode;
      highlighted?: boolean;
    }[] = [
      {
        id: 'cuentas',
        title: 'Cuentas',
        desc: 'Gestiona tu cuenta y perfiles',
        icon: <User className="h-9 w-9" />,
        highlighted: true,
      },
      {
        id: 'privacidad',
        title: 'Privacidad y Seguridad',
        desc: 'Protege tu información',
        icon: <Shield className="h-9 w-9" />,
      },
      {
        id: 'apariencia',
        title: 'Apariencia',
        desc: 'Tema, diseño y pantalla',
        icon: <Monitor className="h-9 w-9" />,
      },
      {
        id: 'controles',
        title: 'Controles y Preferencias',
        desc: 'Mando a distancia y control parental',
        icon: <Sliders className="h-9 w-9" />,
      },
      {
        id: 'idioma',
        title: 'Idioma y Región',
        desc: 'Idioma, país y zona horaria',
        icon: <Globe className="h-9 w-9" />,
      },
      {
        id: 'reproduccion',
        title: 'Reproducción',
        desc: 'Calidad, subtítulos y audio',
        icon: <PlayCircle className="h-9 w-9" />,
      },
      {
        id: 'notificaciones',
        title: 'Notificaciones',
        desc: 'Preferencias de avisos',
        icon: <Bell className="h-9 w-9" />,
      },
      {
        id: 'dispositivos',
        title: 'Dispositivos y Almacenamiento',
        desc: 'Equipos registrados y espacio',
        icon: <MonitorSmartphone className="h-9 w-9" />,
      },
      {
        id: 'actualizaciones',
        title: 'Actualizaciones',
        desc: 'Versiones y sincronización',
        icon: <RefreshCw className="h-9 w-9" />,
      },
      {
        id: 'acerca',
        title: 'Acerca de',
        desc: 'Información de la app',
        icon: <Info className="h-9 w-9" />,
      },
    ];

    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8">
          <BackHeader
            icon={<Settings className="h-6 w-6" />}
            title="Configuración"
            subtitle="Personaliza tu experiencia en MILTVPLUS"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {cards.map((card) => (
              <button
                key={card.id}
                type="button"
                onClick={() => onChangeSubView(card.id)}
                className={`tv-focus flex flex-col items-center justify-center rounded-2xl p-6 text-center transition-transform duration-150 hover:-translate-y-0.5 ${
                  card.highlighted
                    ? 'miltv-panel bg-gradient-to-b from-[var(--accent)]/40 to-[var(--bg-card)]'
                    : 'miltv-card'
                }`}
              >
                <div className="mb-3 text-[var(--accent-cyan)]">{card.icon}</div>
                <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                  {card.title}
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">{card.desc}</p>
              </button>
            ))}
          </div>

        </div>
      </div>
    );
  }

  if (subView === 'reproduccion' || subView === 'notificaciones' || subView === 'dispositivos') {
    return (
      <SettingsExtendedViews
        view={subView}
        isSignedIn={account.signedIn}
        autoPlayOnSelect={controls.autoPlayOnSelect}
        onAutoPlayChange={(enabled) => onUpdateControls({ ...controls, autoPlayOnSelect: enabled })}
        onBack={() => onChangeSubView('menu')}
      />
    );
  }

  // 2. SUBSCREEN: CUENTAS
  if (subView === 'cuentas') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8">
          <BackHeader
            icon={<User className="h-6 w-6" />}
            title="Cuentas"
            subtitle="Administra tu cuenta y perfiles"
          />

          {/* User Profile Hero Card */}
          <div className="miltv-panel mb-5 flex flex-col items-center gap-5 rounded-2xl p-5 sm:flex-row">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-[var(--accent-cyan)] bg-gradient-to-b from-[var(--accent)]/30 to-[#040B1A] shadow-[var(--glow-active)]">
              <User className="h-12 w-12 text-[var(--accent-cyan)]" />
            </div>

            {editingProfile ? (
              <form onSubmit={handleSaveProfile} className="flex-1 space-y-2.5 w-full">
                <input
                  type="text"
                  value={draftName}
                  onChange={(e) => setDraftName(e.target.value)}
                  placeholder="Nombre de usuario"
                  className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
                <input
                  type="email"
                  value={draftEmail}
                  onChange={(e) => setDraftEmail(e.target.value)}
                  placeholder="Correo electrónico"
                  className="w-full rounded-xl border border-[var(--border-neon)] bg-[#040B1A] px-3 py-2 text-sm text-white"
                />
                <div className="flex gap-2">
                  <button
                    type="submit"
                    className="rounded-xl miltv-active-btn px-4 py-1.5 text-xs font-semibold text-white"
                  >
                    Guardar cambios
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingProfile(false)}
                    className="rounded-xl border border-[var(--border-subtle)] px-4 py-1.5 text-xs text-slate-300"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            ) : (
              <div className="text-center sm:text-left">
                <div className="font-display text-lg font-bold text-[var(--text-primary)]">
                  Usuario: {account.username}
                </div>
                <div className="text-xs text-[var(--text-secondary)]">{account.email}</div>
                <button
                  type="button"
                  onClick={() => {
                    setDraftName(account.username);
                    setDraftEmail(account.email);
                    setEditingProfile(true);
                  }}
                  className="tv-focus mt-3 inline-flex items-center gap-2 rounded-full border border-[var(--border-neon)] bg-white/5 px-4 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>Editar perfil</span>
                </button>
              </div>
            )}
          </div>

          <div className="space-y-3">
            {/* Cuenta en la Nube (Supabase Auth) */}
            <div className="miltv-card rounded-2xl">
              <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3.5">
                  <Database className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-semibold text-[var(--text-primary)]">
                      Sincronización en la Nube (Supabase)
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {account.authUserId
                        ? `Conectado como ${account.email}`
                        : isSupabaseConfigured
                          ? 'Inicia sesión o regístrate para sincronizar favoritos, historial y PIN.'
                          : 'Modo local activo (configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env para activar la nube).'}
                    </div>
                  </div>
                </div>
                {!account.authUserId && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowAuthForm((v) => !v);
                      setAuthMessage(null);
                    }}
                    className="tv-focus rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
                  >
                    {showAuthForm ? 'Ocultar' : 'Iniciar sesión / Registrarse'}
                  </button>
                )}
              </div>

              {showAuthForm && !account.authUserId && (
                <form
                  onSubmit={handleAuthSubmit}
                  className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3"
                >
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('login');
                        setAuthMessage(null);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        authMode === 'login'
                          ? 'miltv-active-btn text-white'
                          : 'border border-[var(--border-subtle)] text-slate-300'
                      }`}
                    >
                      Iniciar sesión
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthMode('register');
                        setAuthMessage(null);
                      }}
                      className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${
                        authMode === 'register'
                          ? 'miltv-active-btn text-white'
                          : 'border border-[var(--border-subtle)] text-slate-300'
                      }`}
                    >
                      Crear cuenta
                    </button>
                  </div>

                  {authMode === 'register' && (
                    <input
                      type="text"
                      value={authUsername}
                      onChange={(e) => setAuthUsername(e.target.value)}
                      placeholder="Nombre de usuario"
                      className="w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                  )}

                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                    <input
                      type="email"
                      value={authEmail}
                      onChange={(e) => setAuthEmail(e.target.value)}
                      placeholder="Correo electrónico"
                      required
                      className="rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                    <input
                      type="password"
                      value={authPassword}
                      onChange={(e) => setAuthPassword(e.target.value)}
                      placeholder="Contraseña (mín. 6 caracteres)"
                      required
                      className="rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
                    >
                      {authLoading
                        ? 'Procesando...'
                        : authMode === 'login'
                          ? 'Entrar con Supabase'
                          : 'Registrarme en Supabase'}
                    </button>
                    {authMessage && (
                      <p className="text-xs font-medium text-[var(--accent-cyan)]">{authMessage}</p>
                    )}
                  </div>
                </form>
              )}
            </div>

            {/* Cambiar contraseña */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() => {
                  setShowPasswordBox((v) => !v);
                  setPasswordStatus(null);
                }}
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <KeyRound className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Cambiar contraseña
                  </span>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>

              {showPasswordBox && (
                <form
                  onSubmit={handleSavePassword}
                  className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-2.5"
                >
                  <div className="flex flex-wrap items-center gap-3">
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      placeholder="Nueva contraseña (mín. 6 caracteres)"
                      className="flex-1 min-w-[200px] rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
                    >
                      Actualizar
                    </button>
                  </div>
                  {passwordStatus && (
                    <p className="text-xs font-medium text-[var(--accent-cyan)]">
                      {passwordStatus}
                    </p>
                  )}
                </form>
              )}
            </div>

            {/* Administrar perfiles */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() => setShowProfilesBox((v) => !v)}
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Users className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    Administrar perfiles
                  </span>
                </div>
                <div className="flex items-center gap-2 text-xs text-[var(--text-secondary)]">
                  <span>
                    {account.profiles.length}{' '}
                    {account.profiles.length === 1 ? 'perfil' : 'perfiles'}
                  </span>
                  <ChevronRight className="h-5 w-5" />
                </div>
              </button>

              {showProfilesBox && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="flex flex-wrap gap-2">
                    {account.profiles.map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() =>
                          onUpdateAccount({
                            ...account,
                            activeProfileId: p.id,
                            username: p.name,
                          })
                        }
                        className={`rounded-xl px-3.5 py-2 text-xs font-semibold ${
                          account.activeProfileId === p.id
                            ? 'miltv-active-btn text-white'
                            : 'border border-[var(--border-subtle)] text-slate-300'
                        }`}
                      >
                        {p.name}
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleAddProfile} className="flex gap-2">
                    <input
                      type="text"
                      value={newProfileName}
                      onChange={(e) => setNewProfileName(e.target.value)}
                      placeholder="Nuevo perfil (ej. Sala TV)"
                      className="flex-1 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-xs text-white"
                    />
                    <button
                      type="submit"
                      className="rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
                    >
                      Añadir
                    </button>
                  </form>
                </div>
              )}
            </div>

            {/* Cerrar sesión */}
            <button
              type="button"
              onClick={async () => {
                if (account.signedIn) {
                  try {
                    await signOutSupabase();
                    onUpdateAccount({
                      ...account,
                      authUserId: null,
                      signedIn: false,
                    });
                    setAuthMessage('Sesión cerrada correctamente.');
                    if (isSupabaseConfigured) setShowAuthForm(true);
                    onAuthSessionChanged();
                  } catch {
                    setAuthMessage('No se pudo cerrar la sesión. Inténtalo nuevamente.');
                  }
                } else {
                  // Opening the login form must never simulate an authenticated session.
                  if (isSupabaseConfigured) {
                    setAuthMode('login');
                    setShowAuthForm(true);
                  } else {
                    setAuthMessage('Configura Supabase para iniciar sesión.');
                  }
                }
              }}
              className="tv-focus miltv-card flex w-full items-center justify-between rounded-2xl px-5 py-4 text-left"
            >
              <div className="flex items-center gap-3.5">
                <LogOut className="h-5 w-5 text-[var(--accent-cyan)]" />
                <div>
                  <span className="text-sm font-semibold text-[var(--text-primary)]">
                    {account.signedIn ? 'Cerrar sesión' : 'Iniciar sesión nuevamente'}
                  </span>
                  {!account.signedIn && (
                    <p className="text-[11px] text-amber-300">
                      Sesión cerrada. Pulsa para reactivar tu perfil o conectarte con Supabase.
                    </p>
                  )}
                </div>
              </div>
              <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // 3. SUBSCREEN: PRIVACIDAD Y SEGURIDAD
  if (subView === 'privacidad') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8">
          <BackHeader
            icon={<Shield className="h-6 w-6" />}
            title="Privacidad y Seguridad"
            subtitle="Controla tu privacidad y protege tu cuenta"
          />

          <div className="space-y-3">
            {/* Estado de MFA real: no marcar como activo hasta implementar enrollment y challenge */}
            <div className="miltv-panel flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
              <div className="flex items-center gap-3.5">
                <ShieldCheck className="h-6 w-6 text-[var(--accent-cyan)]" />
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    Verificación en dos pasos
                  </div>
                  <div className="text-xs text-[var(--text-secondary)]">
                    La autenticación MFA real todavía no está implementada; no se muestra como activa.
                  </div>
                </div>
              </div>
              <span className="shrink-0 rounded-full border border-[var(--border-subtle)] px-3 py-1 text-[10px] font-semibold text-[var(--text-secondary)]">
                Pendiente
              </span>
            </div>

            {/* Privacidad de datos */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'data' ? null : 'data'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Eye className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Privacidad de datos
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Gestiona el uso de tus datos
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'data' && (
                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-3.5 text-xs">
                  <span className="text-[var(--text-secondary)]">
                    No se recopilan ni envían métricas de reproducción en esta versión.
                  </span>
                  <span className="shrink-0 rounded-full border border-[var(--border-subtle)] px-3 py-1 font-semibold text-[var(--text-secondary)]">
                    Desactivado
                  </span>
                </div>
              )}
            </div>

            {/* Historial de actividad */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'history' ? null : 'history'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <History className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Historial de actividad
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Revisa tu actividad reciente ({history.length} reproducciones)
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'history' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-2.5">
                  {history.length === 0 ? (
                    <p className="text-xs text-[var(--text-secondary)]">
                      No hay actividad reciente registrada.
                    </p>
                  ) : (
                    <>
                      <ul className="space-y-1.5 max-h-36 overflow-y-auto text-xs">
                        {history.slice(0, 8).map((item, idx) => (
                          <li
                            key={`${item.channelId}-${idx}`}
                            className="flex items-center justify-between text-slate-200"
                          >
                            <span>{item.channelName}</span>
                            <span className="font-mono text-[11px] text-slate-400">
                              {new Date(item.watchedAt).toLocaleTimeString('es-ES', {
                                hour: '2-digit',
                                minute: '2-digit',
                              })}
                            </span>
                          </li>
                        ))}
                      </ul>
                      <button
                        type="button"
                        onClick={onClearHistory}
                        className="rounded-lg border border-red-500/40 px-3 py-1.5 text-xs font-semibold text-red-300 hover:bg-red-500/10"
                      >
                        Limpiar historial
                      </button>
                    </>
                  )}
                </div>
              )}
            </div>

            {/* Bloqueo de contenido (PIN +18) */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'block' ? null : 'block'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Ban className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Bloqueo de contenido
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      {privacy.parentalLockEnabled
                        ? 'Protección activa con PIN de 4 dígitos para Zona Privada (+18)'
                        : 'Protección parental desactivada'}
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'block' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-[var(--text-primary)]">
                      Exigir PIN para acceder a Zona Privada (+18)
                    </span>
                    <ToggleSwitch
                      checked={privacy.parentalLockEnabled}
                      onChange={handleRequestParentalLockToggle}
                      label="Bloqueo de contenido +18"
                    />
                  </div>
                  {showDisablePinForm && privacy.parentalLockEnabled && (
                    <form onSubmit={handleConfirmDisableParentalLock} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                      <p className="text-xs text-amber-200">Confirmá tu PIN actual para desactivar la protección +18.</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="password" inputMode="numeric" maxLength={4} value={disablePinDraft} onChange={(e) => { setDisablePinDraft(e.target.value.replace(/\D/g, '').slice(0, 4)); setDisablePinError(null); }} placeholder="PIN actual" className="w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]" />
                        <button type="submit" disabled={!account.signedIn || disablePinDraft.length !== 4 || isCheckingDisablePin} className="rounded-xl miltv-active-btn px-3.5 py-1.5 text-xs font-semibold text-white">{isCheckingDisablePin ? 'Verificando…' : 'Confirmar y desactivar'}</button>
                        <button type="button" onClick={() => { setShowDisablePinForm(false); setDisablePinDraft(''); setDisablePinError(null); }} className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">Cancelar</button>
                      </div>
                      {disablePinError && <p className="text-xs font-medium text-rose-400">{disablePinError}</p>}
                    </form>
                  )}
                  {parentalLockError && <p className="text-xs font-medium text-rose-400">{parentalLockError}</p>}
                  <form onSubmit={handleSavePin} className="space-y-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={currentPinDraft}
                        onChange={(e) => {
                          setCurrentPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="PIN actual (si ya existe)"
                        aria-label="PIN parental actual, necesario para cambiarlo"
                        className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <input
                        type="password"
                        inputMode="numeric"
                        maxLength={4}
                        value={pinDraft}
                        onChange={(e) => {
                          setPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="Nuevo PIN (4 dígitos)"
                        className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={!account.signedIn || pinDraft.length !== 4}
                        className="rounded-xl miltv-active-btn px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        {pinUpdated ? 'PIN guardado' : 'Guardar PIN'}
                      </button>
                      {!account.signedIn && (
                        <p className="w-full text-xs text-amber-300">Iniciá sesión para configurar y guardar el PIN parental en tu cuenta.</p>
                      )}
                      {isAdultUnlocked && (
                        <button
                          type="button"
                          onClick={onToggleAdultLockSession}
                          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-primary)]"
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Bloquear sesión +18</span>
                        </button>
                      )}
                    </div>
                    {pinError && (
                      <p className="text-xs font-medium text-rose-400">{pinError}</p>
                    )}
                    {pinUpdated && (
                      <p className="text-xs font-medium text-emerald-400">
                        PIN de 4 dígitos actualizado y guardado en tu configuración.
                      </p>
                    )}
                  </form>
                </div>
              )}
            </div>

            {/* Cookies y almacenamiento */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'cookies' ? null : 'cookies'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Cookie className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Cookies y almacenamiento
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Administra tus cookies
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'cookies' && (
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--border-subtle)] px-5 py-3.5 text-xs">
                  <span className="text-[var(--text-secondary)]">
                    Preferencias guardadas en caché local PWA y listas M3U.
                  </span>
                  <button
                    type="button"
                    onClick={onClearAllCache}
                    className="rounded-lg border border-amber-400/50 px-3 py-1.5 font-semibold text-amber-300 hover:bg-amber-500/10"
                  >
                    Restablecer caché local
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. SUBSCREEN: APARIENCIA
  if (subView === 'apariencia') {
    const themeOptions: {
      id: AppTheme;
      label: string;
      previewBg: string;
      previewAccent: string;
    }[] = [
      {
        id: 'azul-neon',
        label: 'Azul Neon',
        previewBg: 'linear-gradient(135deg, #040B1A 0%, #0d2b6b 100%)',
        previewAccent: '#00A3FF',
      },
      {
        id: 'morado',
        label: 'Morado',
        previewBg: 'linear-gradient(135deg, #090418 0%, #581c87 100%)',
        previewAccent: '#A855F7',
      },
      {
        id: 'oscuro',
        label: 'Oscuro',
        previewBg: 'linear-gradient(135deg, #07090e 0%, #451a03 100%)',
        previewAccent: '#F59E0B',
      },
    ];

    const screenModes: { id: ScreenMode; label: string; icon: React.ReactNode }[] = [
      { id: 'auto', label: 'Automático', icon: <Monitor className="h-4 w-4" /> },
      { id: 'light', label: 'Claro', icon: <Sun className="h-4 w-4" /> },
      { id: 'dark', label: 'Oscuro', icon: <Moon className="h-4 w-4" /> },
    ];

    const fontSizes: { id: FontSizeMode; label: string; sampleClass: string }[] = [
      { id: 'normal', label: 'Normal', sampleClass: 'text-xs' },
      { id: 'large', label: 'Grande', sampleClass: 'text-sm' },
      { id: 'xlarge', label: 'Extra Grande', sampleClass: 'text-base' },
    ];

    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-6">
          <BackHeader
            icon={<Monitor className="h-6 w-6" />}
            title="Apariencia"
            subtitle="Personaliza el diseño de MILTVPLUS"
          />

          {/* Tema de la aplicación */}
          <div>
            <h2 className="mb-3 text-sm font-bold text-[var(--text-primary)]">
              Tema de la aplicación
            </h2>
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
              {themeOptions.map((opt) => {
                const selected = appearance.theme === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onUpdateAppearance({ ...appearance, theme: opt.id })}
                    style={{
                      borderColor: selected ? opt.previewAccent : undefined,
                    }}
                    className={`tv-focus relative overflow-hidden rounded-2xl border p-2.5 text-center transition ${
                      selected
                        ? 'miltv-panel'
                        : 'miltv-card opacity-85 hover:opacity-100'
                    }`}
                  >
                    <div
                      style={{ background: opt.previewBg }}
                      className="relative mb-2.5 flex h-16 items-center justify-center rounded-xl border border-white/15"
                    >
                      <div
                        style={{ backgroundColor: opt.previewAccent }}
                        className="h-4 w-16 rounded-full opacity-90"
                      />
                      {selected && (
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#040B1A]">
                          <Check className="h-3.5 w-3.5 stroke-[3]" />
                        </span>
                      )}
                    </div>
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {opt.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Modo de pantalla */}
          <div>
            <h2 className="mb-2.5 text-sm font-bold text-[var(--text-primary)]">
              Modo de pantalla
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {screenModes.map((mode) => {
                const active = appearance.screenMode === mode.id;
                return (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({ ...appearance, screenMode: mode.id })
                    }
                    className={`tv-focus flex items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-semibold transition ${
                      active
                        ? 'miltv-active-btn text-white'
                        : 'miltv-card text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    {mode.icon}
                    <span>{mode.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Tamaño de fuente */}
          <div>
            <h2 className="mb-2.5 text-sm font-bold text-[var(--text-primary)]">
              Tamaño de fuente
            </h2>
            <div className="grid grid-cols-3 gap-2.5">
              {fontSizes.map((fs) => {
                const active = appearance.fontSize === fs.id;
                return (
                  <button
                    key={fs.id}
                    type="button"
                    onClick={() =>
                      onUpdateAppearance({ ...appearance, fontSize: fs.id })
                    }
                    className={`tv-focus flex items-center justify-center gap-2 rounded-xl py-2.5 font-semibold transition ${
                      fs.sampleClass
                    } ${
                      active
                        ? 'miltv-active-btn text-white'
                        : 'miltv-card text-[var(--text-secondary)] hover:text-white'
                    }`}
                  >
                    <span>Aa {fs.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Efectos visuales */}
          <div className="miltv-card flex items-center justify-between gap-4 rounded-2xl px-5 py-4">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Efectos visuales
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Activar animaciones y efectos de brillo neón
              </div>
            </div>
            <ToggleSwitch
              checked={appearance.visualEffects}
              onChange={() =>
                onUpdateAppearance({
                  ...appearance,
                  visualEffects: !appearance.visualEffects,
                })
              }
              label="Efectos visuales"
            />
          </div>
        </div>
      </div>
    );
  }

  // 5. SUBSCREEN: CONTROLES
  if (subView === 'controles') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <BackHeader
            icon={<Sliders className="h-6 w-6" />}
            title="Controles y Preferencias"
            subtitle="Preferencias de mando a distancia y control parental"
          />

                            {showDisablePinForm && privacy.parentalLockEnabled && (
                    <form onSubmit={handleConfirmDisableParentalLock} className="rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 space-y-2">
                      <p className="text-xs text-amber-200">Confirmá tu PIN actual para desactivar la protección +18.</p>
                      <div className="flex flex-wrap items-center gap-2">
                        <input type="password" inputMode="numeric" maxLength={4} value={disablePinDraft} onChange={(e) => { setDisablePinDraft(e.target.value.replace(/\D/g, '').slice(0, 4)); setDisablePinError(null); }} placeholder="PIN actual" className="w-36 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]" />
                        <button type="submit" disabled={!account.signedIn || disablePinDraft.length !== 4 || isCheckingDisablePin} className="rounded-xl miltv-active-btn px-3.5 py-1.5 text-xs font-semibold text-white">{isCheckingDisablePin ? 'Verificando…' : 'Confirmar y desactivar'}</button>
                        <button type="button" onClick={() => { setShowDisablePinForm(false); setDisablePinDraft(''); setDisablePinError(null); }} className="rounded-xl border border-[var(--border-subtle)] px-3 py-1.5 text-xs text-[var(--text-secondary)]">Cancelar</button>
                      </div>
                      {disablePinError && <p className="text-xs font-medium text-rose-400">{disablePinError}</p>}
                    </form>
                  )}
                  {parentalLockError && <p className="text-xs font-medium text-rose-400">{parentalLockError}</p>}
<div className="miltv-card flex items-center justify-between rounded-2xl px-5 py-4">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Control parental (+18) con PIN
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                El PIN se verifica en el servidor y nunca se muestra en pantalla.
              </div>
            </div>
            <ToggleSwitch
              checked={privacy.parentalLockEnabled}
              onChange={handleRequestParentalLockToggle}
              label="Control parental"
            />
          </div>

          <div className="miltv-card flex items-center justify-between rounded-2xl px-5 py-4">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                Guía de teclado / Control remoto Smart TV
              </div>
              <div className="text-xs text-[var(--text-secondary)]">
                Navega entre menú y tarjetas con Flechas, Enter y Escape
              </div>
            </div>
            <ToggleSwitch
              checked={controls.remoteNavigationHints}
              onChange={() =>
                onUpdateControls({
                  ...controls,
                  remoteNavigationHints: !controls.remoteNavigationHints,
                })
              }
              label="Navegación control remoto"
            />
          </div>
        </div>
      </div>
    );
  }

  // 6. SUBSCREEN: IDIOMA Y REGIÓN
  if (subView === 'idioma') {
    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <BackHeader
            icon={<Globe className="h-6 w-6" />}
            title="Idioma y Región"
            subtitle="Configura el idioma de la interfaz, país y zona horaria"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="miltv-card rounded-2xl p-4">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Idioma
              </label>
              <select
                value={controls.language}
                onChange={(e) =>
                  onUpdateControls({ ...controls, language: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
              >
                <option value="Español">Español</option>
                <option value="English">English</option>
                <option value="Português">Português</option>
              </select>
            </div>

            <div className="miltv-card rounded-2xl p-4">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                País principal
              </label>
              <select
                value={controls.country}
                onChange={(e) =>
                  onUpdateControls({ ...controls, country: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
              >
                <option value="Argentina">Argentina</option>
                <option value="España">España</option>
                <option value="México">México</option>
                <option value="Estados Unidos">Estados Unidos</option>
                <option value="Colombia">Colombia</option>
              </select>
            </div>

            <div className="miltv-card rounded-2xl p-4">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Zona horaria
              </label>
              <select
                value={controls.timezone}
                onChange={(e) =>
                  onUpdateControls({ ...controls, timezone: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2 text-sm text-white"
              >
                <option value="America/Argentina/Buenos_Aires">Buenos Aires (GMT-3)</option>
                <option value="Europe/Madrid">Madrid (GMT+1)</option>
                <option value="America/Mexico_City">Ciudad de México (GMT-6)</option>
                <option value="America/New_York">Nueva York (GMT-5)</option>
              </select>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 7. SUBSCREEN: ACERCA DE
  if (subView === 'acerca') {
    const aboutSections = [
      {
        title: 'Qué es MILTVPLUS',
        icon: <Info className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'MILTVPLUS reúne televisión en vivo, un catálogo de películas y series, favoritos, perfiles y herramientas de personalización en una misma experiencia. La interfaz está diseñada con navegación clara, controles accesibles y una identidad visual oscura con acentos azul eléctrico y violeta.',
      },
      {
        title: 'Televisión en vivo y listas',
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'La sección TV en Vivo organiza canales por país, categoría e idioma, permite buscar, marcar favoritos e importar listas M3U propias. Los canales se reproducen desde la dirección pública o autorizada que provee cada señal. La disponibilidad, calidad, geobloqueos y continuidad dependen del emisor y de la conexión; una señal puede dejar de estar disponible sin previo aviso.',
      },
      {
        title: 'Modo Cine: películas y series',
        icon: <PlayCircle className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'Modo Cine presenta fichas de películas y series con póster, sinopsis, año, géneros, valoración, reparto y avances cuando esos datos están disponibles. Incluye tendencias, títulos populares, mejor valorados, estrenos en cartelera y próximos lanzamientos. La ficha informativa no implica que MILTVPLUS tenga derechos de exhibición ni una fuente de reproducción para cada título.',
      },
      {
        title: 'Favoritos, perfiles e historial',
        icon: <Users className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'Los favoritos permiten volver rápidamente a canales y títulos guardados. Los perfiles ayudan a separar preferencias de uso dentro de la cuenta. El historial registra elementos reproducidos cuando la función está disponible y puede borrarse desde las opciones de privacidad. La sincronización entre dispositivos requiere iniciar sesión.',
      },
      {
        title: 'Zona Privada y control parental',
        icon: <Lock className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'La Zona Privada +18 está separada de las secciones generales y protegida por un PIN parental. El acceso se vuelve a bloquear al cerrar sesión o cambiar de cuenta. El control parental es una barrera de acceso dentro de la aplicación; no sustituye los controles del sistema operativo, del proveedor de contenidos ni la supervisión de adultos responsables.',
      },
      {
        title: 'Seguridad de la cuenta',
        icon: <ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'MILTVPLUS permite administrar el acceso a la cuenta, cambiar la contraseña, proteger el PIN parental y revisar los dispositivos registrados. Los datos de cada cuenta se aíslan mediante controles de acceso. La autenticación en dos pasos todavía no está disponible como función activa y no debe considerarse habilitada.',
      },
      {
        title: 'Privacidad y datos',
        icon: <Eye className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'La aplicación ofrece controles para administrar preferencias, historial, favoritos y datos locales. En esta versión no se recopilan ni envían métricas de reproducción. La información necesaria para iniciar sesión y sincronizar datos se procesa para prestar esas funciones. Podés cerrar sesión y borrar el historial o la caché local desde Configuración.',
      },
      {
        title: 'Reproducción y compatibilidad',
        icon: <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'El reproductor utiliza tecnología HLS cuando el flujo y el dispositivo son compatibles, con controles de reproducción, volumen, pantalla completa y recuperación ante errores. La aplicación web instalable y Android son los objetivos multiplataforma actuales. Las versiones específicas para Samsung Tizen, LG webOS, Windows y otros entornos requieren adaptación y pruebas propias antes de anunciar compatibilidad certificada.',
      },
      {
        title: 'Notificaciones, dispositivos y almacenamiento',
        icon: <Bell className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'Podés configurar tus preferencias de avisos, consultar el espacio estimado utilizado por la aplicación, actualizar la medición y limpiar las cachés propias de MILTVPLUS. Las preferencias de notificaciones se guardan, pero el envío automático de avisos push depende de que se habilite el servicio de entrega. Quitar un dispositivo de la lista elimina su registro, pero no revoca por sí solo una sesión abierta en ese equipo.',
      },
      {
        title: 'Actualizaciones y catálogo',
        icon: <RefreshCw className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: 'MILTVPLUS consulta la versión disponible y muestra las novedades comunicadas por el equipo de desarrollo. Los datos descriptivos de películas y series se obtienen de TMDB cuando el servicio responde. Este producto utiliza la API de TMDB, pero no está avalado ni certificado por TMDB. Los estrenos y próximos lanzamientos se muestran según la información de catálogo disponible y pueden variar por región.',
      },
    ];

    return (
      <div className="pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <BackHeader
            icon={<Info className="h-6 w-6" />}
            title="Acerca de MILTVPLUS"
            subtitle="Información completa sobre funciones, experiencia, seguridad y privacidad"
          />

          <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/70 p-5 space-y-2">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#071a42] text-[var(--accent-cyan)] shadow-[var(--glow-active)]">
                <Tv className="h-6 w-6" />
              </div>
              <div>
                <h2 className="font-display text-lg font-extrabold tracking-wide text-white">MILTVPLUS</h2>
                <p className="text-xs text-[var(--text-secondary)]">Entretenimiento, televisión y control en una sola aplicación</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-[var(--text-secondary)]">
              Una experiencia multiplataforma en evolución, con TV en Vivo, Modo Cine, Zona Privada, perfiles, favoritos y herramientas para administrar la reproducción y el dispositivo.
            </p>
          </div>

          <div className="miltv-card rounded-2xl border border-[var(--border-neon)]/55 p-4">
            <div className="flex items-center gap-3">
              <RefreshCw className="h-5 w-5 text-[var(--accent-cyan)]" />
              <div className="min-w-0">
                <p className="text-xs font-bold text-[var(--text-primary)]">Versión de la aplicación</p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {appVersionInfo
                    ? `MILTVPLUS ${appVersionInfo.version} · compilación ${appVersionInfo.buildDate}`
                    : 'La información de versión se actualizará cuando el servicio responda.'}
                </p>
              </div>
            </div>
            {appVersionInfo?.releaseNotes?.length ? (
              <details className="group mt-3 border-t border-[var(--border-subtle)] pt-3">
                <summary className="tv-focus flex cursor-pointer list-none items-center justify-between text-xs font-semibold text-[var(--accent-cyan)]">
                  Ver novedades de esta versión
                  <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" />
                </summary>
                <ul className="mt-3 space-y-2 pl-4 text-xs leading-relaxed text-[var(--text-secondary)]">
                  {appVersionInfo.releaseNotes.map((note) => <li key={note} className="list-disc">{note}</li>)}
                </ul>
              </details>
            ) : null}
          </div>

          <div className="space-y-3">
            {aboutSections.map((section) => (
              <details key={section.title} className="miltv-card group rounded-2xl border border-[var(--border-neon)]/55 p-4 open:border-[var(--accent-cyan)]/80 open:shadow-[var(--glow-active)]">
                <summary className="tv-focus flex cursor-pointer list-none items-center gap-3 rounded-lg text-left [&::-webkit-details-marker]:hidden">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#071a42]">
                    {section.icon}
                  </span>
                  <span className="flex-1 font-display text-sm font-bold text-[var(--text-primary)]">{section.title}</span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-[var(--accent-cyan)] transition-transform group-open:rotate-90" />
                </summary>
                <p className="mt-4 border-t border-[var(--border-subtle)] pt-4 pl-[52px] text-xs leading-6 text-[var(--text-secondary)]">
                  {section.body}
                </p>
              </details>
            ))}
          </div>

          <p className="text-center text-[10px] leading-relaxed text-[var(--text-secondary)]">
            Las funciones y compatibilidades pueden variar según la versión instalada, el dispositivo, la conexión y las fuentes de contenido disponibles.
          </p>
        </div>
      </div>
    );
  }

  // 8. SUBSCREEN: ACTUALIZACIONES (Versión real + Sincronización M3U/TMDB + Barra de progreso)
  return (
    <div className="pb-20 md:pb-6">
      <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-5">
        <BackHeader
          icon={<RefreshCw className={`h-6 w-6 ${isUpdatingApp ? 'animate-spin' : ''}`} />}
          title="Actualizaciones"
          subtitle="Sincroniza listas de canales, catálogo TMDB y Service Worker PWA"
        />

        <div className="miltv-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-sm font-bold text-[var(--text-primary)]">
                MILTVPLUS {appVersionInfo ? `v${appVersionInfo.version}` : 'v2.4.0'} · Sincronización en vivo
              </div>
              <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                {updateCheckedMsg ||
                  updateStepLabel ||
                  'Verificá la versión del servidor y actualizá canales IPTV y estrenos TMDB.'}
              </div>
            </div>

            <div className="flex items-center gap-3">
              <PWAInstallButton />
              <button
                type="button"
                disabled={isUpdatingApp}
                onClick={handleRunRealUpdateSync}
                className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white disabled:opacity-60"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isUpdatingApp ? 'animate-spin' : ''}`} />
                <span>{isUpdatingApp ? 'Sincronizando...' : 'Buscar y sincronizar'}</span>
              </button>
            </div>
          </div>

          {(isUpdatingApp || updateProgress > 0) && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-medium text-[var(--text-secondary)]">
                <span>{updateStepLabel}</span>
                <span className="font-mono font-bold text-[var(--accent-cyan)]">
                  {updateProgress}%
                </span>
              </div>
              <div className="h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  style={{ width: `${updateProgress}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[var(--accent)] to-[var(--accent-cyan)] shadow-[var(--glow-active)] transition-all duration-300"
                />
              </div>
            </div>
          )}

          {appVersionInfo?.releaseNotes && appVersionInfo.releaseNotes.length > 0 && (
            <div className="border-t border-[var(--border-subtle)] pt-3">
              <div className="text-xs font-bold text-[var(--text-primary)]">
                Novedades de la versión {appVersionInfo.version} ({appVersionInfo.buildDate}):
              </div>
              <ul className="mt-1.5 space-y-1 text-xs text-[var(--text-secondary)]">
                {appVersionInfo.releaseNotes.map((note) => (
                  <li key={note}>• {note}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
