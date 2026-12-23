import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Layout } from './components/Layout';
import { StartupScreen } from './components/StartupScreen';
import { createStartupActivities, type StartupActivity } from './utils/startupActivities';
import { detectDeviceProfile, type DeviceProfile } from './utils/deviceProfile';

const CategoryChannelsView = lazy(() => import('./components/CategoryChannelsView').then((module) => ({ default: module.CategoryChannelsView })));
const CineView = lazy(() => import('./components/CineView').then((module) => ({ default: module.CineView })));
const FavoritesView = lazy(() => import('./components/FavoritesView').then((module) => ({ default: module.FavoritesView })));
const GlobalSearchModal = lazy(() => import('./components/GlobalSearchModal'));
const HomeView = lazy(() => import('./components/HomeView').then((module) => ({ default: module.HomeView })));
const InformationView = lazy(() => import('./components/InformationView').then((module) => ({ default: module.InformationView })));
const AccountView = lazy(() => import('./components/AccountView').then((module) => ({ default: module.AccountView })));
const ImportM3uModal = lazy(() => import('./components/ImportM3uModal').then((module) => ({ default: module.ImportM3uModal })));
const LiveTvView = lazy(() => import('./components/LiveTvView').then((module) => ({ default: module.LiveTvView })));
const RadioView = lazy(() => import('./components/RadioView').then((module) => ({ default: module.RadioView })));
const PinGateModal = lazy(() => import('./components/PinGateModal').then((module) => ({ default: module.PinGateModal })));
const SettingsView = lazy(() => import('./components/SettingsView').then((module) => ({ default: module.SettingsView })));
const ZonaPrivadaView = lazy(() => import('./components/ZonaPrivadaView').then((module) => ({ default: module.ZonaPrivadaView })));
import { CINE_CATALOG, FEATURED_PUBLIC_CHANNELS, COUNTRY_PLAYLISTS, GLOBAL_PLAYLISTS } from './data/playlists';
import { resolveCountryCode } from './data/countries';
import { filterChannelsForCountryScope } from './utils/channelFilters';
import { canEnterPrivateZone, shouldLockPrivateSessionOnNavigation } from './utils/privateSessionGuard';
import { resolveRemoteBackAction } from './utils/remoteBackNavigation';
import { resolveRemoteInputKey } from './utils/remoteControlDiagnostics';
import { resolveScreenModePreference } from './utils/appearancePreferences';
import { clearPlaylistCache, fetchPlaylistChannelsCached } from './services/playlistCache';
import { checkBackendHealth } from './services/backendHealth';
import {
  cleanupLegacyLocalArtifacts,
  resetLocalPersistedState,
  loadPersistedState,
  type PersistedAppState,
  savePersistedState,
  savePlaybackPreferencesLocal,
  loadPlaybackPreferencesLocal,
} from './lib/localState';
import type { Channel, CineItem, NavTab, PlaylistSource, SettingsSubView } from './types/tv';
import type { LocalDataBackupPayload } from './utils/localDataBackup';
import type { RadioStation } from './services/radioService';
import { shouldRecordSharedWatchHistory } from './utils/watchHistoryPrivacy';
import { hasLocalParentalPin, setLocalParentalPin, verifyLocalParentalPin } from './utils/localParentalPin';
import { resolvePlaylistDirectoryStatus, type PlaylistDirectoryStatus } from './utils/playlistLoadStatus';

const DEFAULT_PERSISTED_STATE: PersistedAppState = {
  privacy: {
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


export function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('inicio');
  const [isGlobalSearchOpen, setIsGlobalSearchOpen] = useState(false);
  const [settingsSubView, setSettingsSubView] = useState<SettingsSubView>('menu');
  const [tvInitialGroup, setTvInitialGroup] = useState<string | null>(null);
  const [cineInitialCategory, setCineInitialCategory] = useState<string | null>(null);
  const [cineInitialFavorite, setCineInitialFavorite] = useState<Channel | null>(null);
  const [radioInitialStation, setRadioInitialStation] = useState<Channel | null>(null);

  const [state, setState] = useState<PersistedAppState>(DEFAULT_PERSISTED_STATE);
  const [countryPlaylistChannels, setCountryPlaylistChannels] = useState<Channel[]>([]);
  const [countryPlaylistLoading, setCountryPlaylistLoading] = useState(false);
  const [countryPlaylistStatus, setCountryPlaylistStatus] = useState<PlaylistDirectoryStatus>('loading');
  const [countryPlaylistError, setCountryPlaylistError] = useState<string | null>(null);
  const [countryPlaylistRetryToken, setCountryPlaylistRetryToken] = useState(0);
  const [hydrated, setHydrated] = useState(false);

  const [activeChannel, setActiveChannel] = useState<Channel | null>(FEATURED_PUBLIC_CHANNELS[0]);
  const [isAdultUnlocked, setIsAdultUnlocked] = useState(false);
  const [pendingAdultAction, setPendingAdultAction] = useState<(() => void) | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [deviceProfile, setDeviceProfile] = useState<DeviceProfile | null>(null);
  const [startupActivities, setStartupActivities] = useState<StartupActivity[]>(createStartupActivities());
  const [startupStatus, setStartupStatus] = useState('Iniciando comprobaciones del sistema…');
  const [startupComplete, setStartupComplete] = useState(false);
  const stateRef = useRef(state);
  const prevActiveTabRef = useRef<NavTab>(activeTab);

  useEffect(() => {
    const handleGlobalSearchShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setIsGlobalSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleGlobalSearchShortcut);
    return () => window.removeEventListener('keydown', handleGlobalSearchShortcut);
  }, []);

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

  const handleCheckParentalPin = useCallback(() => hasLocalParentalPin(), []);
  const handleCreateParentalPin = useCallback((pin: string) => setLocalParentalPin(pin), []);
  const handleVerifyParentalPin = useCallback((pin: string) => verifyLocalParentalPin(pin), []);

  const hydrateFromStorage = useCallback(async () => {
    const loaded = await loadPersistedState(DEFAULT_PERSISTED_STATE);
    stateRef.current = loaded;
    setState(loaded);
    setHydrated(true);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const updateActivity = (id: string, status: StartupActivity['status'], detail?: string) => {
      setStartupActivities((current) => current.map((item) =>
        item.id === id ? { ...item, status, ...(detail ? { detail } : {}) } : item
      ));
    };
    const startApplication = async () => {
      // The localStorage migration runs synchronously; Service Worker cleanup is best-effort and must not block startup.
      void cleanupLegacyLocalArtifacts();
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
        localState = await loadPersistedState(DEFAULT_PERSISTED_STATE);
      } catch (error) {
        preferencesLoaded = false;
        console.error('[MILTVPLUS] No se pudo leer la configuración local:', error);
      }
      if (cancelled) return;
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
      setStartupStatus('Verificando la API y los servicios remotos…');
      const backend = await checkBackendHealth({ timeoutMs: 5_000 });
      if (cancelled) return;
      updateActivity('connectivity', backend.available ? 'done' : 'warning', backend.detail);
      if (cancelled) return;

      updateActivity('ready', 'running');
      setStartupStatus('Finalizando la preparación de la interfaz…');
      await new Promise<void>((resolve) => window.requestAnimationFrame(() => resolve()));
      if (cancelled) return;
      updateActivity('ready', 'done', 'El primer ciclo de renderizado terminó; MILTVPLUS puede abrirse.');
      setStartupStatus(backend.available ? 'MILTVPLUS está lista' : 'Lista en modo local; la API remota no respondió');
      setStartupComplete(true);
    };
    void startApplication();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    const handleRemoteBack = (event: KeyboardEvent) => {
      const key = resolveRemoteInputKey(event.key, event.code, event.keyCode);
      if (!['Escape', 'BrowserBack', 'GoBack', 'Backspace', 'Back'].includes(key)) return;
      const target = event.target as HTMLElement | null;
      const editableTarget = Boolean(target?.closest('input, textarea, select, [contenteditable="true"]'));
      if (key === 'Backspace' && editableTarget) return;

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
      if (!skipUpgradeSmokeFlush) savePersistedState(state);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [hydrated, state]);

  useEffect(() => {
    const flushState = () => {
      const skipUpgradeSmokeFlush = (window as Window & { __MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__?: boolean })
        .__MILTVPLUS_UPGRADE_SMOKE_SKIP_FLUSH__ === true;
      if (hydrated && !skipUpgradeSmokeFlush) savePersistedState(stateRef.current);
    };
    window.addEventListener('pagehide', flushState);
    return () => window.removeEventListener('pagehide', flushState);
  }, [hydrated]);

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
    const countrySource = selectedCountryCode === 'ALL'
      ? GLOBAL_PLAYLISTS.find((playlist) => playlist.id === 'world-country')
      : COUNTRY_PLAYLISTS.find((country) => country.id.toUpperCase() === selectedCountryCode);
    const curatedSource = GLOBAL_PLAYLISTS.find((playlist) => playlist.id === 'teleonline-open-tv');
    const sources = [countrySource, curatedSource].filter(
      (source): source is PlaylistSource => source !== undefined
    );
    const controller = new AbortController();
    setCountryPlaylistLoading(true);
    setCountryPlaylistStatus('loading');
    setCountryPlaylistError(null);
    setCountryPlaylistChannels([]);

    if (sources.length === 0) {
      setCountryPlaylistLoading(false);
      setCountryPlaylistStatus('error');
      setCountryPlaylistError(`No hay un directorio configurado para ${selectedCountryName}.`);
      return () => controller.abort();
    }

    void Promise.all(sources.map(async (source) => {
      try {
        const result = await fetchPlaylistChannelsCached(source, controller.signal);
        return { sourceId: source.id, channels: result.channels, error: null as unknown };
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') throw error;
        console.warn(`[MILTVPLUS] No se pudo cargar la lista ${source.label}:`, error);
        return { sourceId: source.id, channels: [] as Channel[], error };
      }
    }))
      .then((results) => {
        if (controller.signal.aborted) return;
        const primaryResult = results.find((result) => result.sourceId === countrySource?.id);
        const curatedResult = results.find((result) => result.sourceId === curatedSource?.id);
        const countryChannelsCount = primaryResult?.channels.filter((channel) => !channel.isAdult).length ?? 0;
        const curatedChannelsCount = curatedResult?.channels.filter((channel) => !channel.isAdult).length ?? 0;
        const countrySourceFailed = !countrySource || !primaryResult || Boolean(primaryResult.error);
        const status = resolvePlaylistDirectoryStatus({
          loading: false,
          countryChannelsCount,
          curatedChannelsCount,
          countrySourceFailed,
        });
        setCountryPlaylistStatus(status);
        setCountryPlaylistError(
          status === 'error'
            ? `No se pudo cargar el directorio de ${selectedCountryName}. Por ahora siguen disponibles las señales destacadas.`
            : status === 'partial'
              ? countrySourceFailed
                ? `No se pudo cargar el directorio principal de ${selectedCountryName}; se muestran las listas alternativas disponibles.`
                : `El directorio de ${selectedCountryName} no devolvió señales compatibles; se muestran listas alternativas.`
              : status === 'empty'
                ? `No se encontraron señales compatibles en el directorio de ${selectedCountryName}.`
                : null
        );

        const merged = new Map<string, Channel>();
        for (const result of results) {
          for (const channel of result.channels) {
            const key = channel.streamUrl.split('#')[0].trim();
            if (!key) continue;
            const existing = merged.get(key);
            if (!existing) {
              merged.set(key, channel);
              continue;
            }
            merged.set(key, {
              ...existing,
              tvgId: existing.tvgId || channel.tvgId,
              tvgName: existing.tvgName || channel.tvgName,
              logoUrl: existing.logoUrl || channel.logoUrl,
              countryCode: existing.countryCode || channel.countryCode,
              country: existing.countryCode ? existing.country : channel.country || existing.country,
            });
          }
        }
        setCountryPlaylistChannels([...merged.values()].filter((channel) => !channel.isAdult));
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (!controller.signal.aborted) {
          setCountryPlaylistChannels([]);
          setCountryPlaylistStatus('error');
          setCountryPlaylistError(`No se pudo consultar el directorio de ${selectedCountryName}.`);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setCountryPlaylistLoading(false);
      });
    return () => controller.abort();
  }, [selectedCountryCode, selectedCountryName, countryPlaylistRetryToken]);

  const appChannels = useMemo(() => {
    const combined = [...countryPlaylistChannels, ...allBaseChannels];
    return filterChannelsForCountryScope(combined, selectedCountryCode, selectedCountryName);
  }, [allBaseChannels, countryPlaylistChannels, selectedCountryCode, selectedCountryName]);

  const availableHomeChannels = useMemo(
    () => appChannels.filter((channel) => !channel.isAdult),
    [appChannels]
  );

  const handleRetryCountryPlaylist = useCallback(() => {
    clearPlaylistCache();
    setCountryPlaylistStatus('loading');
    setCountryPlaylistError(null);
    setCountryPlaylistRetryToken((previous) => previous + 1);
  }, []);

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
      return {
        ...prev,
        favorites: exists
          ? prev.favorites.filter((f) => f.id !== channel.id)
          : [channel, ...prev.favorites],
      };
    });
  }, []);

  const handleSelectChannel = useCallback((channel: Channel) => {
    setActiveChannel(channel);
  }, []);

  const handlePlaybackStarted = useCallback((channel: Channel) => {
    if (!shouldRecordSharedWatchHistory(channel)) return;
    const entry = {
      channelId: channel.id,
      channelName: channel.name,
      streamUrl: channel.streamUrl,
      watchedAt: new Date().toISOString(),
    };
    setState((prev) => ({
      ...prev,
      history: [entry, ...prev.history].slice(0, 30),
    }));
  }, []);

  const handleOpenGlobalSearch = useCallback(() => setIsGlobalSearchOpen(true), []);
  const handleCloseGlobalSearch = useCallback(() => setIsGlobalSearchOpen(false), []);

  const handleGlobalSearchOpenChannel = useCallback((channel: Channel) => {
    if (/radio|emisora|audio/i.test(channel.group)) {
      setRadioInitialStation({
        ...channel,
        id: channel.id.startsWith('radio-') ? channel.id : `radio-${channel.id}`,
      });
      setActiveTab('radios');
      return;
    }
    setActiveTab('tv');
    handleSelectChannel(channel);
  }, [handleSelectChannel]);

  const handleGlobalSearchOpenCineItem = useCallback((item: CineItem) => {
    const cineChannel: Channel = {
      id: `cine-${item.id}`,
      name: item.title,
      streamUrl: item.streamUrl,
      group: item.kind,
      country: item.availableCountryName || item.originCountry || 'Global',
      countryCode: item.availableCountryCode || item.originCountryCode,
      logoUrl: item.posterUrl || item.backdropUrl,
      description: item.synopsis,
      isAdult: Boolean(item.isAdult),
      tier: 'public',
      cineItem: item,
    };
    setCineInitialFavorite(cineChannel);
    setCineInitialCategory('Todo');
    setActiveTab('cine');
  }, []);

  const handleGlobalSearchOpenRadioStation = useCallback((station: RadioStation) => {
    const radioChannel: Channel = {
      id: `radio-${station.stationuuid}`,
      name: station.name,
      streamUrl: station.url,
      group: `Radio · ${(station.tags || []).slice(0, 2).join(', ') || 'General'}`,
      country: station.country || 'Global',
      countryCode: station.countrycode || undefined,
      logoUrl: station.favicon || undefined,
      isAdult: false,
      tier: 'public',
    };
    setRadioInitialStation(radioChannel);
    setActiveTab('radios');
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
      return {
        ...prev,
        customChannels: [...uniqueNew, ...prev.customChannels],
      };
    });
  }, []);

  const handleDeleteCustomChannel = useCallback((channelId: string) => {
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
                : activeTab === 'cuenta'
                  ? 'Cuenta'
                  : activeTab === 'informacion'
                  ? 'Información'
                  : activeTab === 'zona-privada'
                    ? 'Zona Privada (+18)'
                : undefined;

  const handleOpenHome = useCallback(() => {
    setIsAdultUnlocked(false);
    setActiveTab('inicio');
  }, []);
  const handleOpenCineFavorite = useCallback((channel: Channel) => {
    setCineInitialFavorite(channel);
    setCineInitialCategory('Todo');
    setActiveTab('cine');
  }, []);
  const handleCineInitialFavoriteConsumed = useCallback(() => setCineInitialFavorite(null), []);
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
        onOpenSearch={handleOpenGlobalSearch}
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
        remoteNavigationHints={state.controls.remoteNavigationHints}
        pageTitle={pageTitle}
      >
        {(activeTab === 'inicio' || (activeTab === 'zona-privada' && !canEnterZonaPrivada)) && (
          <HomeView
            favoritesCount={state.favorites.length}
            recommendedChannels={recommendedChannels}
            availableChannels={availableHomeChannels}
            selectedCountryName={selectedCountryName}
            countryDirectoryChannelCount={countryPlaylistChannels.length}
            countryDirectoryStatus={countryPlaylistStatus}
            countryDirectoryError={countryPlaylistError}
            onRetryCountryDirectory={handleRetryCountryPlaylist}
            onPlayFeaturedChannel={(channel) => {
              handleSelectChannel(channel);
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
            countryDirectoryStatus={countryPlaylistStatus}
            countryDirectoryError={countryPlaylistError}
            onRetryCountryDirectory={handleRetryCountryPlaylist}
            onCountryChange={handleSelectCountry}
            activeChannel={activeChannel}
            favoriteIds={favoriteIds}
            autoPlayOnSelect={state.controls.autoPlayOnSelect}
            initialFilterGroup={tvInitialGroup}
            deviceProfile={deviceProfile}
            onSelectChannel={handleSelectChannel}
            onPlaybackStarted={handlePlaybackStarted}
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
            onSelectChannel={handleSelectChannel}
            onPlaybackStarted={handlePlaybackStarted}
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
            onPlaybackStarted={handlePlaybackStarted}
          />
        )}

        {activeTab === 'cine' && (
          <CineView
            favoriteIds={favoriteIds}
            countryCode={selectedCountryCode === 'ALL' ? undefined : selectedCountryCode}
            initialCategory={cineInitialCategory}
            deviceProfile={deviceProfile}
            initialFavorite={cineInitialFavorite}
            onInitialFavoriteConsumed={handleCineInitialFavoriteConsumed}
            onToggleFavorite={handleToggleFavorite}
            onPlaybackStarted={handlePlaybackStarted}
          />
        )}

        {activeTab === 'favoritos' && (
          <FavoritesView
            channels={filterChannelsForCountryScope(state.favorites, selectedCountryCode, selectedCountryName)}
            groupByCountry={selectedCountryCode === 'ALL'}
            onOpenCineFavorite={handleOpenCineFavorite}
            onPlayChannel={(ch) => {
              const groupLower = ch.group.toLowerCase();
              if (groupLower.includes('radio')) {
                setRadioInitialStation(ch);
                setActiveTab('radios');
                return;
              }
              handleSelectChannel(ch);
              if (groupLower.includes('deport') || groupLower.includes('sport') || groupLower.includes('auto')) {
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
            onLockAndExit={() => {
              setIsAdultUnlocked(false);
              setActiveTab('inicio');
            }}
            onBackHome={handleOpenHome}
          />
        )}

        {activeTab === 'informacion' && (
          <InformationView
            onOpenAbout={() => {
              setActiveTab('config');
              setSettingsSubView('acerca');
            }}
            onOpenUpdates={() => {
              setActiveTab('config');
              setSettingsSubView('actualizaciones');
            }}
          />
        )}

        {activeTab === 'cuenta' && <AccountView />}

        {activeTab === 'config' && (
          <SettingsView
            subView={settingsSubView}
            onChangeSubView={setSettingsSubView}
                  privacy={state.privacy}
            onUpdatePrivacy={(privacy) => setState((prev) => ({ ...prev, privacy }))}
            appearance={state.appearance}
            onUpdateAppearance={(appearance) =>
              setState((prev) => ({ ...prev, appearance }))
            }
            controls={state.controls}
            onUpdateControls={(controls) => setState((prev) => ({ ...prev, controls }))}
            history={state.history}
            favorites={state.favorites}
            customChannels={state.customChannels}
            onClearHistory={() => {
              setState((prev) => ({ ...prev, history: [] }));
            }}
            onResetLocalData={async () => {
              resetLocalPersistedState();
              await hydrateFromStorage();
            }}
            onImportLocalData={async (backup: LocalDataBackupPayload) => {
              const nextState: PersistedAppState = {
                ...stateRef.current,
                privacy: { ...backup.preferences.privacy, parentalLockEnabled: true },
                appearance: backup.preferences.appearance,
                controls: backup.preferences.controls,
                favorites: backup.favorites,
                customChannels: backup.customChannels,
                history: backup.watchHistory,
              };
              const previousPlayback = await loadPlaybackPreferencesLocal();
              await savePlaybackPreferencesLocal(backup.preferences.playback);
              try {
                await savePersistedState(nextState);
              } catch (error) {
                await savePlaybackPreferencesLocal(previousPlayback);
                throw error;
              }
              stateRef.current = nextState;
              setState(nextState);
            }}
            isAdultUnlocked={isAdultUnlocked}
            onToggleAdultLockSession={() => setIsAdultUnlocked(false)}
          />
        )}
        {isGlobalSearchOpen && (
          <GlobalSearchModal
            channels={appChannels}
            countryCode={selectedCountryCode === 'ALL' ? undefined : selectedCountryCode}
            countryLabel={selectedCountryName}
            onClose={handleCloseGlobalSearch}
            onOpenChannel={handleGlobalSearchOpenChannel}
            onOpenCineItem={handleGlobalSearchOpenCineItem}
            onOpenRadioStation={handleGlobalSearchOpenRadioStation}
          />
        )}
      </Layout>

      {pendingAdultAction && (
        <PinGateModal
          onCheckPin={handleCheckParentalPin}
          onCreatePin={handleCreateParentalPin}
          onVerifyPin={handleVerifyParentalPin}
          onUnlock={() => {
            setIsAdultUnlocked(true);
            const action = pendingAdultAction;
            setPendingAdultAction(null);
            action();
          }}
          onCancel={() => setPendingAdultAction(null)}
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
