import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, BookOpen, Briefcase, CarFront, ChefHat, Clapperboard, Cloud, FileVideo, FlaskConical, Globe, GraduationCap, Laugh, ListPlus, Loader2, Newspaper, Plane, RefreshCw, Search, Star, Tv } from 'lucide-react';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  GLOBAL_PLAYLISTS,
} from '../data/playlists';
import { Channel, PlaylistSource } from '../types/tv';
import { formatEpgTime, getChannelEpgNowNext, getEpgProgrammeProgress } from '../services/epgService';
import type { EpgNowNext } from '../services/epgService';
import { getCountryFlagUrl } from '../data/countries';
import {
  dedupeChannelsByStreamUrl,
  filterChannelsForCountryScope,
  filterChannelsStrictlyByCountry,
  getCanonicalChannelCountryName,
  LIVE_TV_PILL_FILTERS,
  LiveTvPillId,
  matchesLiveTvCategory,
  matchesCountryScope,
  matchesSelectedCountry,
} from '../utils/channelFilters';
import {
  checkStreamInBrowser,
  fetchPlaylistChannelsCached,
} from '../services/playlistCache';
import type { DeviceProfile } from '../utils/deviceProfile';
import type { PlaylistDirectoryStatus } from '../utils/playlistLoadStatus';
import { ChannelBrandMark } from './ChannelBrandMark';
import { HlsPlayer } from './HlsPlayer';
import liveTvBackdrop from '../assets/images/channel_news_studio_1796848327868.jpg';

const PILL_VISUALS: Record<LiveTvPillId, {
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  accent: string;
}> = {
  Todos: { icon: Tv, tone: 'from-cyan-950 via-blue-950 to-slate-950', accent: 'text-cyan-200' },
  Mundo: { icon: Globe, tone: 'from-sky-950 via-blue-950 to-slate-950', accent: 'text-sky-200' },
  Noticias: { icon: Newspaper, tone: 'from-rose-950 via-red-950 to-slate-950', accent: 'text-rose-200' },
  Cultura: { icon: BookOpen, tone: 'from-amber-950 via-orange-950 to-slate-950', accent: 'text-amber-200' },
  Entretenimiento: { icon: Clapperboard, tone: 'from-fuchsia-950 via-purple-950 to-slate-950', accent: 'text-fuchsia-200' },
  Documentales: { icon: FileVideo, tone: 'from-emerald-950 via-green-950 to-slate-950', accent: 'text-emerald-200' },
  Comedia: { icon: Laugh, tone: 'from-fuchsia-950 via-purple-950 to-slate-950', accent: 'text-fuchsia-200' },
  Cocina: { icon: ChefHat, tone: 'from-orange-950 via-amber-950 to-slate-950', accent: 'text-orange-200' },
  Viajes: { icon: Plane, tone: 'from-sky-950 via-cyan-950 to-slate-950', accent: 'text-sky-200' },
  Ciencia: { icon: FlaskConical, tone: 'from-emerald-950 via-teal-950 to-slate-950', accent: 'text-emerald-200' },
  Educación: { icon: GraduationCap, tone: 'from-blue-950 via-indigo-950 to-slate-950', accent: 'text-blue-200' },
  Negocios: { icon: Briefcase, tone: 'from-indigo-950 via-slate-900 to-slate-950', accent: 'text-indigo-200' },
  Clima: { icon: Cloud, tone: 'from-sky-950 via-slate-900 to-slate-950', accent: 'text-sky-200' },
  'TV clásica': { icon: Tv, tone: 'from-amber-950 via-yellow-950 to-slate-950', accent: 'text-amber-200' },
  Autos: { icon: CarFront, tone: 'from-slate-800 via-zinc-900 to-slate-950', accent: 'text-slate-200' },
  'Cargar listas M3U': { icon: ListPlus, tone: 'from-slate-800 via-slate-900 to-slate-950', accent: 'text-slate-200' },
};

interface LiveTvViewProps {
  baseChannels: Channel[];
  activeChannel: Channel | null;
  favoriteIds: string[];
  autoPlayOnSelect: boolean;
  initialFilterGroup?: string | null;
  deviceProfile?: DeviceProfile | null;
  onSelectChannel: (channel: Channel) => void;
  onPlaybackStarted?: (channel: Channel) => void;
  onToggleFavorite: (channel: Channel) => void;
  onOpenImportModal: () => void;
  selectedCountryCode: string;
  selectedCountryName: string;
  isCountryLoading: boolean;
  countryDirectoryStatus: PlaylistDirectoryStatus;
  countryDirectoryError: string | null;
  onRetryCountryDirectory: () => void;
  onCountryChange: (country: string) => void;
}

interface LiveChannelCardProps {
  channel: Channel;
  isSelected: boolean;
  isFavorite: boolean;
  healthStatus?: 'checking' | 'ready' | 'unavailable' | 'inconclusive';
  isCheckingHealth: boolean;
  failedLogo?: boolean;
  onSelect: (channel: Channel) => void;
  onToggleFavorite: (channel: Channel) => void;
  onCheckHealth: (channel: Channel) => void;
  onImageError: (channelId: string) => void;
}

const LiveChannelCard = React.memo<LiveChannelCardProps>(({
  channel,
  isSelected,
  isFavorite,
  healthStatus,
  isCheckingHealth,
  failedLogo,
  onSelect,
  onToggleFavorite,
  onCheckHealth,
  onImageError,
}) => {
  const [epgInfo, setEpgInfo] = useState<EpgNowNext | null>(null);
  const epgUrl = channel.epgUrl;
  const tvgId = channel.tvgId;
  const hasCurrentProgramme = Boolean(epgInfo?.current);

  const [epgNow, setEpgNow] = useState(() => Date.now());

  useEffect(() => {
    let active = true;
    setEpgInfo(null);
    if (!epgUrl || !tvgId) {
      return () => { active = false; };
    }

    const refreshGuide = () => {
      void getChannelEpgNowNext({ epgUrl, tvgId })
        .then((info) => { if (active) setEpgInfo(info); })
        .catch(() => { if (active) setEpgInfo(null); });
    };

    refreshGuide();
    const refreshTimer = window.setInterval(refreshGuide, 15 * 60 * 1000);
    return () => {
      active = false;
      window.clearInterval(refreshTimer);
    };
  }, [epgUrl, tvgId]);

  useEffect(() => {
    if (!hasCurrentProgramme) return;
    const timer = window.setInterval(() => setEpgNow(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, [hasCurrentProgramme]);

  return (
  <div
    className={`live-channel-card miltv-grid-card group relative flex flex-col items-center justify-between rounded-2xl border p-4 text-center transition duration-200 ${
      isSelected
        ? 'is-selected miltv-panel border-[var(--border-neon)] shadow-[var(--glow-active)]'
        : 'miltv-card'
    }`}
  >
    <button
      type="button"
      onClick={() => onToggleFavorite(channel)}
      aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      className={`tv-focus absolute top-2.5 right-2.5 rounded-lg p-1 transition ${
        isFavorite
          ? 'text-amber-400 opacity-100'
          : 'text-slate-400 opacity-100 transition-colors hover:text-[var(--accent-cyan)]'
      }`}
    >
      <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
    </button>

    <button
      type="button"
      onClick={() => onSelect(channel)}
      className="tv-focus flex w-full flex-1 flex-col items-center justify-center rounded-xl py-1"
    >
      <div className="live-channel-art mb-3 flex h-24 w-full items-center justify-center overflow-hidden rounded-xl px-4 py-3">
        <ChannelBrandMark
          channel={channel}
          failedLogo={failedLogo}
          onImageError={() => onImageError(channel.id)}
        />
      </div>

      <h3 className="w-full truncate font-display text-sm font-bold text-white">
        {channel.name}
      </h3>
      <p className="mt-0.5 w-full truncate text-[11px] font-medium text-slate-300/80">
        {channel.country && channel.country !== 'Sin país'
          ? `${channel.country} · ${channel.group}`
          : channel.group}
      </p>
      {epgInfo && (epgInfo.current || epgInfo.next) && (
        <div className="mt-2 w-full rounded-lg border border-white/10 bg-black/20 px-2 py-1.5 text-left" aria-label="Guía de programación">
          {epgInfo.current ? (
            <>
              <div className="flex items-center justify-between gap-2">
                <p className="text-[9px] font-extrabold tracking-wider text-[var(--accent-cyan)]">AHORA</p>
                <span className="text-[9px] tabular-nums text-slate-400">
                  {formatEpgTime(epgInfo.current.start)} – {formatEpgTime(epgInfo.current.stop)}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[10px] font-semibold text-white" title={epgInfo.current.title}>{epgInfo.current.title}</p>
              {epgInfo.current.description ? (
                <p className="mt-0.5 line-clamp-2 text-[9px] leading-snug text-slate-400" title={epgInfo.current.description}>{epgInfo.current.description}</p>
              ) : null}
              {getEpgProgrammeProgress(epgInfo.current, epgNow) !== null ? (
                <div
                  className="mt-1.5 h-1 overflow-hidden rounded-full bg-white/10"
                  role="progressbar"
                  aria-label={`Progreso de ${epgInfo.current.title}`}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={getEpgProgrammeProgress(epgInfo.current, epgNow) ?? 0}
                >
                  <div
                    className="h-full rounded-full bg-[var(--accent-cyan)] transition-[width] duration-500"
                    style={{ width: `${getEpgProgrammeProgress(epgInfo.current, epgNow) ?? 0}%` }}
                  />
                </div>
              ) : null}
            </>
          ) : null}
          {epgInfo.next ? (
            <p className="mt-1 truncate text-[9px] text-slate-300" title={epgInfo.next.title}>
              <span className="font-bold text-slate-400">{epgInfo.current ? 'SIGUE' : 'PRÓXIMO'} · </span>
              {formatEpgTime(epgInfo.next.start)} · {epgInfo.next.title}
            </p>
          ) : null}
        </div>
      )}
    </button>

    <div className="live-channel-status mt-3 flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
      <span className={`text-[9px] font-semibold ${
        healthStatus === 'ready'
          ? 'text-emerald-300'
          : healthStatus === 'unavailable'
            ? 'text-rose-300'
            : healthStatus === 'inconclusive' || healthStatus === 'checking'
              ? 'text-amber-200'
              : 'text-slate-400'
      }`}>
        {healthStatus === 'ready'
          ? 'Accesible en este navegador'
          : healthStatus === 'unavailable'
            ? 'No accesible desde este navegador'
            : healthStatus === 'inconclusive'
              ? 'No se pudo verificar (CORS/red)'
              : healthStatus === 'checking'
                ? 'Comprobando señal…'
                : 'Estado sin verificar'}
      </span>
      <button
        type="button"
        onClick={() => onCheckHealth(channel)}
        disabled={isCheckingHealth}
        className="tv-focus inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-neon)] px-2 py-1 text-[9px] font-semibold text-white disabled:opacity-50"
        aria-label={`Comprobar señal de ${channel.name}`}
      >
        <RefreshCw className={`h-3 w-3 ${isCheckingHealth ? 'animate-spin' : ''}`} />
        Probar
      </button>
    </div>
  </div>
  );
});

export const LiveTvView: React.FC<LiveTvViewProps> = ({
  baseChannels,
  activeChannel,
  favoriteIds,
  autoPlayOnSelect,
  initialFilterGroup,
  deviceProfile,
  onSelectChannel,
  onPlaybackStarted,
  onToggleFavorite,
  onOpenImportModal,
  selectedCountryCode,
  selectedCountryName,
  isCountryLoading,
  countryDirectoryStatus,
  countryDirectoryError,
  onRetryCountryDirectory,
  onCountryChange,
}) => {
  const [activePill, setActivePill] = useState<LiveTvPillId>('Todos');
  const [selectedPlaylist, setSelectedPlaylist] = useState<PlaylistSource | null>(null);
  const [countrySelectorOpen, setCountrySelectorOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const [loadedChannels, setLoadedChannels] = useState<Channel[]>([]);
  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);
  const [playlistNotice, setPlaylistNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const [channelHealth, setChannelHealth] = useState<Record<string, 'checking' | 'ready' | 'unavailable' | 'inconclusive'>>({});
  const [checkingChannelIds, setCheckingChannelIds] = useState<string[]>([]);

  const playlistAbortRef = useRef<AbortController | null>(null);
  const playlistRequestSeqRef = useRef(0);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  const publicBaseChannels = useMemo(
    () => baseChannels.filter((ch) => !ch.isAdult),
    [baseChannels]
  );

  const checkChannelHealth = useCallback(async (channel: Channel) => {
    setCheckingChannelIds((current) => (current.includes(channel.id) ? current : [...current, channel.id]));
    setChannelHealth((current) => ({ ...current, [channel.id]: 'checking' }));
    const health = await checkStreamInBrowser(channel.streamUrl);
    setChannelHealth((current) => ({ ...current, [channel.id]: health }));
    setCheckingChannelIds((current) => current.filter((id) => id !== channel.id));
  }, []);

  useEffect(() => {
    return () => {
      playlistAbortRef.current?.abort();
    };
  }, []);

  const handleLoadPlaylist = useCallback(async (source: PlaylistSource) => {
    playlistAbortRef.current?.abort();
    const controller = new AbortController();
    playlistAbortRef.current = controller;
    const requestSeq = ++playlistRequestSeqRef.current;

    setSelectedPlaylist(source);
    if (source.scope === 'country') onCountryChange(source.label);
    setLoadedChannels([]);
    setIsLoadingPlaylist(true);
    setPlaylistNotice(null);
    setVisibleLimit(25);

    try {
      const result = await fetchPlaylistChannelsCached(source, controller.signal);
      if (controller.signal.aborted || playlistRequestSeqRef.current !== requestSeq) return;

      if (source.scope === 'country') {
        const strictCountryChannels = filterChannelsStrictlyByCountry(
          result.channels,
          source.id,
          source.label
        );
        setLoadedChannels(strictCountryChannels);
      } else {
        setLoadedChannels(result.channels);
        if (result.status === 'empty') {
          setPlaylistNotice(`No hay señales disponibles en la lista ${source.label}.`);
        }
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      if (playlistRequestSeqRef.current !== requestSeq) return;
      setPlaylistNotice(
        source.scope === 'country'
          ? `No se pudo consultar el directorio de ${source.label}. Revisá tu conexión e intentá nuevamente.`
          : `No se pudo descargar la lista externa de ${source.label}. Revisá la conexión o probá otra lista.`
      );
      setLoadedChannels([]);
    } finally {
      if (playlistRequestSeqRef.current === requestSeq) {
        setIsLoadingPlaylist(false);
      }
    }
  }, [onCountryChange]);

  const handleResetFilters = useCallback(() => {
    playlistAbortRef.current?.abort();
    playlistRequestSeqRef.current += 1;
    setIsLoadingPlaylist(false);
    setActivePill('Todos');
    setSelectedPlaylist(null);
    setLoadedChannels([]);
    setPlaylistNotice(null);
    setSearchQuery('');
    setVisibleLimit(25);
  }, []);

  useEffect(() => {
    if (!initialFilterGroup) return;
    if (initialFilterGroup === 'Países') {
      handleResetFilters();
      setCountrySelectorOpen(true);
      return;
    }
    if (initialFilterGroup === 'Cultura') {
      setActivePill('Cultura');
      const culturePl = CATEGORY_PLAYLISTS.find((p) => p.id === 'culture');
      if (culturePl) void handleLoadPlaylist(culturePl);
      return;
    }
    handleResetFilters();
  }, [handleLoadPlaylist, handleResetFilters, initialFilterGroup]);

  const handlePillClick = (pill: LiveTvPillId, playlistId?: string) => {
    if (pill === 'Cargar listas M3U') {
      handleResetFilters();
      onOpenImportModal();
      return;
    }
    if (pill === 'Todos') {
      handleResetFilters();
      return;
    }
    setActivePill(pill);
    setVisibleLimit(25);
    if (playlistId) {
      const source = CATEGORY_PLAYLISTS.find((p) => p.id === playlistId)
        || GLOBAL_PLAYLISTS.find((p) => p.id === playlistId);
      if (source) {
        void handleLoadPlaylist(source);
      }
    }
  };

  const activePool = useMemo(() => {
    if (selectedPlaylist?.scope === 'country') {
      const localCountryMatches = filterChannelsForCountryScope(
        publicBaseChannels,
        selectedPlaylist.id,
        selectedPlaylist.label
      );
      return filterChannelsForCountryScope(
        [...localCountryMatches, ...loadedChannels],
        selectedPlaylist.id,
        selectedPlaylist.label
      );
    }

    if (activePill === 'Todos' && !selectedPlaylist) {
      return filterChannelsForCountryScope(publicBaseChannels, selectedCountryCode, selectedCountryName);
    }

    const matchingLocal = filterChannelsForCountryScope(
      publicBaseChannels.filter((ch) => matchesLiveTvCategory(ch, activePill)),
      selectedCountryCode,
      selectedCountryName
    );
    if (loadedChannels.length > 0) {
      // The Free-TV directory is merged with local channels; apply the same public-tier
      // rule to both sources so premium-tagged entries cannot leak into the Mundo pill.
      const pillLoadedChannels = activePill === 'Mundo'
        ? loadedChannels.filter((channel) => matchesLiveTvCategory(channel, activePill))
        : loadedChannels;
      const taggedLoaded = filterChannelsForCountryScope(
        pillLoadedChannels,
        selectedCountryCode,
        selectedCountryName
      );
      return dedupeChannelsByStreamUrl([...matchingLocal, ...taggedLoaded]);
    }
    return dedupeChannelsByStreamUrl(matchingLocal);
  }, [activePill, loadedChannels, publicBaseChannels, selectedPlaylist, selectedCountryCode, selectedCountryName]);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activePool;
    return activePool.filter(
      (ch) =>
        ch.name.toLowerCase().includes(q) ||
        ch.group.toLowerCase().includes(q) ||
        (ch.description || '').toLowerCase().includes(q) ||
        (ch.country || '').toLowerCase().includes(q)
    );
  }, [activePool, searchQuery]);

  const displayedChannels = useMemo(
    () => filteredChannels.slice(0, visibleLimit),
    [filteredChannels, visibleLimit]
  );

  const groupedDisplayedChannels = useMemo(() => {
    const groups = new Map<string, Channel[]>();
    for (const channel of displayedChannels) {
      const country = getCanonicalChannelCountryName(channel);
      const current = groups.get(country) || [];
      current.push(channel);
      groups.set(country, current);
    }
    return Array.from(groups.entries()).sort(([left], [right]) => left.localeCompare(right, 'es'));
  }, [displayedChannels]);

  // When a country is selected, keep the player scoped strictly to that country's channels.
  const safeActiveChannel = useMemo(() => {
    if (selectedCountryCode !== 'ALL') {
      if (activeChannel && matchesSelectedCountry(activeChannel, selectedCountryCode, selectedCountryName)) {
        return activeChannel;
      }
      return activePool[0] || null;
    }
    if (activeChannel && matchesCountryScope(activeChannel, 'ALL')) return activeChannel;
    return activePool[0] || publicBaseChannels[0] || null;
  }, [activeChannel, activePool, publicBaseChannels, selectedCountryCode, selectedCountryName]);

  const handleStep = useCallback((dir: -1 | 1) => {
    const stepList = displayedChannels.length > 0 ? displayedChannels : activePool;
    if (stepList.length === 0) return;
    const idx = stepList.findIndex((c) => c.id === safeActiveChannel?.id);
    const nextIdx = idx === -1 ? 0 : (idx + dir + stepList.length) % stepList.length;
    onSelectChannel(stepList[nextIdx]);
  }, [activePool, displayedChannels, onSelectChannel, safeActiveChannel?.id]);

  const handleLogoError = useCallback((channelId: string) => {
    setFailedLogos((prev) => (prev[channelId] ? prev : { ...prev, [channelId]: true }));
  }, []);

  const filteredCountryList = useMemo(() => {
    const q = countryQuery.trim().toLocaleLowerCase('es');
    if (!q) return COUNTRY_PLAYLISTS;
    return COUNTRY_PLAYLISTS.filter((country) =>
      `${country.label} ${country.id}`.toLocaleLowerCase('es').includes(q)
    );
  }, [countryQuery]);

  return (
    <div className="live-tv-experience-v6 space-y-5 pb-20 md:pb-6">
      <section className="live-tv-v6-heading" aria-label="Canales en vivo">
        <div className="live-tv-v6-heading-art" aria-hidden="true"><img src={liveTvBackdrop} alt="" loading="lazy" decoding="async" /></div>
        <div className="live-tv-v6-heading-copy">
          <span>MILTVPLUS · TRANSMISIÓN EN DIRECTO</span>
          <h1>Canales en Vivo</h1>
          <p>Explorá señales internacionales, elegí tu país y disfrutá la programación disponible.</p>
        </div>
        <div className="live-tv-v6-live-badge"><span aria-hidden="true" />EN VIVO</div>
      </section>

      {/* Main Panoramic Live Video Player */}
      {safeActiveChannel && (
        <div className="live-tv-v6-player">
        <HlsPlayer
          channel={safeActiveChannel}
          isFavorite={favoriteSet.has(safeActiveChannel.id)}
          autoPlay={autoPlayOnSelect}
          isLive
          compactStage
          deviceProfile={deviceProfile}
          onToggleFavorite={() => onToggleFavorite(safeActiveChannel)}
          onPlaybackStarted={onPlaybackStarted}
          onPrev={() => handleStep(-1)}
          onNext={() => handleStep(1)}
        />
        </div>
      )}

      {/* Live TV Category Filters & Country Selector */}
      <div className="live-tv-v6-filter-shell flex flex-wrap items-center justify-between gap-3">
        <div className="live-tv-filter-rail live-tv-v6-category-list" role="region" aria-label="Filtros de televisión en vivo">
          {LIVE_TV_PILL_FILTERS.map((pill) => {
            const isActive = selectedPlaylist?.scope !== 'country' && activePill === pill.id;
            const visual = PILL_VISUALS[pill.id];
            const Icon = visual.icon;
            const isImportAction = pill.id === 'Cargar listas M3U';
            return (
              <button
                key={pill.id}
                type="button"
                aria-pressed={isImportAction ? undefined : isActive}
                onClick={() => handlePillClick(pill.id, pill.playlistId)}
                className={`tv-focus live-tv-v6-category-card group relative isolate flex min-h-[82px] items-center gap-2.5 overflow-hidden rounded-xl border bg-gradient-to-br ${visual.tone} p-3 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-white/45 hover:shadow-lg ${
                  isActive ? 'border-white/65 ring-1 ring-white/25' : 'border-white/15'
                }`}
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-black/10 via-black/25 to-black/65" />
                <span aria-hidden="true" className="pointer-events-none absolute -right-4 -top-5 -z-10 h-20 w-20 rounded-full border border-white/10 bg-white/5" />
                <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/30 ${visual.accent}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-[11px] font-extrabold leading-snug text-white sm:text-xs">{pill.label}</span>
                  <span className={`mt-1 block text-[9px] font-semibold leading-tight ${visual.accent}`}>
                    {isImportAction ? 'Importar playlist' : isActive ? 'Filtro activo' : 'Ver canales'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowSearchBar((s) => !s)}
            aria-label="Buscar canal"
            className={`tv-focus flex h-9 w-9 items-center justify-center rounded-full border transition ${
              showSearchBar
                ? 'border-[var(--accent-cyan)] bg-[var(--accent)] text-white'
                : 'border-[var(--border-neon)]/60 bg-[#071534]/75 text-slate-200 hover:text-white'
            }`}
          >
            <Search className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => setCountrySelectorOpen((open) => !open)}
            aria-expanded={countrySelectorOpen}
            className={`tv-focus inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition ${
              selectedPlaylist?.scope === 'country'
                ? 'miltv-active-btn border-[var(--accent-cyan)] text-white'
                : 'border-[var(--border-neon)]/80 bg-[#071534]/85 text-white hover:border-[var(--accent-cyan)] hover:bg-[var(--accent)]'
            }`}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Elegí país: {selectedCountryName}</span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {showSearchBar && (
        <div className="live-tv-v6-search miltv-card flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
          <Search className="h-4 w-4 text-[var(--accent-cyan)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              setVisibleLimit(25);
            }}
            placeholder={
              selectedPlaylist?.scope === 'country'
                ? `Buscar canal en ${selectedPlaylist.label}...`
                : 'Buscar canal o señal disponible...'
            }
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      )}

      {countrySelectorOpen && (
        <section className="live-tv-v6-country-panel miltv-panel space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Globe className="h-4 w-4 text-[var(--accent-cyan)]" />
              <span>Elegí país para filtrar toda MILTVPLUS sin mezclar canales</span>
            </div>
            <span className="text-[10px] text-slate-400">{COUNTRY_PLAYLISTS.length} países y territorios</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[#040B1A] px-3 py-2">
            <Search className="h-4 w-4 text-[var(--accent-cyan)]" />
            <input
              type="search"
              value={countryQuery}
              onChange={(event) => setCountryQuery(event.target.value)}
              placeholder="Buscar país…"
              className="w-full bg-transparent text-sm text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>
          <button
            type="button"
            onClick={() => {
              onCountryChange('Todos los países');
              setCountrySelectorOpen(false);
              setCountryQuery('');
              setSearchQuery('');
              handleResetFilters();
            }}
            className={`tv-focus mb-2 flex w-full items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${selectedCountryCode === 'ALL' ? 'miltv-active-btn border-[var(--accent-cyan)] text-white' : 'border-[var(--border-subtle)] bg-[#040B1A]/75 text-slate-200 hover:border-[var(--accent-cyan)]'}`}
          >
            <Globe className="h-4 w-4" />
            Todos los países · catálogo internacional
          </button>
          <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
            {filteredCountryList.map((country) => (
              <button
                key={country.id}
                type="button"
                onClick={() => {
                  setActivePill('Todos');
                  setCountrySelectorOpen(false);
                  setCountryQuery('');
                  setSearchQuery('');
                  void handleLoadPlaylist(country);
                }}
                className={`tv-focus flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${
                  selectedCountryCode === country.id.toUpperCase()
                    ? 'miltv-active-btn border-[var(--accent-cyan)] text-white'
                    : 'border-[var(--border-subtle)] bg-[#040B1A]/75 text-slate-200 hover:border-[var(--accent-cyan)]'
                }`}
              >
                <img
                  src={getCountryFlagUrl(country.id)}
                  alt={`Bandera de ${country.label}`}
                  loading="lazy"
                  decoding="async"
                  width="24"
                  height="16"
                  className="h-4 w-6 shrink-0 rounded-sm object-cover"
                />
                <span className="truncate">{country.label}</span>
              </button>
            ))}
          </div>
          {filteredCountryList.length === 0 && (
            <p className="py-4 text-center text-xs text-slate-400">No se encontró ese país.</p>
          )}
          <p className="text-[10px] leading-relaxed text-slate-400">
            En un país se muestran únicamente señales con país identificado y coincidente. «Todos los países» habilita el catálogo internacional.
          </p>
        </section>
      )}

      {selectedCountryCode !== 'ALL' && (
        <div className="live-tv-v6-country-info miltv-card flex flex-wrap items-center justify-between gap-3 rounded-2xl px-4 py-3">
          <div className="flex items-center gap-3">
            <img
              src={getCountryFlagUrl(selectedCountryCode.toLowerCase())}
              alt={`Bandera de ${selectedCountryName}`}
              width="28"
              height="20"
              className="h-5 w-7 rounded-sm object-cover"
            />
            <div>
              <p className="text-sm font-bold text-white">
                Canales exclusivos de {selectedCountryName}
              </p>
              <p className="text-[11px] text-[var(--text-secondary)]">
                {isLoadingPlaylist
                  ? 'Consultando directorio del país...'
                  : `${filteredChannels.length} ${filteredChannels.length === 1 ? 'canal disponible' : 'canales disponibles'} en ${selectedCountryName}`}
              </p>
            </div>
          </div>
          <span className="text-[11px] text-[var(--text-secondary)]">Para cambiar de país, usá «Elegí país».</span>
        </div>
      )}

      {playlistNotice && (
        <div className="live-tv-v6-notice rounded-xl border border-amber-400/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
          {playlistNotice}
        </div>
      )}

      {!selectedPlaylist && (countryDirectoryStatus === 'partial' || countryDirectoryStatus === 'empty' || countryDirectoryStatus === 'error') && (
        <div className="live-tv-v6-warning miltv-panel flex flex-col gap-3 rounded-2xl border border-amber-400/25 bg-amber-950/15 p-4 sm:flex-row sm:items-center sm:justify-between" role="status" aria-live="polite">
          <div className="flex min-w-0 items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" aria-hidden="true" />
            <div className="min-w-0">
              <p className="text-xs font-bold text-amber-100">Directorio de {selectedCountryName}</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-100/80">{countryDirectoryError || 'No se pudo completar la carga del directorio. Las señales destacadas siguen disponibles.'}</p>
            </div>
          </div>
          <button type="button" onClick={onRetryCountryDirectory} className="tv-focus inline-flex shrink-0 items-center justify-center gap-2 rounded-full border border-amber-200/30 px-4 py-2 text-xs font-bold text-amber-100 hover:bg-amber-200/10">
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />Reintentar
          </button>
        </div>
      )}

      {/* Channel Grid */}
      {isLoadingPlaylist || isCountryLoading ? (
        <div className="miltv-panel flex items-center justify-center gap-3 rounded-2xl p-12 text-sm text-white">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" />
          <span>{isLoadingPlaylist ? `Cargando canales desde ${selectedPlaylist?.label || 'la lista seleccionada'}...` : `Cargando canales de ${selectedCountryName}...`}</span>
        </div>
      ) : displayedChannels.length === 0 ? (
        <div className="miltv-panel flex flex-col items-center justify-center rounded-2xl p-12 text-center">
          <Tv className="mb-3 h-8 w-8 text-[var(--accent-cyan)]" />
          <p className="font-display text-base font-bold text-white">
            {selectedCountryCode !== 'ALL'
              ? `No hay canales disponibles para ${selectedCountryName}`
              : 'No se encontraron canales disponibles para esta categoría'}
          </p>
          <p className="mt-1 max-w-md text-xs text-[var(--text-secondary)]">
            {selectedCountryCode !== 'ALL'
              ? 'No existen señales con país verificable para esta selección. No se muestran canales de otros países.'
              : 'Probá con otro filtro o volvé al listado principal de TV en Vivo.'}
          </p>
          <button
            type="button"
            onClick={handleResetFilters}
            className="mt-4 rounded-full miltv-active-btn px-5 py-2 text-xs font-semibold text-white"
          >
            {selectedCountryCode === 'ALL' ? 'Volver a todos los canales' : `Ver canales de ${selectedCountryName}`}
          </button>
        </div>
      ) : (
        <>
          <div className="live-tv-v6-channels space-y-5">
            {groupedDisplayedChannels.map(([country, channels]) => (
              <section key={country} className="space-y-3">
                {selectedCountryCode === 'ALL' && (
                  <h2 className="border-b border-[var(--border-neon)]/60 pb-2 text-sm font-bold text-white">{country}</h2>
                )}
                <div className="live-channel-rail live-tv-v6-channel-rail" role="region" aria-label={`Canales de ${country}`}>
                  {channels.map((ch) => (
                    <LiveChannelCard
                      key={ch.id}
                      channel={ch}
                      isSelected={safeActiveChannel?.id === ch.id}
                      isFavorite={favoriteSet.has(ch.id)}
                      healthStatus={channelHealth[ch.id]}
                      isCheckingHealth={checkingChannelIds.includes(ch.id)}
                      failedLogo={failedLogos[ch.id]}
                      onSelect={onSelectChannel}
                      onToggleFavorite={onToggleFavorite}
                      onCheckHealth={checkChannelHealth}
                      onImageError={handleLogoError}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>

          {filteredChannels.length > visibleLimit && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleLimit((n) => n + 25)}
                className="tv-focus rounded-full border border-[var(--border-neon)] bg-[#071534]/85 px-6 py-2 text-xs font-semibold text-white hover:bg-[var(--accent)]"
              >
                Cargar más canales ({displayedChannels.length} de {filteredChannels.length})
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
