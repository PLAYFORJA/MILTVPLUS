import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Globe, Loader2, RefreshCw, Search, Star, Tv } from 'lucide-react';
import {
  CATEGORY_PLAYLISTS,
  COUNTRY_PLAYLISTS,
  GLOBAL_PLAYLISTS,
} from '../data/playlists';
import { Channel, PlaylistSource } from '../types/tv';
import { getCountryFlagUrl } from '../data/countries';
import { parseM3uPlaylist } from '../utils/m3uParser';
import { ChannelBrandMark } from './ChannelBrandMark';
import { HlsPlayer } from './HlsPlayer';

interface LiveTvViewProps {
  baseChannels: Channel[];
  activeChannel: Channel | null;
  favoriteIds: string[];
  autoPlayOnSelect: boolean;
  initialFilterGroup?: string | null;
  onSelectChannel: (channel: Channel) => void;
  onToggleFavorite: (channel: Channel) => void;
  onOpenImportModal: () => void;
}

type PillFilterId =
  | 'Todos'
  | 'Mundo'
  | 'Deportes'
  | 'Noticias'
  | 'Cine y Series'
  | 'Infantil'
  | 'Música'
  | 'Cargar listas M3U';

const LIVE_PILL_FILTERS: { id: PillFilterId; label: string; playlistId?: string }[] = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Mundo', label: 'Mundo · Free-TV', playlistId: 'free-tv' },
  { id: 'Deportes', label: 'Deportes', playlistId: 'sports' },
  { id: 'Noticias', label: 'Noticias', playlistId: 'news' },
  { id: 'Cine y Series', label: 'Cine y Series', playlistId: 'movies' },
  { id: 'Infantil', label: 'Infantil', playlistId: 'kids' },
  { id: 'Música', label: 'Música', playlistId: 'music' },
  { id: 'Cargar listas M3U', label: 'Cargar listas M3U' },
];


function dedupeChannelsByStreamUrl(channels: Channel[]): Channel[] {
  const seen = new Set<string>();
  return channels.filter((channel) => {
    const key = channel.streamUrl.trim() || `id:${channel.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

async function fetchPlaylistViaProxyOrDirect(url: string): Promise<string> {
  try {
    const proxyRes = await fetch(`/api/iptv/playlist?url=${encodeURIComponent(url)}`);
    if (proxyRes.ok) {
      return await proxyRes.text();
    }
  } catch {
    // Fallback to direct fetch (e.g. Capacitor native WebView without local Express)
  }
  const directRes = await fetch(url);
  if (!directRes.ok) {
    throw new Error(`HTTP ${directRes.status}`);
  }
  return await directRes.text();
}

async function checkHlsStreamInBrowser(rawUrl: string): Promise<boolean> {
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 10000);

  try {
    const fetchPlaylist = async (url: string) => {
      const response = await fetch(url, {
        cache: 'no-store',
        signal: controller.signal,
        headers: { Accept: 'application/vnd.apple.mpegurl, application/x-mpegURL, */*' },
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const content = await response.text();
      if (!content.trimStart().startsWith('#EXTM3U')) throw new Error('Manifiesto HLS inválido');
      return { response, content, url };
    };

    let playlist = await fetchPlaylist(rawUrl);
    const lines = playlist.content.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
    const isMaster = lines.some((line) => line.startsWith('#EXT-X-STREAM-INF'));
    if (isMaster) {
      const variantUrl = lines.find((line) => !line.startsWith('#'));
      if (!variantUrl) return false;
      playlist = await fetchPlaylist(new URL(variantUrl, playlist.url).toString());
    }

    const segmentUrl = playlist.content
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => line && !line.startsWith('#'));
    if (!segmentUrl) return false;

    const segmentResponse = await fetch(new URL(segmentUrl, playlist.url).toString(), {
      cache: 'no-store',
      signal: controller.signal,
      headers: { Range: 'bytes=0-1023' },
    });
    if (!segmentResponse.ok) return false;
    await segmentResponse.body?.cancel();
    return true;
  } catch {
    // Browser fetch enforces CORS, unlike a server-side probe. A successful check
    // therefore confirms that this browser can access the manifest and first segment.
    return false;
  } finally {
    window.clearTimeout(timeout);
  }
}

export const LiveTvView: React.FC<LiveTvViewProps> = ({
  baseChannels,
  activeChannel,
  favoriteIds,
  autoPlayOnSelect,
  initialFilterGroup,
  onSelectChannel,
  onToggleFavorite,
  onOpenImportModal,
}) => {
  const [activePill, setActivePill] = useState<PillFilterId>('Todos');
  const [selectedPlaylist, setSelectedPlaylist] = useState<PlaylistSource | null>(null);
  const [selectedCountry, setSelectedCountry] = useState<string | null>(null);
  const [countrySelectorOpen, setCountrySelectorOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const [loadedChannels, setLoadedChannels] = useState<Channel[]>([]);
  const [isLoadingPlaylist, setIsLoadingPlaylist] = useState(false);
  const [playlistNotice, setPlaylistNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchBar, setShowSearchBar] = useState(false);
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const [featuredHealth, setFeaturedHealth] = useState<Record<string, 'checking' | 'ready' | 'unavailable' | 'unknown'>>({});
  const [isCheckingFeaturedHealth, setIsCheckingFeaturedHealth] = useState(false);
  const [channelHealth, setChannelHealth] = useState<Record<string, 'checking' | 'ready' | 'unavailable'>>({});
  const [checkingChannelIds, setCheckingChannelIds] = useState<string[]>([]);

  const publicBaseChannels = useMemo(
    () => baseChannels.filter((ch) => !ch.isAdult),
    [baseChannels]
  );

  const safeActiveChannel = useMemo(() => {
    if (activeChannel && !activeChannel.isAdult) return activeChannel;
    return publicBaseChannels[0] || null;
  }, [activeChannel, publicBaseChannels]);

  // Keep the four curated public signals visible before the large community directory.
  // The health endpoint checks the HLS manifest, CORS headers and first media segment.
  const featuredPublicChannels = useMemo(
    () => publicBaseChannels.filter((channel) => channel.id.startsWith('featured-')),
    [publicBaseChannels]
  );

  const checkFeaturedHealth = useCallback(async () => {
    setIsCheckingFeaturedHealth(true);
    const results = await Promise.all(featuredPublicChannels.map(async (channel) => {
      try {
        const response = await fetch(`/api/iptv/health?url=${encodeURIComponent(channel.streamUrl)}`, { cache: 'no-store' });
        if (!response.ok) return [channel.id, 'unknown'] as const;
        const result = await response.json() as { playable?: boolean };
        return [channel.id, result.playable ? 'ready' : 'unavailable'] as const;
      } catch {
        return [channel.id, 'unknown'] as const;
      }
    }));
    setFeaturedHealth(Object.fromEntries(results));
    setIsCheckingFeaturedHealth(false);
  }, [featuredPublicChannels]);

  const checkChannelHealth = useCallback(async (channel: Channel) => {
    setCheckingChannelIds((current) => current.includes(channel.id) ? current : [...current, channel.id]);
    setChannelHealth((current) => ({ ...current, [channel.id]: 'checking' }));
    const playable = await checkHlsStreamInBrowser(channel.streamUrl);
    setChannelHealth((current) => ({ ...current, [channel.id]: playable ? 'ready' : 'unavailable' }));
    setCheckingChannelIds((current) => current.filter((id) => id !== channel.id));
  }, []);

  useEffect(() => {
    void checkFeaturedHealth();
  }, [checkFeaturedHealth]);

  const handleLoadPlaylist = useCallback(async (source: PlaylistSource) => {
    setSelectedPlaylist(source);
    setSelectedCountry(source.scope === 'country' ? source.id : null);
    setIsLoadingPlaylist(true);
    setPlaylistNotice(null);
    setVisibleLimit(25);

    try {
      const text = await fetchPlaylistViaProxyOrDirect(source.url);
      const parsed = parseM3uPlaylist(
        text,
        source.scope === 'category' ? source.label : 'Otros',
        source.scope === 'country' ? source.label : 'Sin país'
      ).map((channel) => source.scope === 'country' ? { ...channel, country: source.label } : channel);
      if (parsed.length === 0) {
        throw new Error('Lista vacía');
      }
      setLoadedChannels(parsed);
    } catch {
      setPlaylistNotice(
        `No se pudo descargar la lista externa de ${source.label}. Revisá la conexión o probá otra lista.`
      );
      setLoadedChannels([]);
    } finally {
      setIsLoadingPlaylist(false);
    }
  }, []);

  useEffect(() => {
    if (!initialFilterGroup) return;
    if (initialFilterGroup === 'Países') {
      setActivePill('Todos');
      setCountrySelectorOpen(true);
      return;
    }
    if (initialFilterGroup === 'Deportes') {
      setActivePill('Deportes');
      const sportsPl = CATEGORY_PLAYLISTS.find((p) => p.id === 'sports');
      if (sportsPl) void handleLoadPlaylist(sportsPl);
      return;
    }
    if (initialFilterGroup === 'Niños' || initialFilterGroup === 'Infantil') {
      setActivePill('Infantil');
      const kidsPl = CATEGORY_PLAYLISTS.find((p) => p.id === 'kids');
      if (kidsPl) void handleLoadPlaylist(kidsPl);
      return;
    }
    if (initialFilterGroup === 'Música') {
      setActivePill('Música');
      const musicPl = CATEGORY_PLAYLISTS.find((p) => p.id === 'music');
      if (musicPl) void handleLoadPlaylist(musicPl);
      return;
    }
    setActivePill('Todos');
  }, [handleLoadPlaylist, initialFilterGroup]);

  const handlePillClick = (pill: (typeof LIVE_PILL_FILTERS)[number]) => {
    if (pill.id === 'Cargar listas M3U') {
      setActivePill('Todos');
      setSelectedPlaylist(null);
      setSelectedCountry(null);
      setLoadedChannels([]);
      onOpenImportModal();
      return;
    }
    setActivePill(pill.id);
    setVisibleLimit(25);
    if (pill.id === 'Todos') {
      setSelectedCountry(null);
      setSelectedPlaylist(null);
      setLoadedChannels([]);
      setPlaylistNotice(null);
      return;
    }
    if (pill.playlistId) {
      const source = CATEGORY_PLAYLISTS.find((p) => p.id === pill.playlistId)
        || GLOBAL_PLAYLISTS.find((p) => p.id === pill.playlistId);
      if (source) {
        void handleLoadPlaylist(source);
      }
    }
  };

  const activePool = useMemo(() => {
    if (selectedPlaylist?.scope === 'country') {
      return loadedChannels.filter((channel) => !channel.isAdult && channel.country === selectedPlaylist.label);
    }

    if (activePill === 'Todos' && !selectedPlaylist) {
      return publicBaseChannels;
    }

    const matchesCategory = publicBaseChannels.filter((ch) => {
      const g = ch.group.toLowerCase();
      if (activePill === 'Deportes') return g.includes('deport');
      if (activePill === 'Noticias') return g.includes('notic');
      if (activePill === 'Cine y Series')
        return g.includes('cine') || g.includes('pel') || g.includes('series');
      if (activePill === 'Infantil')
        return g.includes('infantil') || g.includes('niñ') || g.includes('anim');
      if (activePill === 'Música') return g.includes('músic') || g.includes('music');
      return true;
    });

    if (loadedChannels.length > 0) {
      const taggedLoaded = loadedChannels.filter((channel) => !channel.isAdult).map((ch) => ({
        ...ch,
        description: ch.description || `${ch.group}${ch.country ? ` · ${ch.country}` : ''}`,
      }));
      return dedupeChannelsByStreamUrl([...taggedLoaded, ...matchesCategory]);
    }
    return dedupeChannelsByStreamUrl(matchesCategory);
  }, [activePill, loadedChannels, publicBaseChannels, selectedCountry, selectedPlaylist]);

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

  const displayedChannels = filteredChannels.slice(0, visibleLimit);

  const handleStep = (dir: -1 | 1) => {
    const stepList = displayedChannels.length > 0 ? displayedChannels : publicBaseChannels;
    if (stepList.length === 0) return;
    const idx = stepList.findIndex((c) => c.id === safeActiveChannel?.id);
    const nextIdx = idx === -1 ? 0 : (idx + dir + stepList.length) % stepList.length;
    onSelectChannel(stepList[nextIdx]);
  };

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      {/* Main Panoramic Live Video Player */}
      {safeActiveChannel && (
        <HlsPlayer
          channel={safeActiveChannel}
          isFavorite={favoriteIds.includes(safeActiveChannel.id)}
          autoPlay={autoPlayOnSelect}
          isLive
          compactStage
          onToggleFavorite={() => onToggleFavorite(safeActiveChannel)}
          onPrev={() => handleStep(-1)}
          onNext={() => handleStep(1)}
        />
      )}

      <section className="miltv-panel space-y-3 rounded-2xl p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-white">Canales públicos destacados</h2>
            <p className="mt-1 text-[11px] leading-relaxed text-[var(--text-secondary)]">
              Señales gratuitas configuradas para acceso directo. Se comprueban manifiesto HLS, CORS y primer segmento antes de mostrarlas como accesibles.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void checkFeaturedHealth()}
            disabled={isCheckingFeaturedHealth}
            className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] px-3 py-2 text-xs font-semibold text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isCheckingFeaturedHealth ? 'animate-spin' : ''}`} />
            {isCheckingFeaturedHealth ? 'Comprobando…' : 'Comprobar señales'}
          </button>
        </div>
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {featuredPublicChannels.map((channel) => {
            const status = featuredHealth[channel.id] || 'checking';
            const isFavorite = favoriteIds.includes(channel.id);
            return (
              <div key={channel.id} className="miltv-card flex min-w-0 items-center gap-3 rounded-xl border border-[var(--border-neon)]/50 p-3">
                <button
                  type="button"
                  onClick={() => onSelectChannel(channel)}
                  aria-label={`Reproducir ${channel.name}`}
                  className="tv-focus flex min-w-0 flex-1 items-center gap-3 text-left"
                >
                  <div className="flex h-10 w-12 shrink-0 items-center justify-center">
                    <ChannelBrandMark
                      channel={channel}
                      failedLogo={failedLogos[channel.id]}
                      onImageError={() => setFailedLogos((previous) => ({ ...previous, [channel.id]: true }))}
                    />
                  </div>
                  <span className="min-w-0">
                    <span className="block truncate text-xs font-bold text-white">{channel.name}</span>
                    <span className="mt-0.5 block truncate text-[10px] text-[var(--text-secondary)]">{channel.country} · {channel.group}</span>
                    <span className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-[9px] font-semibold ${
                      status === 'ready'
                        ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                        : status === 'unavailable'
                          ? 'border-rose-400/40 bg-rose-400/10 text-rose-200'
                          : 'border-amber-400/40 bg-amber-400/10 text-amber-100'
                    }`}>
                      {status === 'ready' ? 'Señal accesible' : status === 'unavailable' ? 'No accesible' : status === 'checking' ? 'Comprobando' : 'Sin verificar'}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onToggleFavorite(channel)}
                  aria-label={isFavorite ? `Quitar ${channel.name} de favoritos` : `Agregar ${channel.name} a favoritos`}
                  className={`tv-focus rounded-lg p-2 ${isFavorite ? 'text-amber-400' : 'text-slate-400 hover:text-amber-300'}`}
                >
                  <Star className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                </button>
              </div>
            );
          })}
        </div>
        <p className="text-[10px] leading-relaxed text-[var(--text-secondary)]">
          Esta comprobación técnica no garantiza que todos los dispositivos, regiones o conexiones puedan reproducir cada señal. El estado puede cambiar en cualquier momento.
        </p>
      </section>

      <div className="rounded-xl border border-sky-400/30 bg-sky-400/5 px-4 py-3 text-xs leading-relaxed text-sky-100">
        El directorio puede incluir señales que cambian o dejan de emitir. MILTVPLUS omite enlaces HTTP inseguros y listas que exigen cabeceras exclusivas de reproductores externos; una entrada encontrada no se considera reproducible hasta que el manifiesto y sus segmentos puedan cargarse correctamente.
      </div>

      {/* Horizontal Filter Pill Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {LIVE_PILL_FILTERS.map((pill) => {
            const isActive = activePill === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => handlePillClick(pill)}
                className={`tv-focus rounded-full px-5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition ${
                  isActive
                    ? 'miltv-active-btn text-white'
                    : 'border border-[var(--border-neon)]/65 bg-[#071534]/75 text-slate-200 hover:border-[var(--accent-cyan)] hover:text-white'
                }`}
              >
                {pill.label}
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
            className="tv-focus inline-flex items-center gap-1.5 rounded-full border border-[var(--border-neon)]/80 bg-[#071534]/85 px-4 py-2 text-xs font-semibold text-white hover:border-[var(--accent-cyan)] hover:bg-[var(--accent)]"
          >
            <Globe className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
            <span>{selectedPlaylist?.scope === 'country' ? selectedPlaylist.label : 'Seleccionar país'}</span>
          </button>
        </div>
      </div>

      {/* Expandable Search Bar */}
      {showSearchBar && (
        <div className="miltv-card flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3">
          <Search className="h-4 w-4 text-[var(--accent-cyan)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar canal, país o categoría..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />

        </div>
      )}

      {countrySelectorOpen && (
        <section className="miltv-panel space-y-3 rounded-2xl p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              <Globe className="h-4 w-4 text-[var(--accent-cyan)]" />
              <span>Seleccioná un país para ver únicamente sus canales</span>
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
          <div className="grid max-h-72 grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
            {COUNTRY_PLAYLISTS.filter((country) => `${country.label} ${country.id}`.toLocaleLowerCase('es').includes(countryQuery.trim().toLocaleLowerCase('es'))).map((country) => (
              <button
                key={country.id}
                type="button"
                onClick={() => {
                  setActivePill('Todos');
                  setCountrySelectorOpen(false);
                  setCountryQuery('');
                  void handleLoadPlaylist(country);
                }}
                className={`tv-focus flex min-w-0 items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-semibold transition ${selectedCountry === country.id ? 'miltv-active-btn border-[var(--accent-cyan)] text-white' : 'border-[var(--border-subtle)] bg-[#040B1A]/75 text-slate-200 hover:border-[var(--accent-cyan)]'}`}
              >
                <img src={getCountryFlagUrl(country.id)} alt={`Bandera de ${country.label}`} loading="lazy" width="28" height="20" className="h-4 w-6 shrink-0 rounded-sm object-cover" />
                <span className="truncate">{country.label}</span>
              </button>
            ))}
          </div>
          {COUNTRY_PLAYLISTS.every((country) => !`${country.label} ${country.id}`.toLocaleLowerCase('es').includes(countryQuery.trim().toLocaleLowerCase('es'))) && (
            <p className="py-4 text-center text-xs text-slate-400">No se encontró ese país.</p>
          )}
          <p className="text-[10px] leading-relaxed text-slate-400">Cada país se carga desde su propia lista. Los canales de otros países no se mezclan en esta selección.</p>
        </section>
      )}

      {playlistNotice && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
          {playlistNotice}
        </div>
      )}

      {/* 5-Column Channel Grid */}
      {isLoadingPlaylist ? (
        <div className="miltv-panel flex items-center justify-center gap-3 rounded-2xl p-12 text-sm text-white">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" />
          <span>Descargando canales reales desde {selectedPlaylist?.label}...</span>
        </div>
      ) : displayedChannels.length === 0 ? (
        <div className="miltv-panel flex flex-col items-center justify-center rounded-2xl p-12 text-center">
          <Tv className="mb-3 h-8 w-8 text-[var(--accent-cyan)]" />
          <p className="font-display text-base font-bold text-white">
            No se encontraron canales para este filtro
          </p>
          <button
            type="button"
            onClick={() => {
              setActivePill('Todos');
              setSelectedPlaylist(null);
              setSearchQuery('');
            }}
            className="mt-4 rounded-full miltv-active-btn px-5 py-2 text-xs font-semibold text-white"
          >
            Ver todos los canales
          </button>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
            {displayedChannels.map((ch) => {
              const isSelected = safeActiveChannel?.id === ch.id;
              const isFav = favoriteIds.includes(ch.id);

              return (
                <div
                  key={ch.id}
                  className={`group relative flex flex-col items-center justify-between rounded-2xl border p-4 text-center transition duration-150 hover:-translate-y-0.5 ${
                    isSelected
                      ? 'miltv-panel border-[var(--accent-cyan)] shadow-[0_0_24px_rgba(0,163,255,0.45)]'
                      : 'miltv-card border-[var(--border-neon)]/50 bg-[#06132e]/80'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => onToggleFavorite(ch)}
                    aria-label={isFav ? 'Quitar de favoritos' : 'Añadir a favoritos'}
                    className={`tv-focus absolute top-2.5 right-2.5 rounded-lg p-1 transition ${
                      isFav
                        ? 'text-amber-400 opacity-100'
                        : 'text-slate-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-amber-400'
                    }`}
                  >
                    <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-amber-400' : ''}`} />
                  </button>

                  <button
                    type="button"
                    onClick={() => onSelectChannel(ch)}
                    className="tv-focus flex w-full flex-1 flex-col items-center justify-center rounded-xl py-1"
                  >
                    <div className="mb-2.5 flex h-12 w-full items-center justify-center">
                      <ChannelBrandMark
                        channel={ch}
                        failedLogo={failedLogos[ch.id]}
                        onImageError={() =>
                          setFailedLogos((prev) => ({ ...prev, [ch.id]: true }))
                        }
                      />
                    </div>

                    <h3 className="w-full truncate font-display text-sm font-bold text-white">
                      {ch.name}
                    </h3>
                    <p className="mt-0.5 w-full truncate text-[11px] font-medium text-slate-300/80">
                      {ch.description || `${ch.group}${ch.country ? ` · ${ch.country}` : ''}`}
                    </p>
                  </button>
                  <div className="mt-3 flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
                    <span className={`text-[9px] font-semibold ${
                      channelHealth[ch.id] === 'ready'
                        ? 'text-emerald-300'
                        : channelHealth[ch.id] === 'unavailable'
                          ? 'text-rose-300'
                          : channelHealth[ch.id] === 'checking'
                            ? 'text-amber-200'
                            : 'text-slate-400'
                    }`}>
                      {channelHealth[ch.id] === 'ready'
                        ? 'Accesible en este navegador'
                        : channelHealth[ch.id] === 'unavailable'
                          ? 'No accesible desde este navegador'
                          : channelHealth[ch.id] === 'checking'
                            ? 'Comprobando señal…'
                            : 'Estado sin verificar'}
                    </span>
                    <button
                      type="button"
                      onClick={() => void checkChannelHealth(ch)}
                      disabled={checkingChannelIds.includes(ch.id)}
                      className="tv-focus inline-flex shrink-0 items-center gap-1 rounded-lg border border-[var(--border-neon)] px-2 py-1 text-[9px] font-semibold text-white disabled:opacity-50"
                      aria-label={`Comprobar señal de ${ch.name}`}
                    >
                      <RefreshCw className={`h-3 w-3 ${checkingChannelIds.includes(ch.id) ? 'animate-spin' : ''}`} />
                      Probar
                    </button>
                  </div>
                </div>
              );
            })}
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
