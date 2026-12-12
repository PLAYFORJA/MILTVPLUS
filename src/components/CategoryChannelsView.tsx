import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Baby, Loader2, Music2, RefreshCw, Search, Star, Trophy, Tv } from 'lucide-react';
import { CATEGORY_PLAYLISTS } from '../data/playlists';
import { Channel } from '../types/tv';
import {
  CATEGORY_SECTION_CONFIGS,
  CategorySectionKey,
  dedupeChannelsByStreamUrl,
  filterChannelsForCountryScope,
  getCanonicalChannelCountryName,
  matchesCountryScope,
} from '../utils/channelFilters';
import { checkHlsStreamInBrowser, fetchPlaylistChannelsCached } from '../services/playlistCache';
import type { DeviceProfile } from '../utils/deviceProfile';
import { ChannelBrandMark } from './ChannelBrandMark';
import { HlsPlayer } from './HlsPlayer';

interface CategoryChannelsViewProps {
  section: CategorySectionKey;
  baseChannels: Channel[];
  selectedCountryCode: string;
  selectedCountryName: string;
  activeChannel: Channel | null;
  favoriteIds: string[];
  autoPlayOnSelect: boolean;
  deviceProfile?: DeviceProfile | null;
  onSelectChannel: (channel: Channel) => void;
  onToggleFavorite: (channel: Channel) => void;
  onBackHome: () => void;
}

const SECTION_ICON: Record<CategorySectionKey, React.ComponentType<{ className?: string }>> = {
  deportes: Trophy,
  infantil: Baby,
  musica: Music2,
};

const CategoryChannelCard = React.memo<{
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
}>(({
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
}) => (
  <div
    className={`miltv-grid-card group relative flex flex-col items-center justify-between rounded-2xl border p-4 text-center transition duration-150 hover:-translate-y-0.5 ${
      isSelected
        ? 'miltv-panel border-[var(--accent-cyan)] shadow-[0_0_24px_rgba(0,163,255,0.45)]'
        : 'miltv-card border-[var(--border-neon)]/50 bg-[#06132e]/85'
    }`}
  >
    <button
      type="button"
      onClick={() => onToggleFavorite(channel)}
      aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
      className={`tv-focus absolute top-2.5 right-2.5 rounded-lg p-1 transition ${
        isFavorite
          ? 'text-amber-400 opacity-100'
          : 'text-slate-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:text-amber-400'
      }`}
    >
      <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
    </button>

    <button
      type="button"
      onClick={() => onSelect(channel)}
      className="tv-focus flex w-full flex-1 flex-col items-center justify-center rounded-xl py-1"
    >
      <div className="mb-2.5 flex h-12 w-full items-center justify-center">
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
        {channel.description || `${channel.group}${channel.country ? ` · ${channel.country}` : ''}`}
      </p>
    </button>

    <div className="mt-3 flex w-full items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2">
      <span className={`text-[9px] font-semibold ${
        healthStatus === 'ready'
          ? 'text-emerald-300'
          : healthStatus === 'unavailable'
            ? 'text-rose-300'
            : healthStatus === 'inconclusive'
              ? 'text-amber-200'
              : healthStatus === 'checking'
              ? 'text-amber-200'
              : 'text-slate-400'
      }`}>
        {healthStatus === 'ready'
          ? 'Accesible en este navegador'
          : healthStatus === 'unavailable'
            ? 'No accesible'
            : healthStatus === 'inconclusive'
              ? 'No se pudo verificar (CORS/red)'
              : healthStatus === 'checking'
                ? 'Comprobando…'
                : 'Sin verificar'}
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
));

export const CategoryChannelsView: React.FC<CategoryChannelsViewProps> = ({
  section,
  baseChannels,
  selectedCountryCode,
  selectedCountryName,
  activeChannel,
  favoriteIds,
  autoPlayOnSelect,
  deviceProfile,
  onSelectChannel,
  onToggleFavorite,
  onBackHome,
}) => {
  const config = CATEGORY_SECTION_CONFIGS[section];
  const SectionIcon = SECTION_ICON[section];

  const [selectedSubId, setSelectedSubId] = useState<string>(config.subcategories[0].id);
  const [loadedChannels, setLoadedChannels] = useState<Channel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [notice, setNotice] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [visibleLimit, setVisibleLimit] = useState(25);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const [channelHealth, setChannelHealth] = useState<Record<string, 'checking' | 'ready' | 'unavailable' | 'inconclusive'>>({});
  const [checkingIds, setCheckingIds] = useState<string[]>([]);
  const requestSeqRef = useRef(0);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);

  useEffect(() => {
    setSelectedSubId(config.subcategories[0].id);
    setSearchQuery('');
    setVisibleLimit(25);
    setNotice(null);
  }, [config.subcategories, section]);

  useEffect(() => {
    const sub = config.subcategories.find((item) => item.id === selectedSubId) || config.subcategories[0];
    const source = CATEGORY_PLAYLISTS.find((playlist) => playlist.id === sub.playlistId);
    if (!source) {
      setLoadedChannels([]);
      setIsLoading(false);
      return;
    }

    const controller = new AbortController();
    const requestSeq = ++requestSeqRef.current;
    setIsLoading(true);
    setNotice(null);

    void fetchPlaylistChannelsCached(source, controller.signal)
      .then((result) => {
        if (controller.signal.aborted || requestSeqRef.current !== requestSeq) return;
        setLoadedChannels(result.channels.filter((ch) => !ch.isAdult));
        if (result.channels.length === 0) {
          setNotice(`No se encontraron señales activas para ${sub.label}.`);
        }
      })
      .catch((error) => {
        if (error instanceof DOMException && error.name === 'AbortError') return;
        if (requestSeqRef.current !== requestSeq) return;
        setLoadedChannels([]);
        setNotice(`No se pudo cargar ${sub.label}. Verificá tu conexión o probá otra subcategoría.`);
      })
      .finally(() => {
        if (requestSeqRef.current === requestSeq) {
          setIsLoading(false);
        }
      });

    return () => {
      controller.abort();
    };
  }, [config.subcategories, selectedSubId]);

  const sectionChannels = useMemo(() => {
    const customMatching = filterChannelsForCountryScope(
      baseChannels.filter((channel) => config.groupMatcher(channel.group)),
      selectedCountryCode,
      selectedCountryName
    );
    const scopedLoaded = filterChannelsForCountryScope(
      loadedChannels,
      selectedCountryCode,
      selectedCountryName
    );
    return dedupeChannelsByStreamUrl([...scopedLoaded, ...customMatching]);
  }, [baseChannels, config, loadedChannels, selectedCountryCode, selectedCountryName]);

  const filteredChannels = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return sectionChannels;
    return sectionChannels.filter(
      (ch) =>
        ch.name.toLowerCase().includes(q) ||
        ch.group.toLowerCase().includes(q) ||
        (ch.country || '').toLowerCase().includes(q)
    );
  }, [searchQuery, sectionChannels]);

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

  const playerChannel = useMemo(() => {
    if (activeChannel && !activeChannel.isAdult && config.groupMatcher(activeChannel.group) &&
      matchesCountryScope(activeChannel, selectedCountryCode, selectedCountryName)) {
      return activeChannel;
    }
    return sectionChannels[0] || null;
  }, [activeChannel, config, sectionChannels, selectedCountryCode, selectedCountryName]);

  const handleStep = useCallback((dir: -1 | 1) => {
    if (displayedChannels.length === 0) return;
    const idx = displayedChannels.findIndex((c) => c.id === playerChannel?.id);
    const nextIdx = idx === -1 ? 0 : (idx + dir + displayedChannels.length) % displayedChannels.length;
    onSelectChannel(displayedChannels[nextIdx]);
  }, [displayedChannels, onSelectChannel, playerChannel?.id]);

  const handleCheckHealth = useCallback(async (channel: Channel) => {
    setCheckingIds((current) => (current.includes(channel.id) ? current : [...current, channel.id]));
    setChannelHealth((current) => ({ ...current, [channel.id]: 'checking' }));
    const playable = await checkHlsStreamInBrowser(channel.streamUrl);
    setChannelHealth((current) => ({ ...current, [channel.id]: playable ? 'ready' : 'unavailable' }));
    setCheckingIds((current) => current.filter((id) => id !== channel.id));
  }, []);

  const handleLogoError = useCallback((channelId: string) => {
    setFailedLogos((prev) => (prev[channelId] ? prev : { ...prev, [channelId]: true }));
  }, []);

  return (
    <div className="space-y-5 pb-20 md:pb-6">
      {/* Dedicated Inicio Category Header */}
      <section className="miltv-panel flex flex-wrap items-center justify-between gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={onBackHome}
            className="tv-focus inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-neon)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Inicio</span>
          </button>
          <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[var(--border-neon)] bg-[#06183b] text-[var(--accent-cyan)]">
            <SectionIcon className="h-5 w-5" />
          </div>
          <div>
            <h1 className="font-display text-xl font-extrabold text-white">{config.title}</h1>
            <p className="text-xs text-[var(--text-secondary)]">{config.subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {config.subcategories.map((sub) => {
            const active = selectedSubId === sub.id;
            return (
              <button
                key={sub.id}
                type="button"
                onClick={() => {
                  setSelectedSubId(sub.id);
                  setVisibleLimit(25);
                }}
                className={`tv-focus rounded-full px-4 py-2 text-xs font-semibold whitespace-nowrap transition ${
                  active
                    ? 'miltv-active-btn text-white'
                    : 'border border-[var(--border-neon)]/65 bg-[#071534]/75 text-slate-200 hover:border-[var(--accent-cyan)] hover:text-white'
                }`}
              >
                {sub.label}
              </button>
            );
          })}
        </div>
      </section>

      {playerChannel && (
        <HlsPlayer
          channel={playerChannel}
          isFavorite={favoriteSet.has(playerChannel.id)}
          autoPlay={autoPlayOnSelect}
          isLive
          compactStage
          deviceProfile={deviceProfile}
          onToggleFavorite={() => onToggleFavorite(playerChannel)}
          onPrev={() => handleStep(-1)}
          onNext={() => handleStep(1)}
        />
      )}

      <div className="miltv-card flex items-center gap-3 rounded-2xl px-4 py-3">
        <Search className="h-4 w-4 text-[var(--accent-cyan)]" />
        <input
          type="search"
          value={searchQuery}
          onChange={(e) => {
            setSearchQuery(e.target.value);
            setVisibleLimit(25);
          }}
          placeholder={config.searchPlaceholder}
          className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
        />
      </div>

      {notice && (
        <div className="rounded-xl border border-amber-400/40 bg-amber-950/30 px-4 py-2.5 text-xs text-amber-200">
          {notice}
        </div>
      )}

      {isLoading ? (
        <div className="miltv-panel flex items-center justify-center gap-3 rounded-2xl p-12 text-sm text-white">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" />
          <span>Cargando señales reales de {config.title}…</span>
        </div>
      ) : displayedChannels.length === 0 ? (
        <div className="miltv-panel flex flex-col items-center justify-center rounded-2xl p-12 text-center">
          <Tv className="mb-3 h-8 w-8 text-[var(--accent-cyan)]" />
          <p className="font-display text-base font-bold text-white">{config.emptyMessage}</p>
        </div>
      ) : (
        <>
          <div className="space-y-5">
            {groupedDisplayedChannels.map(([country, channels]) => (
              <section key={country} className="space-y-3">
                {selectedCountryCode === 'ALL' && (
                  <h2 className="border-b border-[var(--border-neon)]/60 pb-2 text-sm font-bold text-white">{country}</h2>
                )}
                <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
                  {channels.map((ch) => (
                    <CategoryChannelCard
                      key={ch.id}
                      channel={ch}
                      isSelected={playerChannel?.id === ch.id}
                      isFavorite={favoriteSet.has(ch.id)}
                      healthStatus={channelHealth[ch.id]}
                      isCheckingHealth={checkingIds.includes(ch.id)}
                      failedLogo={failedLogos[ch.id]}
                      onSelect={onSelectChannel}
                      onToggleFavorite={onToggleFavorite}
                      onCheckHealth={handleCheckHealth}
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
