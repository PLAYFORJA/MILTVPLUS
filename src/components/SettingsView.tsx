import React, { useEffect, useRef, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  PlayCircle,
  MonitorSmartphone,
  Ban,
  Check,
  ChevronRight,
  Database,
  Download,
  Eye,
  Globe,
  History,
  Info,
  KeyRound,
  Lock,
  Monitor,
  Moon,
  RefreshCw,
  Search,
  Volume2,
  Settings,
  Shield,
  ShieldCheck,
  Sliders,
  Star,
  Sun,
  Tv,
  Upload,
} from 'lucide-react';
import {
  AppearanceState,
  AppTheme,
  ControlsRegionState,
  FontSizeMode,
  PrivacyState,
  ScreenMode,
  SettingsSubView,
  WatchHistoryEntry,
  Channel,
} from '../types/tv';
import { SettingsExtendedViews } from './SettingsExtendedViews';
import { loadPlaybackPreferencesLocal } from '../lib/localState';
import { setLocalParentalPin } from '../utils/localParentalPin';
import { SettingsUpdatesView } from './SettingsUpdatesView';
import { DeviceDiagnosticsView } from './DeviceDiagnosticsView';
import { hasApiBackend, resolveApiUrl } from '../utils/apiConfig';
import { formatTimeInTimeZone } from '../utils/dateTime';
import {
  MAX_LOCAL_DATA_BACKUP_FILE_BYTES,
  parseLocalDataBackupText,
  type LocalDataBackupPayload,
} from '../utils/localDataBackup';

const TIME_ZONE_OPTIONS = [
  { value: 'America/Argentina/Buenos_Aires', label: 'Argentina · Buenos Aires' },
  { value: 'America/Argentina/Cordoba', label: 'Argentina · Córdoba' },
  { value: 'America/Sao_Paulo', label: 'Brasil · São Paulo' },
  { value: 'America/Santiago', label: 'Chile · Santiago' },
  { value: 'America/Montevideo', label: 'Uruguay · Montevideo' },
  { value: 'America/Bogota', label: 'Colombia · Bogotá' },
  { value: 'America/Lima', label: 'Perú · Lima' },
  { value: 'America/Mexico_City', label: 'México · Ciudad de México' },
  { value: 'America/New_York', label: 'Estados Unidos · Nueva York' },
  { value: 'America/Chicago', label: 'Estados Unidos · Chicago' },
  { value: 'America/Denver', label: 'Estados Unidos · Denver' },
  { value: 'America/Los_Angeles', label: 'Estados Unidos · Los Ángeles' },
  { value: 'America/Toronto', label: 'Canadá · Toronto' },
  { value: 'America/Vancouver', label: 'Canadá · Vancouver' },
  { value: 'Europe/London', label: 'Reino Unido · Londres' },
  { value: 'Europe/Madrid', label: 'España · Madrid' },
  { value: 'Europe/Paris', label: 'Francia · París' },
  { value: 'Europe/Berlin', label: 'Alemania · Berlín' },
  { value: 'Europe/Rome', label: 'Italia · Roma' },
  { value: 'Europe/Lisbon', label: 'Portugal · Lisboa' },
  { value: 'Africa/Johannesburg', label: 'Sudáfrica · Johannesburgo' },
  { value: 'Asia/Dubai', label: 'Emiratos Árabes · Dubái' },
  { value: 'Asia/Kolkata', label: 'India · Calcuta' },
  { value: 'Asia/Singapore', label: 'Singapur' },
  { value: 'Asia/Tokyo', label: 'Japón · Tokio' },
  { value: 'Asia/Seoul', label: 'Corea del Sur · Seúl' },
  { value: 'Australia/Sydney', label: 'Australia · Sídney' },
  { value: 'Pacific/Auckland', label: 'Nueva Zelanda · Auckland' },
  { value: 'UTC', label: 'UTC' },
] as const;


interface SettingsViewProps {
  subView: SettingsSubView;
  onChangeSubView: (view: SettingsSubView) => void;
  privacy: PrivacyState;
  onUpdatePrivacy: (next: PrivacyState) => void;
  appearance: AppearanceState;
  onUpdateAppearance: (next: AppearanceState) => void;
  controls: ControlsRegionState;
  onUpdateControls: (next: ControlsRegionState) => void;
  history: WatchHistoryEntry[];
  favorites: Channel[];
  customChannels: Channel[];
  onClearHistory: () => void;
  onResetLocalData: () => void;
  onImportLocalData: (backup: LocalDataBackupPayload) => Promise<void>;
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
  privacy,
  appearance,
  onUpdateAppearance,
  controls,
  onUpdateControls,
  history,
  favorites,
  customChannels,
  onClearHistory,
  onResetLocalData,
  onImportLocalData,
  isAdultUnlocked,
  onToggleAdultLockSession,
}) => {
  const [appVersionInfo, setAppVersionInfo] = useState<{
    version: string;
    buildDate: string;
    releaseNotes: string[];
  } | null>(null);

  useEffect(() => {
    if (!hasApiBackend()) {
      setAppVersionInfo(null);
      return;
    }
    let cancelled = false;
    void fetch(resolveApiUrl('/api/app/version'), { cache: 'no-store' })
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

  // Privacidad interactive states
  const [activePrivacyPanel, setActivePrivacyPanel] = useState<
    null | 'data' | 'history' | 'block' | 'localData'
  >('block');
  const [pinDraft, setPinDraft] = useState('');
  const [currentPinDraft, setCurrentPinDraft] = useState('');
  const [confirmPinDraft, setConfirmPinDraft] = useState('');
  const [pinUpdated, setPinUpdated] = useState(false);
  const [pinError, setPinError] = useState<string | null>(null);
  const [showLocalResetConfirmation, setShowLocalResetConfirmation] = useState(false);
  const [privacyExportMessage, setPrivacyExportMessage] = useState<string | null>(null);
  const localBackupInputRef = useRef<HTMLInputElement | null>(null);
  const [pendingLocalImport, setPendingLocalImport] = useState<LocalDataBackupPayload | null>(null);
  const [privacyImportMessage, setPrivacyImportMessage] = useState<string | null>(null);

  const handleExportPrivacyData = async () => {
    try {
      const playbackPreferences = await loadPlaybackPreferencesLocal();
      const exportData = {
        product: 'MILTVPLUS',
        schemaVersion: 1,
        exportType: 'local-device-data',
        exportedAt: new Date().toISOString(),
        preferences: {
          privacy,
          appearance,
          controls,
          playback: playbackPreferences,
        },
        favorites,
        customChannels,
        watchHistory: history,
        excludedForSecurity: ['PIN parental'],
      };
      const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `miltvplus-datos-locales-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setPrivacyExportMessage('Se exportaron las preferencias, favoritos, canales importados y el historial de este dispositivo. El PIN parental no se incluye.');
    } catch {
      setPrivacyExportMessage('No se pudo exportar la información. Volvé a intentarlo.');
    }
  };

  const handleSelectLocalBackup = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (file.size > MAX_LOCAL_DATA_BACKUP_FILE_BYTES) {
      setPrivacyImportMessage('El archivo supera el límite de 25 MB.');
      setPendingLocalImport(null);
      return;
    }
    try {
      const parsed = parseLocalDataBackupText(await file.text());
      setPendingLocalImport(parsed);
      setPrivacyImportMessage(null);
    } catch (error) {
      setPendingLocalImport(null);
      setPrivacyImportMessage(error instanceof Error ? error.message : 'El archivo no es un respaldo válido.');
    }
  };

  const handleConfirmLocalImport = async () => {
    if (!pendingLocalImport) return;
    try {
      await onImportLocalData(pendingLocalImport);
      setPendingLocalImport(null);
      setPrivacyImportMessage('Respaldo restaurado correctamente. El PIN parental de este dispositivo no fue modificado.');
    } catch {
      setPrivacyImportMessage('No se pudo restaurar el respaldo. Los datos anteriores se conservaron; revisá el espacio disponible e intentá nuevamente.');
    }
  };

  const handleSavePin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinDraft)) {
      setPinError('El PIN debe tener exactamente 4 dígitos numéricos.');
      return;
    }
    if (pinDraft !== confirmPinDraft) {
      setPinError('La confirmación no coincide con el nuevo PIN.');
      return;
    }
    setPinError(null);
    // setLocalParentalPin verifica el PIN anterior; evitar una segunda derivación PBKDF2.
    const result = await setLocalParentalPin(pinDraft, currentPinDraft);
    if (result.error) {
      setPinError(result.error);
      return;
    }
    setPinDraft('');
    setCurrentPinDraft('');
    setConfirmPinDraft('');
    onToggleAdultLockSession();
    setPinUpdated(true);
    window.setTimeout(() => setPinUpdated(false), 2500);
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
        id: 'almacenamiento',
        title: 'Almacenamiento local',
        desc: 'Espacio usado en este dispositivo',
        icon: <MonitorSmartphone className="h-9 w-9" />,
      },
      {
        id: 'diagnostico',
        title: 'Diagnóstico del dispositivo',
        desc: 'Hardware, API, reproducción y PWA',
        icon: <Activity className="h-9 w-9" />,
      },
      {
        id: 'actualizaciones',
        title: 'Actualizaciones',
        desc: 'Versiones y cambios disponibles',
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
      <div className="settings-premium-shell pb-20 md:pb-6">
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

  if (subView === 'diagnostico') {
    return <DeviceDiagnosticsView onBack={() => onChangeSubView('menu')} />;
  }

  if (subView === 'reproduccion' || subView === 'almacenamiento') {
    return (
      <SettingsExtendedViews
        view={subView as 'reproduccion' | 'almacenamiento'}
        onBack={() => onChangeSubView('menu')}
      />
    );
  }

  // 3. SUBSCREEN: PRIVACIDAD Y SEGURIDAD
  if (subView === 'privacidad') {
    return (
      <div className="settings-premium-shell pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8">
          <BackHeader
            icon={<Shield className="h-6 w-6" />}
            title="Privacidad y Seguridad"
            subtitle="Protección y privacidad de este dispositivo"
          />

          <div className="space-y-3">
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
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="rounded-xl border border-[var(--border-subtle)] bg-black/10 p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                    En esta versión no se envían métricas de reproducción ni se utiliza analítica publicitaria. El historial y las preferencias se usan para las funciones de la aplicación y pueden gestionarse desde esta sección.
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-primary)]">Exportación de datos personales</div>
                      <p className="mt-1 text-[11px] text-[var(--text-secondary)]">Descarga las preferencias, favoritos, canales importados y el historial de este dispositivo. El PIN parental se conserva fuera del archivo.</p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        ref={localBackupInputRef}
                        type="file"
                        accept="application/json,.json"
                        aria-label="Seleccionar respaldo MILTVPLUS"
                        className="sr-only"
                        onChange={handleSelectLocalBackup}
                      />
                      <button type="button" onClick={() => localBackupInputRef.current?.click()}
                        className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                        <Upload className="h-3.5 w-3.5" />Importar respaldo
                      </button>
                      <button type="button" onClick={handleExportPrivacyData}
                        className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]">
                        <Download className="h-3.5 w-3.5" />Exportar mis datos
                      </button>
                    </div>
                  </div>
                  {pendingLocalImport && (
                    <div className="space-y-3 rounded-xl border border-[var(--border-neon)] bg-black/20 p-4">
                      <div className="text-xs font-semibold text-[var(--text-primary)]">Respaldo válido listo para restaurar</div>
                      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        {pendingLocalImport.favorites.length} favoritos · {pendingLocalImport.customChannels.length} canales propios · {pendingLocalImport.watchHistory.length} registros de historial.
                      </p>
                      <p className="text-[11px] leading-relaxed text-[var(--text-secondary)]">
                        Esta operación reemplaza los datos locales equivalentes. El PIN parental actual y el bloqueo de esta instalación se conservan.
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <button type="button" onClick={() => void handleConfirmLocalImport()}
                          className="tv-focus rounded-xl bg-[var(--accent)] px-4 py-2 text-xs font-bold text-black">
                          Restaurar respaldo
                        </button>
                        <button type="button" onClick={() => setPendingLocalImport(null)}
                          className="tv-focus rounded-xl border border-[var(--border-subtle)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]">
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
                  {privacyImportMessage && <p className="text-xs text-[var(--accent-cyan)]" role="status">{privacyImportMessage}</p>}
                  {privacyExportMessage && <p className="text-xs text-[var(--accent-cyan)]" role="status">{privacyExportMessage}</p>}
                  <p className="text-[11px] text-[var(--text-secondary)]">El archivo excluye únicamente el PIN parental. Las preferencias y el historial exportados proceden de este dispositivo.</p>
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
                              {formatTimeInTimeZone(item.watchedAt, controls.timezone)}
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
                      Protección obligatoria con PIN personal para Zona Privada (+18)
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'block' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-4 space-y-3">
                  <div className="rounded-xl border border-[var(--border-neon)]/50 bg-[#0b2234]/50 p-3 text-xs leading-relaxed text-slate-200">
                    <p className="font-bold text-[var(--accent-cyan)]">Protección +18 siempre activa</p>
                    <p className="mt-1">No se puede desactivar. Para entrar, este dispositivo debe tener un PIN de cuatro dígitos configurado; se solicitará en cada nuevo acceso.</p>
                  </div>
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
                      <input
                        type="password"
                        inputMode="numeric"
                        autoComplete="off"
                        maxLength={4}
                        value={confirmPinDraft}
                        onChange={(e) => {
                          setConfirmPinDraft(e.target.value.replace(/\D/g, '').slice(0, 4));
                          setPinError(null);
                        }}
                        placeholder="Confirmar nuevo PIN"
                        aria-label="Confirmar nuevo PIN parental"
                        className="w-40 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-1.5 font-mono text-xs text-[var(--text-primary)]"
                      />
                      <button
                        type="submit"
                        disabled={pinDraft.length !== 4 || confirmPinDraft.length !== 4}
                        className="rounded-xl miltv-active-btn px-3.5 py-1.5 text-xs font-semibold text-white"
                      >
                        {pinUpdated ? 'PIN guardado' : 'Guardar PIN'}
                      </button>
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

            {/* Datos locales y preferencias */}
            <div className="miltv-card rounded-2xl">
              <button
                type="button"
                onClick={() =>
                  setActivePrivacyPanel((p) => (p === 'localData' ? null : 'localData'))
                }
                className="tv-focus flex w-full items-center justify-between px-5 py-4 text-left"
              >
                <div className="flex items-center gap-3.5">
                  <Database className="h-5 w-5 text-[var(--accent-cyan)]" />
                  <div>
                    <div className="text-sm font-bold text-[var(--text-primary)]">
                      Datos locales y preferencias
                    </div>
                    <div className="text-xs text-[var(--text-secondary)]">
                      Gestiona los datos guardados en este dispositivo
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-[var(--text-secondary)]" />
              </button>
              {activePrivacyPanel === 'localData' && (
                <div className="border-t border-[var(--border-subtle)] px-5 py-3.5 text-xs space-y-3">
                  <p className="text-[var(--text-secondary)]">
                    Esta acción restablece las preferencias, favoritos, canales importados e historial guardados por MILTVPLUS en este dispositivo. Por seguridad, el PIN parental se conserva. No elimina las cachés técnicas del navegador.
                  </p>
                  {!showLocalResetConfirmation ? (
                    <button
                      type="button"
                      onClick={() => setShowLocalResetConfirmation(true)}
                      className="rounded-lg border border-amber-400/50 px-3 py-1.5 font-semibold text-amber-300 hover:bg-amber-500/10"
                    >
                      Restablecer datos locales
                    </button>
                  ) : (
                    <div className="rounded-xl border border-amber-400/30 bg-amber-400/5 p-3 space-y-2">
                      <p className="text-amber-200">Se restablecerán los datos locales de la aplicación. El PIN parental seguirá activo y deberá verificarse para cambiarlo.</p>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setShowLocalResetConfirmation(false);
                            onResetLocalData();
                          }}
                          className="rounded-lg miltv-active-btn px-3 py-1.5 font-semibold text-white"
                        >
                          Confirmar restablecimiento
                        </button>
                        <button
                          type="button"
                          onClick={() => setShowLocalResetConfirmation(false)}
                          className="rounded-lg border border-[var(--border-subtle)] px-3 py-1.5 text-[var(--text-secondary)]"
                        >
                          Cancelar
                        </button>
                      </div>
                    </div>
                  )}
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
        previewBg: 'linear-gradient(135deg, #07111D 0%, #143c4a 100%)',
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
        label: 'Obsidiana Premium',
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
      <div className="settings-premium-shell pb-20 md:pb-6">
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
                        <span className="absolute right-2 top-2 flex h-5 w-5 items-center justify-center rounded-full bg-white text-[#07111D]">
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
      <div className="settings-premium-shell pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <BackHeader
            icon={<Sliders className="h-6 w-6" />}
            title="Controles y Preferencias"
            subtitle="Preferencias de mando a distancia y navegación"
          />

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
      <div className="settings-premium-shell pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-4">
          <BackHeader
            icon={<Globe className="h-6 w-6" />}
            title="Idioma y Región"
            subtitle="Configura el idioma de la interfaz y la zona horaria"
          />

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="miltv-card rounded-2xl p-4">
              <label className="block text-xs font-semibold text-[var(--text-secondary)]">
                Idioma
              </label>
              <select
                value={controls.language}
                onChange={(e) =>
                  onUpdateControls({ ...controls, language: e.target.value })
                }
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#07111D] px-3 py-2 text-sm text-white"
              >
                <option value="Español">Español</option>
                <option value="English" disabled>English — traducción pendiente</option>
                <option value="Português" disabled>Português — tradução pendiente</option>
              </select>
              <p className="mt-2 text-[11px] leading-relaxed text-amber-200">
                La interfaz completa de esta versión está disponible en español. English y Português aparecen como próximos idiomas, pero todavía no se aplican a todas las pantallas.
              </p>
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
                className="mt-2 w-full rounded-xl border border-[var(--border-subtle)] bg-[#07111D] px-3 py-2 text-sm text-white"
              >
                {!TIME_ZONE_OPTIONS.some((option) => option.value === controls.timezone) && (
                  <option value={controls.timezone}>{controls.timezone}</option>
                )}
                {TIME_ZONE_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>{option.label}</option>
                ))}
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
        title: "Identidad y propósito",
        icon: <Info className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "MILTVPLUS es una aplicación de entretenimiento que organiza señales de televisión en vivo, información de películas y series, favoritos, preferencias locales y herramientas de administración. Su objetivo es reunir la navegación y el acceso a fuentes de contenido en una interfaz única, manteniendo separadas las funciones generales y la Zona Privada.\n\nLa aplicación no es una emisora de televisión ni produce por sí misma las señales de terceros. Cada transmisión depende de su titular, de la autorización de acceso, de la disponibilidad técnica y de las condiciones de uso de la fuente original.",
      },
      {
        title: "Navegación principal",
        icon: <Tv className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La navegación principal divide la experiencia en Inicio, TV en Vivo, Modo Cine, Favoritos, Zona Privada y Configuración. Inicio funciona como acceso rápido a secciones y elementos destacados; TV en Vivo se centra en señales lineales; Modo Cine organiza fichas de películas y series; Favoritos reúne elementos guardados.\n\nLa Zona Privada tiene un acceso separado y protegido por control parental. Configuración concentra la configuración, privacidad, apariencia, controles, preferencias regionales, reproducción y almacenamiento, actualizaciones e información del producto.",
      },
      {
        title: "Directorio de televisión pública",
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "TV en Vivo puede consultar directorios comunitarios de listas M3U públicas, incluidos índices mundiales y listas por país o categoría. Esos directorios describen fuentes publicadas por terceros; su cantidad cambia con el tiempo y no significa que cada entrada esté disponible, autorizada en todos los territorios o probada en todos los dispositivos.\n\nLa aplicación debe distinguir entre una entrada encontrada en un directorio y una señal reproducible. Un listado descargado correctamente no certifica que el manifiesto, los segmentos, el audio o los subtítulos puedan cargarse desde el navegador.",
      },
      {
        title: "Países e idiomas de las señales",
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El filtro Por País permite recorrer las listas nacionales disponibles y, cuando el directorio informa el país de una señal, agrupar resultados dinámicamente. Los nombres pueden provenir de códigos regionales o de los metadatos que publica la lista, por lo que pueden existir variantes, datos incompletos o canales clasificados como Global.\n\nEl idioma de una transmisión no siempre coincide con el país del emisor. La aplicación muestra los metadatos disponibles, pero no puede garantizar que una señal conserve su idioma, programación o disponibilidad regional en cada momento.",
      },
      {
        title: "Categorías de televisión",
        icon: <Sliders className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Las listas por categoría pueden incluir noticias, deportes, películas, series, entretenimiento, documentales, programación infantil, música, cocina, viajes, ciencia, educación, negocios, clima, televisión clásica y motor. Las categorías se construyen a partir de las etiquetas declaradas por cada fuente.\n\nUna categoría describe el tipo de programación indicado por el directorio; no constituye una revisión editorial del contenido ni una garantía de que todos los canales de esa lista estén transmitiendo en directo.",
      },
      {
        title: "Búsqueda y exploración de canales",
        icon: <Search className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La búsqueda de TV en Vivo permite localizar señales por nombre, país, grupo o descripción dentro de la lista cargada. Los resultados se presentan de forma progresiva para evitar renderizar miles de tarjetas a la vez y facilitar la navegación con pantallas pequeñas o controles remotos.\n\nEl buscador trabaja sobre los datos recibidos. Si una lista externa está caída, incompleta o no se puede descargar, la búsqueda no puede recuperar canales que nunca llegaron al dispositivo.",
      },
      {
        title: "Importación de listas M3U",
        icon: <Database className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "MILTVPLUS permite incorporar una lista M3U mediante una dirección o un archivo compatible. El analizador interpreta entradas EXTINF, nombres, grupos, países, logotipos y direcciones de reproducción, y evita repetir una misma dirección dentro de la lista procesada.\n\nLa importación no convierte una fuente privada en pública ni concede derechos de distribución. Solo deben agregarse listas propias, autorizadas o publicadas legítimamente. Algunas listas contienen cabeceras especiales, restricciones geográficas o direcciones HTTP que los navegadores seguros no pueden utilizar.",
      },
      {
        title: "Fuentes públicas y derechos de contenido",
        icon: <ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La prioridad del catálogo público es enlazar señales gratuitas que el emisor o una fuente autorizada permite consultar. La presencia de una dirección en un índice de terceros no demuestra por sí sola que el titular haya autorizado su redistribución, ni que la señal sea gratuita en todos los países.\n\nMILTVPLUS no debe presentar como oficial, libre o legal una fuente cuya procedencia no se haya comprobado. Si el titular cambia la dirección, limita el acceso, retira la emisión o solicita que deje de utilizarse, la entrada debe revisarse y retirarse cuando corresponda.",
      },
      {
        title: "Reproducción de TV en Vivo",
        icon: <PlayCircle className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El reproductor utiliza HLS cuando el dispositivo y la señal ofrecen compatibilidad. Para reproducir una emisión, el navegador necesita acceder al manifiesto y a los segmentos de video y audio; también debe poder resolver las solicitudes entre dominios que exige el proveedor.\n\nUna respuesta HTTP correcta del manifiesto no garantiza la reproducción completa. Los bloqueos CORS, los certificados, los geobloqueos, las cabeceras requeridas, las restricciones del emisor, los segmentos vencidos y la conexión del usuario pueden impedir que una señal se vea.",
      },
      {
        title: "Controles del reproductor",
        icon: <Volume2 className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El reproductor incluye reproducción y pausa, volumen, silencio, pantalla completa, selección de calidad cuando el flujo publica niveles, pistas de audio y subtítulos cuando existen, cambio de servidor si se configuraron alternativas y navegación entre canales.\n\nLos controles dependientes de la fuente solo se habilitan cuando esa fuente entrega los datos necesarios. Por ejemplo, no se puede elegir una pista de subtítulos que el emisor no publica, ni forzar una resolución que no exista en el manifiesto HLS.",
      },
      {
        title: "Preferencias de reproducción",
        icon: <Settings className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "En Configuración se pueden guardar preferencias de calidad, subtítulos, idioma de audio, velocidad y reproducción automática. La calidad automática deja que HLS seleccione un nivel; las opciones manuales eligen un nivel disponible que no supere la resolución solicitada.\n\nLa velocidad, el idioma y los subtítulos dependen de las capacidades del flujo y del dispositivo. Guardar una preferencia no crea una pista de audio, no añade subtítulos y no aumenta la calidad original de una señal.",
      },
      {
        title: "Favoritos",
        icon: <Star className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Los favoritos permiten conservar accesos rápidos a canales y elementos del catálogo en el almacenamiento local del dispositivo. La selección se identifica por el elemento guardado y se puede quitar desde la tarjeta o desde la sección Favoritos.\n\nUn favorito guarda una referencia al elemento, no una copia del video ni una garantía de que su fuente seguirá activa. Si el proveedor cambia la dirección o retira la emisión, el elemento guardado puede requerir actualización.",
      },
      {
        title: "Historial de reproducción",
        icon: <History className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El historial registra señales de TV, títulos de Cine y emisoras de Radio cuando el reproductor confirma el inicio real de reproducción. Guarda nombre, identificador, dirección disponible y fecha de inicio; desde Privacidad se puede consultar la actividad reciente y borrar el historial guardado.\n\nEl evento de reproducción confirma que el medio comenzó a reproducirse, pero no mide cuánto tiempo se vio ni garantiza que la emisión siga disponible. La Zona Privada (+18) permanece excluida del historial compartido.",
      },
      {
        title: "Modo Cine: catálogo informativo",
        icon: <PlayCircle className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Modo Cine consulta un catálogo de metadatos para presentar películas y series con título, póster, sinopsis, año, géneros, valoración, reparto y otros datos cuando el proveedor los publica. Las estanterías pueden incluir tendencias, popularidad, títulos mejor valorados, películas en cartelera, próximos estrenos y series en emisión.\n\nEl catálogo es informativo. Una ficha, un póster, una valoración o un tráiler no significan que exista una fuente de película o episodio reproducible dentro de MILTVPLUS.",
      },
      {
        title: "Películas, series y disponibilidad de video",
        icon: <Tv className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Las fichas de películas y series describen obras y temporadas, pero la reproducción requiere una fuente audiovisual independiente y autorizada. La aplicación no debe mostrar una película como disponible para ver si solo posee los datos descriptivos del catálogo.\n\nCuando no hay una fuente de video habilitada, la interfaz debe indicarlo claramente y no simular un botón de reproducción funcional. La disponibilidad de contenido depende de acuerdos, licencias, región y de los servicios que el titular permita integrar.",
      },
      {
        title: "Zona Privada +18",
        icon: <Lock className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Zona Privada es un espacio separado de la navegación general para contenido destinado exclusivamente a personas adultas. La entrada se controla mediante un PIN parental y se bloquea automáticamente al salir de la sección o cuando la aplicación pasa a segundo plano.\n\nLa protección de MILTVPLUS es un control interno de la aplicación. No reemplaza los controles parentales del dispositivo, la supervisión de responsables ni las obligaciones legales sobre clasificación por edades. El catálogo +18 también necesita fuentes legítimas y autorizadas; la puerta de acceso no crea contenido.",
      },
      {
        title: "PIN y protección parental",
        icon: <KeyRound className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "El PIN parental se deriva mediante PBKDF2 con SHA-256 y una sal aleatoria; solo se conserva el hash en el almacenamiento local. El PIN no se guarda en texto claro. Para cambiarlo se solicita el PIN actual.",
      },
      {
        title: "Privacidad y datos locales",
        icon: <Eye className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Privacidad reúne opciones relacionadas con la actividad reciente, la protección obligatoria +18 y los datos locales del dispositivo. Desde aquí se puede borrar el historial o restablecer las preferencias, los favoritos y los canales importados.\n\nEl restablecimiento conserva el PIN parental para impedir que se eluda el control de acceso. Las cachés técnicas y los datos administrados por el navegador quedan fuera de esa acción.",
      },
      {
        title: "Apariencia y accesibilidad",
        icon: <Sun className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "Apariencia permite seleccionar los temas visuales disponibles, el modo claro u oscuro, el tamaño de texto y los efectos visuales. Estos ajustes se guardan como preferencias de la aplicación y modifican la presentación de los componentes compatibles.\n\nLa navegación conserva la identidad oscura de MILTVPLUS y sus acentos luminosos. El tamaño de texto y el modo de pantalla pueden variar según la plataforma, el navegador y las reglas de accesibilidad del sistema operativo.",
      },
      {
        title: "Idioma, país y zona horaria",
        icon: <Globe className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La sección regional guarda el idioma preferido, el país principal y la zona horaria elegida. La zona horaria seleccionada se utiliza al mostrar las horas del historial. El país activo se elige desde «Elegí país» en TV en Vivo y se aplica a las secciones de contenido compatibles.\n\nEn esta versión, la interfaz completa todavía se presenta en español; cambiar el campo de idioma no significa que todas las pantallas, mensajes y catálogos estén traducidos. Esa preferencia no debe anunciarse como una traducción integral hasta que exista una localización verificada.",
      },
      {
        title: "Almacenamiento local",
        icon: <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "MILTVPLUS guarda sus preferencias, favoritos e historial en el almacenamiento local de este dispositivo. Todo permanece en el almacenamiento local.",
      },
      {
        title: "Almacenamiento y caché",
        icon: <Database className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La pantalla Almacenamiento consulta la cuota y el uso estimado que informa el navegador cuando esa API está disponible. La cifra puede incluir recursos compartidos y no representa necesariamente datos exclusivos de MILTVPLUS.\n\nEsta pantalla no borra cachés ni solicita almacenamiento persistente. La limpieza de datos del sitio desde el navegador puede eliminar también preferencias, favoritos, canales importados y otros datos locales.",
      },
      {
        title: "Actualizaciones de la aplicación",
        icon: <RefreshCw className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La pantalla Actualizaciones consulta la versión publicada, muestra el tipo de cambio, el resumen, la fecha y las notas de versión. En la web instalable, el navegador descarga los nuevos recursos mediante el Service Worker y la activación de una versión pendiente requiere el consentimiento del usuario cuando el mecanismo de actualización está disponible.\n\nLa actualización de una PWA no instala automáticamente una APK Android. Android necesita un paquete firmado, una versión compatible y un canal de distribución válido. Un APK de depuración sirve para pruebas y no debe ofrecerse como instalador de actualización para usuarios finales.",
      },
      {
        title: "Compatibilidad y plataformas",
        icon: <MonitorSmartphone className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La aplicación web puede utilizarse en navegadores compatibles y puede instalarse como PWA cuando el navegador y el sistema lo permiten. Android dispone de un proyecto basado en Capacitor, pero cada versión distribuible necesita compilación, firma y pruebas en equipos reales.\n\nWindows puede ejecutar la PWA en navegadores compatibles. Samsung Tizen y LG webOS requieren adaptación y validación específicas; no se consideran plataformas certificadas solo porque la página web se abra en un navegador. La compatibilidad real se comunica por dispositivo y versión probada.",
      },
      {
        title: "Estado del servicio y límites conocidos",
        icon: <ShieldCheck className="h-5 w-5 text-[var(--accent-cyan)]" />,
        body: "La disponibilidad de los catálogos, señales y funciones depende de servicios externos, conectividad, permisos y compatibilidad del dispositivo. Las fuentes públicas pueden cambiar sin aviso, bloquear determinadas regiones o dejar de emitir; por eso el estado de cada señal debe comprobarse y no inferirse del tamaño de la lista.\n\nMILTVPLUS debe informar de forma visible cuando una función esté en desarrollo, dependa de un proveedor o no esté disponible. La aplicación no debe mostrar contenido ficticio, atribuir licencias inexistentes ni presentar como finalizada una función que no haya superado pruebas reales.",
      }
    ];

    return (
      <div className="settings-premium-shell pb-20 md:pb-6">
        <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-5">
          <BackHeader
            icon={<Info className="h-6 w-6" />}
            title="Acerca de MILTVPLUS"
            subtitle="27 temas detallados sobre funciones, contenido, seguridad y límites reales"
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
              Una experiencia multiplataforma en evolución, con TV en Vivo, Modo Cine, Zona Privada, preferencias locales, favoritos y herramientas para administrar la reproducción y el dispositivo.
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
                <p className="mt-4 whitespace-pre-line border-t border-[var(--border-subtle)] pt-4 pl-[52px] text-xs leading-6 text-[var(--text-secondary)]">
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

  // SUBSCREEN: ACTUALIZACIONES
  return (
    <div className="settings-premium-shell pb-20 md:pb-6">
      <div className="miltv-panel rounded-3xl p-6 sm:p-8 space-y-5">
        <BackHeader
          icon={<RefreshCw className="h-6 w-6" />}
          title="Actualizaciones"
          subtitle="Versiones verificadas, cambios y consentimiento de instalación"
        />
        <SettingsUpdatesView />
      </div>
    </div>
  );
};
