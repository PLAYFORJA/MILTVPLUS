import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layout } from './components/Layout';
import { StartupScreen, createStartupActivities, type StartupActivity } from './components/StartupScreen';
import { detectDeviceProfile, type DeviceProfile } from './utils/deviceProfile';

const CategoryChannelsView = lazy(() => import('./components/CategoryChannelsView').then((module) => ({ default: module.CategoryChannelsView })));
const CineView = lazy(() => import('./components/CineView').then((module) => ({ default: module.CineView })));
const FavoritesView = lazy(() => import('./components/FavoritesView').then((module) => ({ default: module.FavoritesView })));
const HomeView = lazy(() => import('./components/HomeView').then((module) => ({ default: module.HomeView })));
const HlsPlayer = lazy(() => import('./components/HlsPlayer').then((module) => ({ default: module.HlsPlayer })));
const ImportM3uModal = lazy(() => import('./components/ImportM3uModal').then((module) => ({ default: module.ImportM3uModal })));
const LiveTvView = lazy(() => import('./components/LiveTvView').then((module) => ({ default: module.LiveTvView })));
const RadioView = lazy(() => import('./components/RadioView').then((module) => ({ default: module.RadioView })));
const PinGateModal = lazy(() => import('./components/PinGateModal').then((module) => ({ default: module.PinGateModal })));
const SettingsView = lazy(() => import('./components/SettingsView').then((module) => ({ default: module.SettingsView })));
const ZonaPrivadaView = lazy(() => import('./components/ZonaPrivadaView').then((module) => ({ default: module.ZonaPrivadaView })));
import { CINE_CATALOG, FEATURED_PUBLIC_CHANNELS, COUNTRY_PLAYLISTS, GLOBAL_PLAYLISTS } from './data/playlists';
import { resolveCountryCode } from './data/countries';
import { filterChannelsForCountryScope } from './utils/channelFilters';
import { shouldDeferCloudSync } from './utils/mfaSessionGuard';
import { canEnterPrivateZone, shouldLockPrivateSessionOnNavigation } from './utils/privateSessionGuard';
import { resolveRemoteBackAction } from './utils/remoteBackNavigation';
import { resolveScreenModePreference } from './utils/appearancePreferences';
import { fetchPlaylistChannelsCached } from './services/playlistCache';
import {
  checkSessionAssuranceSupabase,
  clearHistorySupabase,
  resetLocalPersistedState,
  deleteCustomChannelSupabase,
  deleteWatchHistoryForChannelSupabase,
  loadAndRegisterCurrentDeviceSupabase,
  loadPersistedState,
  PersistedAppState,
  recordWatchHistorySupabase,
  saveCustomChannelsSupabase,
  savePersistedState,
  supabase,
  syncFavoriteSupabase,
  hasParentalPinSupabase,
  setParentalPinSupabase,
  resetParentalPinSupabase,
  verifyParentalPinSupabase,
} from './lib/supabase';
import { Channel, NavTab, SettingsSubView } from './types/tv';
import { shouldRecordSharedWatchHistory } from './utils/watchHistoryPrivacy';

const DEFAULT_PERSISTED_STATE: PersistedAppState = {
  account: {
    authUserId: null,
    username: 'Invitado',
    email: '',
    profiles: [{ id: 'main', name: 'Invitado', email: '' }],
    activeProfileId: 'main',
    signedIn: false,
  },
  privacy: {
    twoFactorEnabled: false,
    dataAnalyticsEnabled: false,
    parentalLockEnabled: true,
    cookiesAccepted: false,
  },
  appearance: {
    theme: 'oscuro',
    screenMode: 'dark',
    fontSize: 'normal',
    visualEffects: true,
  },
  controls: {
    remoteNavigationHints: true,
    autoPlayOnSelect: true,
    language: 'Español',
    country: 'Argentina',
    timezone: 'America/Argentina/Buenos_Aires',
  },
  favorites: [],
  history: [],
  customChannels: [],
};

function mergeCloudStatePreservingLocalChanges(
  base: PersistedAppState,
  current: PersistedAppState,
  remote: PersistedAppState
): PersistedAppState {
  return {
    account: JSON.stringify(current.account) !== JSON.stringify(base.account) ? current.account : remote.account,
    privacy: JSON.stringify(current.privacy) !== JSON.stringify(base.privacy) ? current.privacy : remote.privacy,
    appearance: JSON.stringify(current.appearance) !== JSON.stringify(base.appearance) ? current.appearance : remote.appearance,
    controls: JSON.stringify(current.controls) !== JSON.stringify(base.controls) ? current.controls : remote.controls,
    favorites: JSON.stringify(current.favorites) !== JSON.stringify(base.favorites) ? current.favorites : remote.favorites,
    history: JSON.stringify(current.history) !== JSON.stringify(base.history) ? current.history : remote.history,
    customChannels: JSON.stringify(current.customChannels) !== JSON.stringify(base.customChannels) ? current.customChannels : remote.customChannels,
  };
}

export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('inicio');
  const [settingsSubView, setSettingsSubView] = useState<SettingsSubView>('menu');
  const [tvInitialGroup, setTvInitialGroup] = useState<string | null>(null);
  const [cineInitialCategory, setCineInitialCategory] = useState<string | null>(null);
  const [radioInitialStation, setRadioInitialStation] = useState<Channel | null>(null);

  const [state, setState] = useState<PersistedAppState>(DEFAULT_PERSISTED_STATE);
  const [countryPlaylistChannels, setCountryPlaylistChannels] = useState<Channel[]>([]);
  const [countryPlaylistLoading, setCountryPlaylistLoading] = useState(false);
  const [hydrated, setHydrated] = useState(false);

  const [activeChannel, setActiveChannel] = useState<Channel | null>(FEATURED_PUBLIC_CHANNELS[0]);
  const [isAdultUnlocked, setIsAdultUnlocked] = useState(false);
  const [pendingAdultAction, setPendingAdultAction] = useState<(() => void) | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [theaterFavoriteChannel, setTheaterFavoriteChannel] = useState<Channel | null>(null);
  const authEpochRef = useRef(0);
  const [deviceProfile, setDeviceProfile] = useState<DeviceProfile | null>(null);
  const [startupActivities, setStartupActivities] = useState<StartupActivity[]>(createStartupActivities());
  const [startupStatus, setStartupStatus] = useState('Iniciando comprobaciones del sistema…');
  const [startupComplete, setStartupComplete] = useState(false);
  const [cloudReady, setCloudReady] = useState(!supabase);
  const stateRef = useRef(state);
  const localStartupStateRef = useRef<PersistedAppState>(DEFAULT_PERSISTED_STATE);
  const cloudSyncInFlightRef = useRef(false);
  const prevActiveTabRef = useRef<NavTab>(activeTab);

  // Automatically re-lock Zona Privada (+18) whenever the user exits it via any route.
  useEffect(() => {
    if (prevActiveTabRef.current === 'zona-privada' && activeTab !== 'zona-privada') {
      setIsAdultUnlocked(false);
    }
    prevActiveTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    const lockPrivateSession = () => {
      if (document.visibilityState === 'hidden') {
        setIsAdultUnlocked(false);
        setPendingAdultAction(null);
      }
    };
    document.addEventListener('visibilitychange', lockPrivateSession);
    window.addEventListener('pagehide', lockPrivateSession);
    window.addEventListener('blur', lockPrivateSession);
    return () => {
      document.removeEventListener('visibilitychange', lockPrivateSession);
      window.removeEventListener('pagehide', lockPrivateSession);
      window.removeEventListener('blur', lockPrivateSession);
    };
  }, []);

  const handleCheckParentalPin = useCallback(() => hasParentalPinSupabase(), []);
  const handleCreateParentalPin = useCallback((pin: string) => setParentalPinSupabase(pin), []);
  const handleResetParentalPin = useCallback((pin: string) => resetParentalPinSupabase(pin), []);
  const handleVerifyParentalPin = useCallback(
    (pin: string) => verifyParentalPinSupabase(pin),
    []
  );

  const hydrateFromStorageAndCloud = useCallback(async () => {
    const authEpoch = authEpochRef.current;
    const assurance = await checkSessionAssuranceSupabase();
    if (authEpochRef.current !== authEpoch) return;
    if (shouldDeferCloudSync(assurance)) {
      // Fail closed: wait for AAL2 or a successful assurance check before querying account tables.
      setCloudReady(false);
      return;
    }
    const loaded = await loadPersistedState(DEFAULT_PERSISTED_STATE);
    if (authEpochRef.current !== authEpoch) return;
    stateRef.current = loaded;
    setState(loaded);
    setCloudReady(true);
    setHydrated(true);
    if (loaded.account.signedIn) {
      void loadAndRegisterCurrentDeviceSupabase().catch((error) => {
        console.error('[MILTVPLUS] No se pudo registrar este dispositivo:', error);
      });
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const updateActivity = (id: string, status: StartupActivity['status'], detail?: string) => {
      setStartupActivities((current) => current.map((item) =>
        item.id === id ? { ...item, status, ...(detail ? { detail } : {}) } : item
      ));
    };
    const startApplication = async () => {
      updateActivity('runtime', 'running');
      setStartupStatus('Comprobando el entorno de ejecución…');
      const runtimeReady = typeof window !== 'undefined' && typeof document !== 'undefined' && typeof window.requestAnimationFrame === 'function';
      updateActivity('runtime', runtimeReady ? 'done' : 'warning', runtimeReady
        ? 'Entorno de navegador y ciclo de renderizado disponibles.'
        : 'El entorno no expone todas las APIs esperadas; se usará la ruta compatible.');
      if (cancelled) return;

      updateActivity('device', 'running');
      setStartupStatus('Detectando el dispositivo y sus capacidades…');
      const detected = detectDeviceProfile();
      if (cancelled) return;
      setDeviceProfile(detected);
      document.documentElement.dataset.performanceMode = detected.performanceMode;
      updateActivity('device', 'done', `${detected.label}; plataforma ${detected.platform || 'no identificada'}.`);

      updateActivity('performance', 'running');
      setStartupStatus('Calculando el perfil de rendimiento…');
      const memoryLabel = detected.memoryGb === null ? 'memoria no expuesta por el navegador' : `${detected.memoryGb} GB de memoria informada`;
      const cpuLabel = detected.cores === null ? 'núcleos no informados' : `${detected.cores} núcleos lógicos informados`;
      updateActivity('performance', 'done', `${cpuLabel}; ${memoryLabel}; perfil ${detected.performanceMode === 'lite' ? 'ligero' : 'equilibrado'}.`);

      updateActivity('storage', 'running');
      setStartupStatus('Verificando almacenamiento local…');
      updateActivity('storage', detected.storageAvailable ? 'done' : 'warning', detected.storageAvailable
        ? 'La prueba de escritura y eliminación local fue satisfactoria.'
        : 'El navegador bloqueó el almacenamiento local; algunas preferencias podrían no persistir.');
      if (cancelled) return;

      updateActivity('preferences', 'running');
      setStartupStatus('Cargando preferencias guardadas en este dispositivo…');
      let localState = DEFAULT_PERSISTED_STATE;
      let preferencesLoaded = true;
      try {
        localState = await loadPersistedState(DEFAULT_PERSISTED_STATE, { includeCloud: false });
      } catch (error) {
        preferencesLoaded = false;
        console.error('[MILTVPLUS] No se pudo leer la configuración local:', error);
      }
      if (cancelled) return;
      localStartupStateRef.current = localState;
      stateRef.current = localState;
      setState(localState);
      setHydrated(true);
      updateActivity('preferences', preferencesLoaded ? 'done' : 'warning', preferencesLoaded
        ? 'Preferencias locales leídas y aplicadas al estado inicial.'
        : 'No se pudo leer la configuración guardada; se aplicaron valores predeterminados.');

      updateActivity('screens', 'running');
      setStartupStatus('Preparando los módulos de navegación…');
      const modulesToPreload = detected.performanceMode === 'lite'
        ? [import('./components/HomeView')]
        : [import('./components/HomeView'), import('./components/LiveTvView'), import('./components/FavoritesView'), import('./components/SettingsView')];
      const preloadResults = await Promise.allSettled(modulesToPreload);
      if (cancelled) return;
      const failedPreloads = preloadResults.filter((result) => result.status === 'rejected').length;
      updateActivity('screens', failedPreloads === 0 ? 'done' : 'warning', failedPreloads === 0
        ? `${modulesToPreload.length} módulo(s) principal(es) cargados correctamente.`
        : `${failedPreloads} módulo(s) no se pudieron precargar; se intentarán cargar al abrir cada sección.`);

      updateActivity('connectivity', 'running');
      setStartupStatus('Consultando conectividad…');
      const online = typeof navigator !== 'undefined' && navigator.onLine;
      updateActivity('connectivity', online ? 'done' : 'warning', online
        ? 'El dispositivo informa conexión de red disponible; esto no garantiza que todos los servicios remotos respondan.'
        : 'El dispositivo está sin conexión; la aplicación continuará con los datos locales.');
      if (cancelled) return;

      updateActivity('session', 'done', supabase
        ? 'La autenticación y la sincronización segura se verifican en segundo plano después de abrir la interfaz.'
        : 'No hay backend de cuenta configurado; se utilizará el modo local disponible.');
      updateActivity('ready', 'running');
      setStartupStatus('Finalizando la preparación de la interfaz…');
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      if (cancelled) return;
      updateActivity('ready', 'done', 'El primer ciclo de renderizado terminó; MILTVPLUS puede abrirse.');
      setStartupStatus(online ? 'MILTVPLUS está lista' : 'Lista en modo local; sincronizará al reconectar');
      setStartupComplete(true);
      if (supabase && !cloudSyncInFlightRef.current) {
        const startupAuthEpoch = authEpochRef.current;
        cloudSyncInFlightRef.current = true;
        void checkSessionAssuranceSupabase()
          .then((assurance) => {
            if (cancelled || authEpochRef.current !== startupAuthEpoch) return null;
            if (shouldDeferCloudSync(assurance)) {
              setCloudReady(false);
              if (assurance.signedIn && assurance.userId) {
                const gatedState = {
                  ...stateRef.current,
                  account: { ...stateRef.current.account, authUserId: assurance.userId, email: assurance.email || stateRef.current.account.email, signedIn: true },
                };
                stateRef.current = gatedState;
                setState(gatedState);
                setIsAdultUnlocked(false);
                setActiveTab('config');
                setSettingsSubView('cuentas');
              }
              return null;
            }
            return loadPersistedState(DEFAULT_PERSISTED_STATE, { strictCloud: true });
          })
          .then((cloudState) => {
            if (!cloudState || cancelled || authEpochRef.current !== startupAuthEpoch) return;
            const mergedCloudState = mergeCloudStatePreservingLocalChanges(localStartupStateRef.current, stateRef.current, cloudState);
            stateRef.current = mergedCloudState;
            setState(mergedCloudState);
            setCloudReady(true);
            if (mergedCloudState.account.signedIn) {
              void loadAndRegisterCurrentDeviceSupabase().catch((error) => console.error('[MILTVPLUS] No se pudo registrar este dispositivo:', error));
            }
          })
          .catch((error) => console.warn('[MILTVPLUS] La sincronización en segundo plano no está disponible; se conservan los datos locales:', error))
          .finally(() => { cloudSyncInFlightRef.current = false; });
      }
    };
    void startApplication();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!supabase || !startupComplete || cloudReady) return;
    const retryCloudHydration = async () => {
      if (cloudSyncInFlightRef.current) return;
      cloudSyncInFlightRef.current = true;
      const authEpoch = authEpochRef.current;
      try {
        const remoteState = await loadPersistedState(DEFAULT_PERSISTED_STATE, { strictCloud: true });
        if (authEpochRef.current !== authEpoch) return;
        const merged = mergeCloudStatePreservingLocalChanges(
          localStartupStateRef.current,
          stateRef.current,
          remoteState
        );
        stateRef.current = merged;
        setState(merged);
        setCloudReady(true);
        if (merged.account.signedIn) {
          void loadAndRegisterCurrentDeviceSupabase().catch((error) => {
            console.error('[MILTVPLUS] No se pudo registrar este dispositivo:', error);
          });
        }
      } catch (error) {
        console.warn('[MILTVPLUS] La conexión volvió, pero la sincronización sigue pendiente:', error);
      } finally {
        cloudSyncInFlightRef.current = false;
      }
    };
    window.addEventListener('online', retryCloudHydration);
    return () => window.removeEventListener('online', retryCloudHydration);
  }, [cloudReady, startupComplete]);

  useEffect(() => {
    const handleRemoteBack = (event: KeyboardEvent) => {
      if (!['Escape', 'BrowserBack', 'GoBack', 'Backspace'].includes(event.key)) return;
      const target = event.target as HTMLElement | null;
      const editableTarget = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
      if (event.key === 'Backspace' && editableTarget) return;

      const dialogOpen = Array.from(document.querySelectorAll('[role="dialog"], [aria-modal="true"]')).some((dialog) => {
        const rect = dialog.getBoundingClientRect();
        const style = window.getComputedStyle(dialog);
        return dialog.getAttribute('aria-hidden') !== 'true' &&
          !dialog.closest('[aria-hidden="true"], [inert]') &&
          dialog.getClientRects().length > 0 &&
          rect.width > 0 &&
          rect.height > 0 &&
          style.display !== 'none' &&
          style.visibility !== 'hidden';
      });
      const action = resolveRemoteBackAction({
        activeTab,
        settingsSubView,
        dialogOpen,
        editableTarget,
      });
      if (action === 'exit') return;

      event.preventDefault();
      if (action === 'dismiss-dialog') return;
      if (action === 'blur-input') {
        target?.blur();
        return;
      }
      if (action === 'settings-menu') {
        setSettingsSubView('menu');
        return;
      }
      if (action === 'home') {
        if (shouldLockPrivateSessionOnNavigation(activeTab, 'inicio')) setIsAdultUnlocked(false);
        setActiveTab('inicio');
      }
    };
    window.addEventListener('keydown', handleRemoteBack);
    return () => window.removeEventListener('keydown', handleRemoteBack);
  }, [activeTab, settingsSubView]);

  useEffect(() => {
    if (!supabase) return;
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        authEpochRef.current += 1;
        setIsAdultUnlocked(false);
        setPendingAdultAction(null);
        setActiveChannel(FEATURED_PUBLIC_CHANNELS[0]);
        setTheaterFavoriteChannel(null);
        setState(DEFAULT_PERSISTED_STATE);
        setCloudReady(true);
        setHydrated(true);
        return;
      }
      if (event === 'PASSWORD_RECOVERY') {
        authEpochRef.current += 1;
        const authEpoch = authEpochRef.current;
        try { window.localStorage.setItem('miltvplus_password_recovery_pending_v1', '1'); } catch { /* Session event still navigates to account settings. */ }
        setIsAdultUnlocked(false);
        setActiveTab('config');
        setSettingsSubView('cuentas');
        window.setTimeout(() => {
          if (authEpochRef.current === authEpoch) void hydrateFromStorageAndCloud();
        }, 0);
        return;
      }
      if (event === 'SIGNED_IN' || event === 'USER_UPDATED') {
        authEpochRef.current += 1;
        const authEpoch = authEpochRef.current;
        if (event === 'SIGNED_IN') {
          setIsAdultUnlocked(false);
          setPendingAdultAction(null);
        }
        // Defer Supabase reads until the auth callback releases its internal lock.
        window.setTimeout(() => {
          if (authEpochRef.current === authEpoch) {
            void hydrateFromStorageAndCloud();
          }
        }, 0);
      }
    });
    return () => {
      sub.subscription.unsubscribe();
    };
  }, [hydrateFromStorageAndCloud]);

  useEffect(() => {
    if (hydrated) {
      (window as Window & { __MILTVPLUS_APP_HYDRATED__?: boolean }).__MILTVPLUS_APP_HYDRATED__ = true;
    }
  }, [hydrated]);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  useEffect(() => {
    const skipUpgradeSmokeFlush = (window as Window & { __MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__?: boolean })
      .__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__ === true;
    if (!hydrated || skipUpgradeSmokeFlush) return;
    const timer = window.setTimeout(() => {
      const skipUpgradeSmokeFlush = (window as Window & { __MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__?: boolean })
        .__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__ === true;
      if (!skipUpgradeSmokeFlush) savePersistedState(state, cloudReady);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [cloudReady, hydrated, state]);

  useEffect(() => {
    const flushState = () => {
      const skipUpgradeSmokeFlush = (window as Window & { __MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__?: boolean })
        .__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__ === true;
      if (hydrated && !skipUpgradeSmokeFlush) savePersistedState(stateRef.current, cloudReady);
    };
    window.addEventListener('pagehide', flushState);
    return () => window.removeEventListener('pagehide', flushState);
  }, [cloudReady, hydrated]);

  // Apply appearance settings and keep automatic mode in sync with OS theme changes.
  useEffect(() => {
    const root = document.documentElement;
    const colorScheme = window.matchMedia('(prefers-color-scheme: light)');
    const applyAppearance = () => {
      root.setAttribute('data-theme', state.appearance.theme);
      root.setAttribute(
        'data-screen-mode',
        resolveScreenModePreference(state.appearance.screenMode, colorScheme.matches)
      );
      root.setAttribute('data-font-size', state.appearance.fontSize);
      root.setAttribute('data-effects', state.appearance.visualEffects ? 'on' : 'off');
    };

    applyAppearance();
    if (state.appearance.screenMode !== 'auto') return;

    if (typeof colorScheme.addEventListener === 'function') {
      colorScheme.addEventListener('change', applyAppearance);
      return () => colorScheme.removeEventListener('change', applyAppearance);
    }

    colorScheme.addListener(applyAppearance);
    return () => colorScheme.removeListener(applyAppearance);
  }, [state.appearance]);

  const allBaseChannels = useMemo(
    () => [...state.customChannels, ...FEATURED_PUBLIC_CHANNELS],
    [state.customChannels]
  );

  const selectedCountryCode = state.controls.country === 'Todos los países'
    ? 'ALL'
    : resolveCountryCode(state.controls.country) || 'AR';
  const selectedCountryName = selectedCountryCode === 'ALL'
    ? 'Todos los países'
    : COUNTRY_PLAYLISTS.find((country) => country.id.toUpperCase() === selectedCountryCode)?.label || state.controls.country;

  useEffect(() => {
    const source = selectedCountryCode === 'ALL'
      ? GLOBAL_PLAYLISTS.find((playlist) => playlist.id === 'world-country')
      : COUNTRY_PLAYLISTS.find((country) => country.id.toUpperCase() === selectedCountryCode);
    if (!source) {
      setCountryPlaylistChannels([]);
      setCountryPlaylistLoading(false);
      return;
    }
    const controller = new AbortController();
    setCountryPlaylistLoading(true);
    setCountryPlaylistChannels([]);
    void fetchPlaylistChannelsCached(source, controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        setCountryPlaylistChannels(result.channels.filter((channel) => !channel.isAdult));
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (!controller.signal.aborted) setCountryPlaylistChannels([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setCountryPlaylistLoading(false);
      });
    return () => controller.abort();
  }, [selectedCountryCode]);

  const appChannels = useMemo(() => {
    const combined = [...countryPlaylistChannels, ...allBaseChannels];
    return filterChannelsForCountryScope(combined, selectedCountryCode, selectedCountryName);
  }, [allBaseChannels, countryPlaylistChannels, selectedCountryCode, selectedCountryName]);

  const handleSelectCountry = useCallback((country: string) => {
    const nextCode = country === 'Todos los países' ? 'ALL' : resolveCountryCode(country);
    const nextName = nextCode === 'ALL'
      ? 'Todos los países'
      : COUNTRY_PLAYLISTS.find((item) => item.id.toUpperCase() === nextCode)?.label || country;
    setState((previous) => ({
      ...previous,
      controls: {
        ...previous.controls,
        country: nextName,
      },
    }));
    setActiveChannel(null);
    setTheaterFavoriteChannel(null);
  }, []);


  // Strictly isolated list for Zona Privada (+18)
  const privateChannels = useMemo<Channel[]>(() => {
    const adultFromChannels = allBaseChannels.filter((ch) => ch.isAdult && Boolean(ch.streamUrl));
    const adultFromCine: Channel[] = CINE_CATALOG.filter((item) => item.isAdult && Boolean(item.streamUrl)).map((item) => ({
      id: item.id,
      name: item.title,
      group: '+18',
      country: item.year,
      description: `${item.kind} · ${item.duration}`,
      logoUrl: item.posterUrl,
      streamUrl: item.streamUrl,
      isAdult: true,
    }));
    return [...adultFromChannels, ...adultFromCine];
  }, [allBaseChannels]);

  const favoriteIds = useMemo(
    () => state.favorites.map((ch) => ch.id),
    [state.favorites]
  );

  const recommendedChannels = useMemo(() => {
    const preferred = state.favorites.filter((channel) => !channel.isAdult);
    const preferredGroups = new Set(preferred.map((channel) => channel.group).filter(Boolean));
    const preferredCountries = new Set(preferred.map((channel) => channel.country).filter(Boolean));
    return appChannels.filter((channel) => {
      if (channel.isAdult || favoriteIds.includes(channel.id)) return false;
      if (preferred.length === 0) return true;
      return preferredGroups.has(channel.group) || Boolean(channel.country && preferredCountries.has(channel.country));
    }).slice(0, 5);
  }, [appChannels, favoriteIds, state.favorites]);

  const handleToggleFavorite = useCallback((channel: Channel) => {
    setState((prev) => {
      const exists = prev.favorites.some((f) => f.id === channel.id);
      syncFavoriteSupabase(channel, !exists);
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((f) => f.id !== channel.id)
          : [channel, ...prev.favorites],
      };
    });
  }, []);

  const handlePlayChannel = useCallback((channel: Channel) => {
    if (!shouldRecordSharedWatchHistory(channel)) return;
    const entry = {
      channelId: channel.id,
      channelName: channel.name,
      streamUrl: channel.streamUrl,
      watchedAt: new Date().toISOString(),
    };
    setActiveChannel(channel);
    setState((prev) => ({
      ...prev,
      history: [entry, ...prev.history].slice(0, 30),
    }));
    recordWatchHistorySupabase(entry);
  }, []);

  const handleAddCustomChannels = useCallback((channels: Channel[]) => {
    if (channels.length === 0) return;
    setState((prev) => {
      const existingUrls = new Set(
        [...FEATURED_PUBLIC_CHANNELS, ...prev.customChannels].map((channel) => channel.streamUrl.trim())
      );
      const existingIds = new Set(
        [...FEATURED_PUBLIC_CHANNELS, ...prev.customChannels].map((channel) => channel.id)
      );
      const uniqueNew = channels.filter((channel) => {
        const streamUrl = channel.streamUrl.trim();
        if (existingUrls.has(streamUrl) || existingIds.has(channel.id)) return false;
        existingUrls.add(streamUrl);
        existingIds.add(channel.id);
        return true;
      });
      if (uniqueNew.length === 0) return prev;
      saveCustomChannelsSupabase(uniqueNew);
      return {
        ...prev,
        customChannels: [...uniqueNew, ...prev.customChannels],
      };
    });
  }, []);

  const handleDeleteCustomChannel = useCallback((channelId: string) => {
    void deleteCustomChannelSupabase(channelId);
    void deleteWatchHistoryForChannelSupabase(channelId);
    setState((prev) => ({
      ...prev,
      customChannels: prev.customChannels.filter((c) => c.id !== channelId),
      history: prev.history.filter((entry) => entry.channelId !== channelId),
    }));
  }, []);

  const canEnterZonaPrivada = canEnterPrivateZone(isAdultUnlocked);

  const openZonaPrivadaWithGate = useCallback(() => {
    if (isAdultUnlocked) {
      setActiveTab('zona-privada');
      return;
    }
    setPendingAdultAction(() => () => setActiveTab('zona-privada'));
  }, [isAdultUnlocked]);

  const pageTitle =
    activeTab === 'tv'
      ? 'TV en Vivo'
      : activeTab === 'cine'
        ? 'Modo Cine'
        : activeTab === 'deportes'
          ? 'Deportes'
          : activeTab === 'infantil'
            ? 'Infantil'
            : activeTab === 'musica'
              ? 'Música'
              : activeTab === 'radios'
                ? 'Radios'
                : activeTab === 'zona-privada'
                ? 'Zona Privada (+18)'
                : undefined;

  const handleOpenHome = useCallback(() => {
    setIsAdultUnlocked(false);
    setActiveTab('inicio');
  }, []);
  const handleOpenSportsSection = useCallback(() => setActiveTab('deportes'), []);
  const handleOpenKidsSection = useCallback(() => setActiveTab('infantil'), []);
  const handleOpenMusicSection = useCallback(() => setActiveTab('musica'), []);

  if (!startupComplete || !deviceProfile) {
    return <StartupScreen activities={startupActivities} status={startupStatus} deviceLabel={deviceProfile ? `${deviceProfile.label}${deviceProfile.supportsRemote ? ' · teclado/mando compatible' : ''}` : 'Analizando…'} performanceLabel={deviceProfile ? `${deviceProfile.performanceMode === 'lite' ? 'Modo ligero' : 'Modo equilibrado'} · ${deviceProfile.cores ?? '—'} CPU` : 'Evaluando…'} connectionLabel={typeof navigator !== 'undefined' && navigator.onLine ? (deviceProfile?.connection || 'Conectado') : 'Sin conexión'} />;
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#040B1A] px-6 text-sm font-semibold text-white">
          <span className="rounded-xl border border-[var(--border-neon)] bg-[#071534]/90 px-5 py-4 text-center shadow-[var(--glow-active)]">
            Preparando tu experiencia MILTVPLUS…
          </span>
        </div>
      }
    >
      <>
      <Layout
        activeTab={activeTab}
        deviceProfile={deviceProfile}
        onSelectTab={(tab) => {
          if (tab === 'zona-privada') {
            openZonaPrivadaWithGate();
            return;
          }
          if (shouldLockPrivateSessionOnNavigation(activeTab, tab)) setIsAdultUnlocked(false);
          setActiveTab(tab);
          if (tab === 'tv') {
            setTvInitialGroup(null);
          }
          if (tab === 'cine') {
            setCineInitialCategory('Todo');
          }
          if (tab === 'config') {
            setSettingsSubView('menu');
          }
        }}
        username={state.account.username}
        remoteNavigationHints={state.controls.remoteNavigationHints}
        pageTitle={pageTitle}
        onOpenAccount={() => {
          setIsAdultUnlocked(false);
          setActiveTab('config');
          setSettingsSubView('cuentas');
        }}
      >
        {(activeTab === 'inicio' || (activeTab === 'zona-privada' && !canEnterZonaPrivada)) && (
          <HomeView
            favoritesCount={state.favorites.length}
            recommendedChannels={recommendedChannels}
            onPlayFeaturedChannel={(channel) => {
              handlePlayChannel(channel);
              setActiveTab('tv');
            }}
            onOpenCine={() => {
              setCineInitialCategory('Todo');
              setActiveTab('cine');
            }}
            onOpenSports={handleOpenSportsSection}
            onOpenKids={handleOpenKidsSection}
            onOpenMusic={handleOpenMusicSection}
            onOpenRadio={() => setActiveTab('radios')}
            parentalLockEnabled={true}
            isAdultUnlocked={isAdultUnlocked}
            privateCount={privateChannels.length}
            onStartWatching={() => {
              setTvInitialGroup('Todos');
              setActiveTab('tv');
            }}
            onMoreInfo={() => {
              setActiveTab('config');
              setSettingsSubView('acerca');
            }}
            onOpenFavorites={() => setActiveTab('favoritos')}
            onOpenPrivacyControls={() => {
              setActiveTab('config');
              setSettingsSubView('privacidad');
            }}
            onOpenZonaPrivada={openZonaPrivadaWithGate}
            onLockAdultSession={() => {
              setIsAdultUnlocked(false);
            }}
          />
        )}

        {activeTab === 'tv' && (
          <LiveTvView
            baseChannels={appChannels}
            selectedCountryCode={selectedCountryCode}
            selectedCountryName={selectedCountryName}
            isCountryLoading={countryPlaylistLoading}
            onCountryChange={handleSelectCountry}
            activeChannel={activeChannel}
            favoriteIds={favoriteIds}
            autoPlayOnSelect={state.controls.autoPlayOnSelect}
            initialFilterGroup={tvInitialGroup}
            deviceProfile={deviceProfile}
            onSelectChannel={handlePlayChannel}
            onToggleFavorite={handleToggleFavorite}
            onOpenImportModal={() => setShowImportModal(true)}
          />
        )}

        {(activeTab === 'deportes' || activeTab === 'infantil' || activeTab === 'musica') && (
          <CategoryChannelsView
            section={activeTab}
            baseChannels={appChannels}
            selectedCountryCode={selectedCountryCode}
            selectedCountryName={selectedCountryName}
            activeChannel={activeChannel}
            favoriteIds={favoriteIds}
            autoPlayOnSelect={state.controls.autoPlayOnSelect}
            deviceProfile={deviceProfile}
            onSelectChannel={handlePlayChannel}
            onToggleFavorite={handleToggleFavorite}
            onBackHome={handleOpenHome}
          />
        )}

        {activeTab === 'radios' && (
          <RadioView
            favoriteIds={favoriteIds}
            initialStation={radioInitialStation}
            onInitialStationConsumed={() => setRadioInitialStation(null)}
            onToggleFavorite={handleToggleFavorite}
          />
        )}

        {activeTab === 'cine' && (
          <CineView
            favoriteIds={favoriteIds}
            countryCode={selectedCountryCode === 'ALL' ? undefined : selectedCountryCode}
            initialCategory={cineInitialCategory}
            deviceProfile={deviceProfile}
            onToggleFavorite={handleToggleFavorite}
            onWatchLog={handlePlayChannel}
          />
        )}

        {activeTab === 'favoritos' && (
          <FavoritesView
            channels={filterChannelsForCountryScope(state.favorites, selectedCountryCode, selectedCountryName)}
            groupByCountry={selectedCountryCode === 'ALL'}
            onPlayChannel={(ch) => {
              const groupLower = ch.group.toLowerCase();
              if (groupLower.includes('radio')) {
                setRadioInitialStation(ch);
                setActiveTab('radios');
                return;
              }
              handlePlayChannel(ch);
              const isCine = ch.id.startsWith('tmdb-') || ch.group.startsWith('Modo Cine');
              if (isCine) {
                setTheaterFavoriteChannel(ch);
              } else if (groupLower.includes('deport') || groupLower.includes('sport') || groupLower.includes('auto')) {
                setActiveTab('deportes');
              } else if (groupLower.includes('infantil') || groupLower.includes('niñ') || groupLower.includes('kid') || groupLower.includes('anim')) {
                setActiveTab('infantil');
              } else if (groupLower.includes('músic') || groupLower.includes('music')) {
                setActiveTab('musica');
              } else {
                setActiveTab('tv');
              }
            }}
            onRemoveFavorite={handleToggleFavorite}
            onExploreTv={() => setActiveTab('tv')}
          />
        )}

        {activeTab === 'zona-privada' && canEnterZonaPrivada && (
          <ZonaPrivadaView
            privateChannels={privateChannels}
            autoPlayOnSelect={state.controls.autoPlayOnSelect}
            parentalLockEnabled={true}
            onAddPrivateChannels={handleAddCustomChannels}
            onDeletePrivateChannel={handleDeleteCustomChannel}
            onRecordWatch={handlePlayChannel}
            onLockAndExit={() => {
              setIsAdultUnlocked(false);
              setActiveTab('inicio');
            }}
            onBackHome={handleOpenHome}
          />
        )}

        {activeTab === 'config' && (
          <SettingsView
            subView={settingsSubView}
            onChangeSubView={setSettingsSubView}
            account={state.account}
            onUpdateAccount={(account) => setState((prev) => ({ ...prev, account }))}
            onAuthSessionChanged={hydrateFromStorageAndCloud}
            privacy={state.privacy}
            onUpdatePrivacy={(privacy) => setState((prev) => ({ ...prev, privacy }))}
            appearance={state.appearance}
            onUpdateAppearance={(appearance) =>
              setState((prev) => ({ ...prev, appearance }))
            }
            controls={state.controls}
            onUpdateControls={(controls) => setState((prev) => ({ ...prev, controls }))}
            history={state.history}
            onClearHistory={() => {
              clearHistorySupabase();
              setState((prev) => ({ ...prev, history: [] }));
            }}
            onResetLocalData={async () => {
              resetLocalPersistedState();
              await hydrateFromStorageAndCloud();
            }}
            onSyncChannels={handleAddCustomChannels}
            isAdultUnlocked={isAdultUnlocked}
            onToggleAdultLockSession={() => setIsAdultUnlocked(false)}
          />
        )}
      </Layout>

      {theaterFavoriteChannel && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Reproduciendo ${theaterFavoriteChannel.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-3 sm:p-6"
        >
          <div className="w-full max-w-6xl">
            <HlsPlayer
              channel={theaterFavoriteChannel}
              isFavorite={favoriteIds.includes(theaterFavoriteChannel.id)}
              autoPlay={state.controls.autoPlayOnSelect}
              isLive={false}
              autoFullscreen
              deviceProfile={deviceProfile}
              onToggleFavorite={() => handleToggleFavorite(theaterFavoriteChannel)}
              onClose={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => {});
                }
                setTheaterFavoriteChannel(null);
              }}
            />
          </div>
        </div>
      )}

      {pendingAdultAction && (
        <PinGateModal
          onCheckPin={handleCheckParentalPin}
          onCreatePin={handleCreateParentalPin}
          onVerifyPin={handleVerifyParentalPin}
          onResetPin={handleResetParentalPin}
          onUnlock={() => {
            setIsAdultUnlocked(true);
            const action = pendingAdultAction;
            setPendingAdultAction(null);
            action();
          }}
          onCancel={() => setPendingAdultAction(null)}
          onRequireAccount={() => {
            setPendingAdultAction(null);
            setIsAdultUnlocked(false);
            setActiveTab('config');
            setSettingsSubView('cuentas');
          }}
        />
      )}

      {showImportModal && (
        <ImportM3uModal
          onImportChannels={(channels) => {
            handleAddCustomChannels(channels);
            const firstPublic = channels.find((c) => !c.isAdult);
            if (firstPublic) {
              setActiveChannel(firstPublic);
              setActiveTab('tv');
            } else if (channels[0]?.isAdult) {
              openZonaPrivadaWithGate();
            }
          }}
          onClose={() => setShowImportModal(false)}
        />
      )}
      </>
    </Suspense>
  );
}

export default App;
