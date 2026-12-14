import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Film, Info, Loader2, Play, RefreshCw, Search, Star } from 'lucide-react';
import { fetchTmdbCatalog } from '../services/tmdbService';
import { CINE_CATALOG } from '../data/playlists';
import { Channel, CineItem } from '../types/tv';
import type { DeviceProfile } from '../utils/deviceProfile';
import { CineArtwork } from './CineArtwork';
import { CineDetailModal } from './CineDetailModal';
import { HlsPlayer } from './HlsPlayer';

interface CineViewProps {
  favoriteIds: string[];
  countryCode?: string;
  initialCategory?: string | null;
  deviceProfile?: DeviceProfile | null;
  onToggleFavorite: (channel: Channel) => void;
  onWatchLog: (item: Channel) => void;
}

const CINE_FILTERS = [
  'Todo',
  'Más populares',
  'Mejor valoradas',
  'En cartelera',
  'Próximamente',
  'Estrenos',
  'Series',
  'Series mejor valoradas',
  'Series en emisión',
  'Series estrenadas hoy',
  'Acción',
  'Ciencia Ficción',
  'Comedia',
  'Terror',
  'Documentales',
] as const;

function itemToChannel(item: CineItem): Channel {
  return {
    id: item.id,
    name: item.title,
    group: `Modo Cine · ${item.genre}`,
    country: item.originCountry || item.availableCountryName || 'Sin país',
    countryCode: item.originCountryCode || item.availableCountryCode,
    description: `${item.kind} · ${item.duration}`,
    logoUrl: item.posterUrl,
    streamUrl: item.streamUrl,
    isAdult: Boolean(item.isAdult),
  };
}

// Isolated rotating banner so 7s interval never re-renders the poster grid.
const CineHeroBanner = React.memo<{
  featuredSlides: CineItem[];
  sourceLabel: string;
  favoriteSet: Set<string>;
  failedImages: Record<string, boolean>;
  onImageError: (key: string) => void;
  onPlayFullscreen: (item: CineItem) => void;
  onOpenDetail: (item: CineItem) => void;
  onToggleFavorite: (channel: Channel) => void;
  onFeaturedIdChange: (featuredId: string | null) => void;
}>(({
  featuredSlides,
  sourceLabel,
  favoriteSet,
  failedImages,
  onImageError,
  onPlayFullscreen,
  onOpenDetail,
  onToggleFavorite,
  onFeaturedIdChange,
}) => {
  const [bannerIndex, setBannerIndex] = useState(0);

  useEffect(() => {
    setBannerIndex(0);
  }, [featuredSlides]);

  useEffect(() => {
    if (featuredSlides.length <= 1) return;
    const timer = window.setInterval(() => {
      setBannerIndex((prev) => (prev + 1) % featuredSlides.length);
    }, 7000);
    return () => window.clearInterval(timer);
  }, [featuredSlides.length]);

  const currentFeatured = featuredSlides[bannerIndex] || featuredSlides[0] || null;

  useEffect(() => {
    onFeaturedIdChange(currentFeatured?.id || null);
  }, [currentFeatured?.id, onFeaturedIdChange]);

  if (!currentFeatured) return null;

  const featuredFavorite = favoriteSet.has(currentFeatured.id);
  const featuredHeroUrl = currentFeatured.backdropUrl || currentFeatured.posterUrl;
  const bannerFailKey = `banner-${currentFeatured.id}`;

  return (
    <section
      aria-label="Estreno destacado TMDB"
      className="miltv-panel relative overflow-hidden rounded-2xl border-[1.5px] border-[var(--border-neon)] bg-[#06132d]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 right-0 w-full lg:w-3/5"
      >
        {featuredHeroUrl && !failedImages[bannerFailKey] ? (
          <img
            src={featuredHeroUrl}
            alt=""
            decoding="async"
            referrerPolicy="no-referrer"
            onError={() => onImageError(bannerFailKey)}
            className="h-full w-full object-cover"
          />
        ) : (
          <CineArtwork theme={currentFeatured.artTheme} variant="banner" className="h-full w-full" />
        )}
        <div className="absolute inset-0 bg-gradient-to-r from-[#051028] via-[#051028]/85 to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#051028]/90 via-transparent to-transparent" />
      </div>

      <div className="relative z-10 flex flex-col justify-between p-6 sm:p-8 lg:min-h-[275px]">
        <div className="max-w-2xl space-y-3">
          <span className="inline-block rounded-md bg-[#0077E6]/90 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white shadow-[0_0_16px_rgba(0,163,255,0.45)]">
            {sourceLabel}
          </span>

          <h2 className="font-display text-2xl font-extrabold uppercase tracking-tight text-white sm:text-3xl lg:text-4xl">
            {currentFeatured.title}
          </h2>

          <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-slate-200">
            <span>{currentFeatured.year}</span>
            <span aria-hidden="true">·</span>
            <span>{currentFeatured.kind}</span>
            <span aria-hidden="true">·</span>
            <span>{currentFeatured.genre}</span>
            {typeof currentFeatured.rating === 'number' && currentFeatured.rating > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-bold text-amber-300 tabular-nums">
                  ★ {currentFeatured.rating}
                </span>
              </>
            )}
            {currentFeatured.techTags.map((tag) => (
              <span
                key={tag}
                className="rounded border border-white/30 bg-white/10 px-2 py-0.5 font-mono text-[10px] font-bold text-white"
              >
                {tag}
              </span>
            ))}
          </div>

          <p className="max-w-xl text-xs sm:text-sm leading-relaxed text-slate-200/90 line-clamp-3">
            {currentFeatured.synopsis}
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => onPlayFullscreen(currentFeatured)}
              disabled={!currentFeatured.streamUrl}
              className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-5 py-2.5 text-xs sm:text-sm font-bold text-white transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Play className="h-4 w-4 fill-white" />
              <span>{currentFeatured.streamUrl ? 'Reproducir ahora' : 'Fuente no disponible'}</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDetail(currentFeatured)}
              className="tv-focus inline-flex items-center gap-2 rounded-xl border border-white/30 bg-[#071534]/80 px-4 py-2.5 text-xs sm:text-sm font-semibold text-white transition hover:border-[var(--accent-cyan)]"
            >
              <Info className="h-4 w-4 text-[var(--accent-cyan)]" />
              <span>Más información</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(itemToChannel(currentFeatured))}
              className={`tv-focus inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition ${
                featuredFavorite
                  ? 'border-amber-400/70 bg-amber-500/20 text-amber-200'
                  : 'border-white/30 bg-[#071534]/80 text-white hover:border-[var(--accent-cyan)]'
              }`}
            >
              <Star
                className={`h-4 w-4 ${
                  featuredFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                }`}
              />
              <span>{featuredFavorite ? 'En Favoritos' : 'Agregar a Favoritos'}</span>
            </button>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-center gap-2">
          {featuredSlides.map((slide, idx) => (
            <button
              key={slide.id}
              type="button"
              onClick={() => setBannerIndex(idx)}
              aria-label={`Destacado ${idx + 1}: ${slide.title}`}
              className={`h-2.5 rounded-full transition-all ${
                idx === bannerIndex
                  ? 'w-5 bg-[var(--accent-cyan)] shadow-[0_0_10px_var(--accent-cyan)]'
                  : 'w-2.5 bg-white/35 hover:bg-white/60'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
});

const CinePosterCard = React.memo<{
  item: CineItem;
  isFavorite: boolean;
  failedImage?: boolean;
  onToggleFavorite: (channel: Channel) => void;
  onOpenDetail: (item: CineItem) => void;
  onImageError: (id: string) => void;
}>(({ item, isFavorite, failedImage, onToggleFavorite, onOpenDetail, onImageError }) => {
  const showPosterImg = Boolean(item.posterUrl) && !failedImage;

  return (
    <div className="miltv-grid-card group relative miltv-card flex flex-col overflow-hidden rounded-2xl border border-[var(--border-neon)]/60 bg-[#06132e]/85 p-2.5 text-center transition duration-150 hover:-translate-y-0.5 hover:border-[var(--accent-cyan)]">
      <button
        type="button"
        onClick={() => onToggleFavorite(itemToChannel(item))}
        aria-label={isFavorite ? 'Quitar de favoritos' : 'Agregar a Favoritos'}
        className={`tv-focus absolute top-4 left-4 z-20 flex h-7 w-7 items-center justify-center rounded-full border transition ${
          isFavorite
            ? 'border-amber-400/80 bg-black/80 text-amber-400 opacity-100'
            : 'border-white/25 bg-black/70 text-white opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:border-amber-400 hover:text-amber-300'
        }`}
      >
        <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
      </button>

      <button
        type="button"
        onClick={() => onOpenDetail(item)}
        className="tv-focus flex flex-col text-center"
      >
        <div className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-[#040B1A]">
          {showPosterImg ? (
            <img
              src={item.posterUrl}
              alt={item.title}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              onError={() => onImageError(item.id)}
              className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
            />
          ) : (
            <CineArtwork
              theme={item.artTheme}
              variant="poster"
              className="h-full w-full transition-transform duration-300 group-hover:scale-105"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#040B1A]/75 via-transparent to-transparent" />

          <span className="absolute top-2 right-2 rounded-md border border-white/35 bg-black/75 px-2 py-0.5 font-mono text-[10px] font-bold text-white">
            {item.qualityBadge}
          </span>
        </div>

        <div className="px-1 pt-2.5 pb-1">
          <h3 className="truncate font-display text-xs sm:text-sm font-extrabold uppercase tracking-wide text-white">
            {item.title}
          </h3>
          <p className="mt-0.5 text-[11px] font-medium text-[var(--text-secondary)] tabular-nums">
            {item.year}
          </p>
        </div>
      </button>
    </div>
  );
});

export const CineView: React.FC<CineViewProps> = ({
  favoriteIds,
  countryCode,
  initialCategory,
  deviceProfile,
  onToggleFavorite,
  onWatchLog,
}) => {
  const [activeFilter, setActiveFilter] = useState<string>(initialCategory || 'Todo');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearch, setShowSearch] = useState(false);
  const [tmdbItems, setTmdbItems] = useState<CineItem[]>(CINE_CATALOG);
  const [tmdbConfigured, setTmdbConfigured] = useState(true);
  const [tmdbError, setTmdbError] = useState<string | null>(null);
  const [isLoadingTmdb, setIsLoadingTmdb] = useState(true);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [activeFeaturedId, setActiveFeaturedId] = useState<string | null>(null);
  const [detailItem, setDetailItem] = useState<CineItem | null>(null);
  const [fullscreenItem, setFullscreenItem] = useState<Channel | null>(null);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const usingLocalFallback = tmdbItems.length > 0 && tmdbItems.every((item) => item.id.startsWith('classic-'));

  useEffect(() => {
    if (initialCategory) {
      setActiveFilter(initialCategory);
    }
  }, [initialCategory]);

  useEffect(() => {
    const controller = new AbortController();
    let timedOut = false;
    const requestTimeout = window.setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, 15000);
    const timer = window.setTimeout(async () => {
      setIsLoadingTmdb(true);
      setTmdbError(null);
      try {
        const data = await fetchTmdbCatalog(activeFilter, searchQuery, page, controller.signal, countryCode);
        if (!controller.signal.aborted) {
          setTmdbConfigured(data.configured);
          setTmdbItems((previous) => (page === 1
            ? (data.items.length > 0 ? data.items : CINE_CATALOG)
            : [...previous.filter((item) => Boolean(item.tmdbId)), ...data.items.filter((item) => !previous.some((existing) => existing.id === item.id))]));
          setHasMore(Boolean(data.hasMore));
          if (!data.configured) {
            setTmdbError('TMDB_API_READ_TOKEN no está configurado en el servidor.');
          } else if (data.error) {
            setTmdbError(data.error);
          } else if (page === 1 && data.items.length === 0) {
            setTmdbError('TMDB no devolvió títulos; se muestra el catálogo editorial local de respaldo.');
          }
        }
      } catch {
        if (!controller.signal.aborted || timedOut) {
          if (page === 1) setTmdbItems(CINE_CATALOG);
          setTmdbConfigured(false);
          setHasMore(false);
          setTmdbError(timedOut
            ? 'TMDB tardó más de 15 segundos en responder; se muestra el catálogo editorial local de respaldo.'
            : 'No se pudo conectar con The Movie Database (TMDB).');
        }
      } finally {
        window.clearTimeout(requestTimeout);
        if (!controller.signal.aborted || timedOut) {
          setIsLoadingTmdb(false);
        }
      }
    }, searchQuery ? 300 : 0);

    return () => {
      controller.abort();
      window.clearTimeout(timer);
      window.clearTimeout(requestTimeout);
    };
  }, [activeFilter, searchQuery, page, reloadNonce, countryCode]);

  const countryItems = useMemo(() => {
    const hasRegionalMetadata = tmdbItems.some((item) => item.availableCountryCode || item.originCountryCode);
    const regionMatches = countryCode
      ? tmdbItems.filter((item) => item.availableCountryCode === countryCode || item.originCountryCode === countryCode)
      : tmdbItems.filter((item) => Boolean(item.originCountryCode));
    // Some catalog sources do not expose region metadata. Never turn a populated catalog
    // into an empty screen just because a provider omitted that optional field.
    const source = !hasRegionalMetadata || regionMatches.length === 0 ? tmdbItems : regionMatches;
    const query = searchQuery.trim().toLocaleLowerCase('es');
    return source.filter((item) => {
      const matchesSearch = !query || [item.title, item.genre, item.synopsis, ...item.categories]
        .join(' ').toLocaleLowerCase('es').includes(query);
      const isSeries = item.kind === 'Serie';
      const matchesCategory = activeFilter === 'Todo' || activeFilter === 'Más populares' ||
        (activeFilter === 'Mejor valoradas' ? (item.rating || 0) >= 7 :
          activeFilter === 'Estrenos' ? Number(item.year) >= new Date().getFullYear() - 2 :
          activeFilter === 'En cartelera' ? item.kind === 'Película' && Number(item.year) >= new Date().getFullYear() - 1 :
          activeFilter === 'Próximamente' ? item.kind === 'Película' && Number(item.year) >= new Date().getFullYear() :
          activeFilter === 'Series' ? isSeries :
          activeFilter === 'Series mejor valoradas' ? isSeries && (item.rating || 0) >= 7 :
          activeFilter === 'Series en emisión' ? isSeries && item.categories.some((category) => /emisi[oó]n|ongoing|returning/i.test(category)) :
          activeFilter === 'Series estrenadas hoy' ? isSeries && item.categories.some((category) => /hoy|today/i.test(category)) :
          item.categories.some((category) => category.toLocaleLowerCase('es') === activeFilter.toLocaleLowerCase('es')) ||
          item.genre.toLocaleLowerCase('es').includes(activeFilter.toLocaleLowerCase('es')));
      return matchesSearch && matchesCategory;
    });
  }, [activeFilter, countryCode, searchQuery, tmdbItems]);

  const featuredSlides = useMemo(() => {
    const featured = countryItems.filter((item) => item.isFeatured);
    return (featured.length > 0 ? featured : countryItems).slice(0, 5);
  }, [countryItems]);

  const gridItems = useMemo(() => {
    if (!activeFeaturedId) return countryItems;
    if (activeFilter === 'Todo' && !searchQuery.trim()) {
      return countryItems.filter((item) => item.id !== activeFeaturedId);
    }
    return countryItems;
  }, [activeFeaturedId, activeFilter, countryItems, searchQuery]);

  const groupedGridItems = useMemo(() => {
    const groups = new Map<string, CineItem[]>();
    for (const item of gridItems) {
      const country = item.originCountry || item.availableCountryName || 'País sin identificar';
      const current = groups.get(country) || [];
      current.push(item);
      groups.set(country, current);
    }
    return Array.from(groups.entries()).sort(([left], [right]) => left.localeCompare(right, 'es'));
  }, [gridItems]);

  const handlePlayFullscreen = useCallback((item: CineItem) => {
    if (!item.streamUrl) return;
    const ch = itemToChannel(item);
    setDetailItem(null);
    setFullscreenItem(ch);
    onWatchLog(ch);
  }, [onWatchLog]);

  const handleImageError = useCallback((key: string) => {
    setFailedImages((prev) => (prev[key] ? prev : { ...prev, [key]: true }));
  }, []);

  return (
    <div className="space-y-6 pb-20 md:pb-6">
      {fullscreenItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Reproduciendo ${fullscreenItem.name}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-3 sm:p-6"
        >
          <div className="w-full max-w-6xl">
            <HlsPlayer
              channel={fullscreenItem}
              isFavorite={favoriteSet.has(fullscreenItem.id)}
              autoPlay
              isLive={false}
              autoFullscreen
              deviceProfile={deviceProfile}
              onToggleFavorite={() => onToggleFavorite(fullscreenItem)}
              onClose={() => {
                if (document.fullscreenElement) {
                  void document.exitFullscreen().catch(() => {});
                }
                setFullscreenItem(null);
              }}
            />
          </div>
        </div>
      )}

      <CineHeroBanner
        featuredSlides={featuredSlides}
        sourceLabel={usingLocalFallback ? 'CINE CLÁSICO · CATÁLOGO LOCAL' : 'ESTRENO DESTACADO · TMDB'}
        favoriteSet={favoriteSet}
        failedImages={failedImages}
        onImageError={handleImageError}
        onPlayFullscreen={handlePlayFullscreen}
        onOpenDetail={setDetailItem}
        onToggleFavorite={onToggleFavorite}
        onFeaturedIdChange={setActiveFeaturedId}
      />

      {/* Horizontal Pill Filter Row + Search Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          {CINE_FILTERS.map((filter) => {
            const active = activeFilter === filter;
            return (
              <button
                key={filter}
                type="button"
                onClick={() => {
                  setActiveFilter(filter);
                  setSearchQuery('');
                  setPage(1);
                }}
                className={`tv-focus rounded-full px-5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 transition ${
                  active
                    ? 'miltv-active-btn text-white'
                    : 'border border-[var(--border-neon)]/65 bg-[#071534]/75 text-slate-200 hover:border-[var(--accent-cyan)] hover:text-white'
                }`}
              >
                {filter}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setShowSearch((v) => !v)}
          aria-label="Buscar películas o series"
          className={`tv-focus flex h-9 w-9 items-center justify-center rounded-full border transition ${
            showSearch
              ? 'border-[var(--accent-cyan)] bg-[var(--accent)] text-white'
              : 'border-[var(--border-neon)]/60 bg-[#071534]/75 text-slate-200 hover:text-white'
          }`}
        >
          <Search className="h-4 w-4" />
        </button>
      </div>

      {tmdbError && !isLoadingTmdb && (
        <div role="status" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-950/20 px-4 py-3 text-xs text-amber-100">
          <span>{tmdbError} Se muestra el catálogo local de respaldo; la reproducción solo se habilita cuando existe una fuente autorizada.</span>
          <button type="button" onClick={() => setReloadNonce((n) => n + 1)} className="inline-flex items-center gap-2 font-semibold text-amber-200 underline">
            <RefreshCw className="h-3.5 w-3.5" /> Reintentar
          </button>
        </div>
      )}

      {showSearch && (
        <div className="miltv-card flex items-center gap-3 rounded-2xl px-4 py-3">
          <Search className="h-4 w-4 text-[var(--accent-cyan)]" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
            placeholder="Buscar películas o series..."
            autoFocus
            className="flex-1 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />
        </div>
      )}

      {isLoadingTmdb && page === 1 ? (
        <div className="miltv-panel flex items-center justify-center gap-3 rounded-2xl p-12 text-sm text-white">
          <Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" />
          <span>Preparando películas y series...</span>
        </div>
      ) : gridItems.length === 0 ? (
        <div className="miltv-panel flex flex-col items-center justify-center rounded-2xl p-12 text-center">
          <Film className="mb-3 h-8 w-8 text-[var(--accent-cyan)]" />
          <p className="font-display text-base font-bold text-white">
            {usingLocalFallback ? 'No hay títulos disponibles en esta categoría' : 'No encontramos títulos para esta búsqueda'}
          </p>
          <button
            type="button"
            onClick={() => {
              setActiveFilter('Todo');
              setSearchQuery('');
            }}
            className="mt-4 rounded-full miltv-active-btn px-5 py-2 text-xs font-semibold text-white"
          >
            Explorar catálogo
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {groupedGridItems.map(([country, items]) => (
            <section key={country} className="space-y-3">
              {!countryCode && (
                <h2 className="border-b border-[var(--border-neon)]/60 pb-2 text-sm font-bold text-white">{country}</h2>
              )}
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {items.map((item) => (
                  <CinePosterCard
                    key={item.id}
                    item={item}
                    isFavorite={favoriteSet.has(item.id)}
                    failedImage={failedImages[item.id]}
                    onToggleFavorite={onToggleFavorite}
                    onOpenDetail={setDetailItem}
                    onImageError={handleImageError}
                  />
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      {hasMore && !isLoadingTmdb && !searchQuery.trim() && (
        <div className="flex justify-center pt-2">
          <button
            type="button"
            onClick={() => setPage((current) => current + 1)}
            className="tv-focus rounded-xl border border-[var(--border-neon)] bg-[#071534]/85 px-6 py-3 text-sm font-bold text-white transition hover:border-[var(--accent-cyan)] hover:shadow-[var(--glow-active)]"
          >
            Cargar más títulos
          </button>
        </div>
      )}
      {isLoadingTmdb && page > 1 && (
        <p className="text-center text-xs text-[var(--text-secondary)]">Cargando más títulos del catálogo…</p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-[11px] text-[var(--text-secondary)]/80">
        <span>
          {usingLocalFallback
            ? `Biblioteca editorial (${tmdbItems.length} fichas). La reproducción se habilita únicamente cuando existe una fuente disponible.`
            : tmdbConfigured
              ? `${tmdbItems.length} títulos en el catálogo.`
              : 'Catálogo temporalmente limitado; conservamos las fichas disponibles.'}
        </span>
        <span>
          Este producto utiliza la API de{' '}
          <strong className="font-bold tracking-wider text-[#01b4e4]">TMDB</strong>, pero no está
          avalado ni certificado por TMDB.
        </span>
      </div>

      {detailItem && (
        <CineDetailModal
          item={detailItem}
          isFavorite={favoriteSet.has(detailItem.id)}
          isLockedAdult={false}
          onClose={() => setDetailItem(null)}
          onPlayFull={handlePlayFullscreen}
          onToggleFavorite={onToggleFavorite}
          onRequestUnlockAdult={() => {}}
        />
      )}
    </div>
  );
};
