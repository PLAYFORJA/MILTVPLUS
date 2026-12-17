import React, { useEffect, useState } from 'react';
import { Clapperboard, Film, Loader2, Lock, Play, Star, Tv, Users, X } from 'lucide-react';
import {
  CinePlaybackResolution,
  fetchCinePlaybackSource,
  fetchTmdbDetails,
  fetchTmdbSeasonEpisodes,
  TmdbDetailsResponse,
  TmdbEpisodeSummary,
} from '../services/tmdbService';
import { Channel, CineItem } from '../types/tv';
import { CineArtwork } from './CineArtwork';

interface CineDetailModalProps {
  item: CineItem;
  isFavorite: boolean;
  isLockedAdult: boolean;
  onClose: () => void;
  onPlayFull: (item: CineItem) => void;
  onToggleFavorite: (channel: Channel) => void;
  onRequestUnlockAdult: () => void;
}

export const CineDetailModal: React.FC<CineDetailModalProps> = ({
  item,
  isFavorite,
  isLockedAdult,
  onClose,
  onPlayFull,
  onToggleFavorite,
  onRequestUnlockAdult,
}) => {
  const [playingTrailer, setPlayingTrailer] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [backdropImgFailed, setBackdropImgFailed] = useState(false);
  const [loadingDetails, setLoadingDetails] = useState(false);
  const [enriched, setEnriched] = useState<TmdbDetailsResponse | null>(null);
  const [selectedSeason, setSelectedSeason] = useState<number | null>(null);
  const [episodes, setEpisodes] = useState<TmdbEpisodeSummary[]>([]);
  const [loadingEpisodes, setLoadingEpisodes] = useState(false);
  const [playbackInfo, setPlaybackInfo] = useState<CinePlaybackResolution | null>(null);
  const [resolvingEpisodeId, setResolvingEpisodeId] = useState<number | null>(null);
  const [playbackNotice, setPlaybackNotice] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  useEffect(() => {
    setHeroImgFailed(false);
    setBackdropImgFailed(false);
    setEnriched(null);
    setSelectedSeason(null);
    setEpisodes([]);
    setPlaybackInfo(null);
    setPlaybackNotice(null);

    if (!item.tmdbId || !item.mediaType) return;
    const controller = new AbortController();
    setLoadingDetails(true);

    void Promise.all([
      fetchTmdbDetails(item.mediaType, item.tmdbId, controller.signal),
      item.streamUrl
        ? Promise.resolve({ available: true, streamUrl: item.streamUrl } as CinePlaybackResolution)
        : fetchCinePlaybackSource(item.mediaType, item.tmdbId, {}, controller.signal),
    ])
      .then(([data, playback]) => {
        if (controller.signal.aborted) return;
        if (data) {
          setEnriched(data);
          if (item.mediaType === 'tv' && data.seasons?.length) {
            const firstRegular = data.seasons.find((s) => s.seasonNumber > 0) || data.seasons[0];
            setSelectedSeason(firstRegular.seasonNumber);
          }
        }
        setPlaybackInfo(playback);
      })
      .catch(() => {
        // Keep base metadata if offline
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingDetails(false);
      });

    return () => {
      controller.abort();
    };
  }, [item.id, item.mediaType, item.streamUrl, item.tmdbId]);

  useEffect(() => {
    if (item.mediaType !== 'tv' || !item.tmdbId || selectedSeason === null) {
      setEpisodes([]);
      return;
    }
    const controller = new AbortController();
    setLoadingEpisodes(true);
    fetchTmdbSeasonEpisodes(item.tmdbId, selectedSeason, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && data) {
          setEpisodes(data.episodes);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) setEpisodes([]);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingEpisodes(false);
      });

    return () => controller.abort();
  }, [item.mediaType, item.tmdbId, selectedSeason]);

  const displayCast = enriched?.cast?.length ? enriched.cast : item.cast;
  const displayDuration = enriched?.duration || item.duration;
  const displaySynopsis = enriched?.synopsis || item.synopsis;
  const displayGenre = enriched?.genre || item.genre;
  const displayRating = enriched?.rating ?? item.rating;
  const rawYoutubeKey = enriched?.youtubeKey ?? item.youtubeKey ?? null;
  const validYoutubeKey =
    rawYoutubeKey && /^[A-Za-z0-9_-]{6,20}$/.test(rawYoutubeKey) ? rawYoutubeKey : null;
  const resolvedStreamUrl = item.streamUrl || (playbackInfo?.available ? playbackInfo.streamUrl || '' : '');
  const seasons = enriched?.seasons || [];

  const toChannel = (): Channel => ({
    id: item.id,
    name: item.title,
    streamUrl: resolvedStreamUrl,
    group: `Modo Cine · ${displayGenre}`,
    country: item.availableCountryName || item.originCountry || 'Sin país',
    countryCode: item.availableCountryCode || item.originCountryCode,
    description: displayDuration,
    logoUrl: item.posterUrl,
    isAdult: item.isAdult,
    cineItem: {
      ...item,
      streamUrl: resolvedStreamUrl,
      genre: displayGenre,
      duration: displayDuration,
      synopsis: displaySynopsis,
      cast: displayCast,
    },
  });

  const handleWatchTrailer = () => {
    if (isLockedAdult) {
      onRequestUnlockAdult();
      return;
    }
    if (!validYoutubeKey) return;
    setPlayingTrailer((v) => !v);
  };

  const handlePlayMovie = () => {
    if (!resolvedStreamUrl) return;
    if (isLockedAdult) {
      onRequestUnlockAdult();
      return;
    }
    onPlayFull({
      ...item,
      streamUrl: resolvedStreamUrl,
      genre: displayGenre,
      duration: displayDuration,
      synopsis: displaySynopsis,
      cast: displayCast,
    });
  };

  const handlePlayEpisode = async (episode: TmdbEpisodeSummary) => {
    if (!item.tmdbId || selectedSeason === null) return;
    if (isLockedAdult) {
      onRequestUnlockAdult();
      return;
    }
    setResolvingEpisodeId(episode.id);
    setPlaybackNotice(null);
    const resolved = await fetchCinePlaybackSource('tv', item.tmdbId, {
      season: selectedSeason,
      episode: episode.episodeNumber,
    });
    setResolvingEpisodeId(null);
    if (!resolved.available || !resolved.streamUrl) {
      setPlaybackNotice(
        resolved.reason || 'Este episodio no tiene una fuente autorizada disponible en el servidor.'
      );
      return;
    }
    onPlayFull({
      ...item,
      id: `${item.id}-s${selectedSeason}-e${episode.episodeNumber}`,
      title: `${item.title} · T${selectedSeason} E${episode.episodeNumber}: ${episode.name}`,
      streamUrl: resolved.streamUrl,
      genre: displayGenre,
      duration: episode.runtime ? `${episode.runtime} min` : displayDuration,
      synopsis: episode.overview,
      cast: displayCast,
    });
  };

  const heroImageUrl = item.backdropUrl || item.posterUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cine-detail-title"
      className="cine-premium-overlay fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-md overflow-y-auto"
    >
      <div className="cine-premium-dialog miltv-panel relative my-auto w-full max-w-4xl overflow-hidden rounded-3xl bg-[#07111D] max-h-[92vh] overflow-y-auto">
        {/* Blurred Atmospheric Movie Backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          {heroImageUrl && !backdropImgFailed ? (
            <img
              src={heroImageUrl}
              alt=""
              referrerPolicy="no-referrer"
              onError={() => setBackdropImgFailed(true)}
              className="h-full w-full scale-110 object-cover blur-2xl opacity-35"
            />
          ) : (
            <CineArtwork
              theme={item.artTheme}
              variant="backdrop"
              className="h-full w-full scale-110 blur-2xl opacity-40"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-[#07111D] via-[#07111D]/85 to-[#07111D]/45" />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="tv-focus absolute top-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#07111D]/80 text-white backdrop-blur-md hover:border-[var(--accent-cyan)]"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Top Stage: Trailer Preview OR Scenic Poster Hero */}
        <div className="relative z-10">
          {playingTrailer ? (
            <div className="p-4 pb-0 sm:p-6 sm:pb-0">
              {validYoutubeKey ? (
                <div className="miltv-panel relative aspect-video w-full overflow-hidden rounded-2xl bg-black">
                  <iframe
                    src={`https://www.youtube.com/embed/${validYoutubeKey}?autoplay=1&rel=0`}
                    title={`Tráiler de ${item.title}`}
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                    allowFullScreen
                    className="h-full w-full border-0"
                  />
                </div>
              ) : (
                <div className="miltv-panel flex aspect-video items-center justify-center rounded-2xl bg-black p-6 text-center text-sm text-slate-300">
                  Este título no tiene un tráiler disponible.
                </div>
              )}
            </div>
          ) : (
            <div className="relative h-56 sm:h-72 w-full overflow-hidden">
              {heroImageUrl && !heroImgFailed ? (
                <img
                  src={heroImageUrl}
                  alt={item.title}
                  referrerPolicy="no-referrer"
                  onError={() => setHeroImgFailed(true)}
                  className="h-full w-full object-cover"
                />
              ) : (
                <CineArtwork
                  theme={item.artTheme}
                  variant="banner"
                  className="h-full w-full"
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-[#07111D] via-[#07111D]/35 to-transparent" />
              <div className="absolute bottom-4 left-6 right-16 flex flex-wrap items-center gap-2.5">
                <span className="rounded-md bg-[#0077E6]/90 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
                  {item.kind}
                </span>
                <span className="rounded-md border border-white/30 bg-black/60 px-2 py-0.5 font-mono text-xs font-bold text-white">
                  {item.ageRating}
                </span>
                {typeof displayRating === 'number' && displayRating > 0 && (
                  <span className="rounded-md border border-amber-400/50 bg-black/65 px-2 py-0.5 font-mono text-xs font-bold text-amber-300">
                    ★ {displayRating}
                  </span>
                )}
                {item.techTags.map((tag) => (
                  <span
                    key={tag}
                    className="rounded-md border border-white/25 bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-slate-200"
                  >
                    {tag}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* Full Metadata & Primary Action Buttons */}
          <div className="space-y-5 p-6 sm:p-8">
            <div>
              <h2
                id="cine-detail-title"
                className="font-display text-2xl font-extrabold uppercase tracking-tight text-white sm:text-4xl"
              >
                {item.title}
              </h2>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-[var(--text-secondary)]">
                <span className="text-white font-semibold">{item.year}</span>
                <span aria-hidden="true">·</span>
                <span>{displayDuration}</span>
                <span aria-hidden="true">·</span>
                <span className="text-[var(--accent-cyan)]">{displayGenre}</span>
                {loadingDetails && (
                  <Loader2 className="ml-1 h-3.5 w-3.5 animate-spin text-[var(--accent-cyan)]" />
                )}
              </div>
            </div>

            <p className="text-sm leading-relaxed text-slate-200 sm:text-base">
              {displaySynopsis}
            </p>

            {displayCast.length > 0 && (
              <div className="flex items-start gap-2.5 text-xs text-slate-300">
                <Users className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />
                <div>
                  <span className="font-semibold text-white">Reparto y créditos: </span>
                  <span>{displayCast.join(', ')}</span>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handlePlayMovie}
                disabled={!resolvedStreamUrl}
                className="tv-focus inline-flex items-center gap-2 rounded-xl miltv-active-btn px-6 py-3 text-sm font-bold text-white transition hover:scale-[1.02] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isLockedAdult ? (
                  <>
                    <Lock className="h-4 w-4" />
                    <span>Desbloquear y Reproducir (+18)</span>
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 fill-white" />
                    <span>{resolvedStreamUrl ? 'Reproducir' : 'Fuente no disponible'}</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleWatchTrailer}
                disabled={!validYoutubeKey && !loadingDetails}
                className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-neon)] bg-[#071534]/85 px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#0c2354] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Clapperboard className="h-4 w-4 text-[var(--accent-cyan)]" />
                <span>{playingTrailer ? 'Ocultar Tráiler' : loadingDetails ? 'Buscando tráiler...' : validYoutubeKey ? 'Ver Tráiler' : 'Tráiler no disponible'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleFavorite(toChannel())}
                className={`tv-focus inline-flex items-center gap-2 rounded-xl border px-5 py-3 text-sm font-semibold transition ${
                  isFavorite
                    ? 'border-amber-400/70 bg-amber-500/15 text-amber-200'
                    : 'border-white/25 bg-white/5 text-white hover:border-[var(--border-neon)]'
                }`}
              >
                <Star
                  className={`h-4 w-4 ${
                    isFavorite ? 'fill-amber-400 text-amber-400' : 'text-slate-200'
                  }`}
                />
                <span>{isFavorite ? 'En Favoritos' : 'Agregar a Favoritos'}</span>
              </button>
            </div>

            {!resolvedStreamUrl && playbackInfo?.reason && (
              <p className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                {playbackInfo.reason}
              </p>
            )}
            {playbackNotice && (
              <p role="status" className="rounded-xl border border-amber-400/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
                {playbackNotice}
              </p>
            )}

            {/* TV Series Seasons & Episodes */}
            {item.mediaType === 'tv' && seasons.length > 0 && (
              <section aria-label="Temporadas y episodios" className="space-y-3 border-t border-[var(--border-subtle)] pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <Tv className="h-4 w-4 text-[var(--accent-cyan)]" />
                    <h3 className="font-display text-sm font-bold uppercase tracking-wide text-white">
                      Temporadas y episodios
                    </h3>
                  </div>
                  <select
                    aria-label="Seleccionar temporada"
                    value={selectedSeason ?? seasons[0].seasonNumber}
                    onChange={(event) => {
                      setSelectedSeason(Number(event.target.value));
                      setPlaybackNotice(null);
                    }}
                    className="tv-focus rounded-xl border border-[var(--border-neon)] bg-[#06132d] px-3 py-2 text-xs font-semibold text-white"
                  >
                    {seasons.map((season) => (
                      <option key={season.seasonNumber} value={season.seasonNumber}>
                        {season.name} ({season.episodeCount} ep.)
                      </option>
                    ))}
                  </select>
                </div>

                {loadingEpisodes ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-black/30 p-4 text-xs text-[var(--text-secondary)]">
                    <Loader2 className="h-4 w-4 animate-spin text-[var(--accent-cyan)]" />
                    <span>Cargando episodios desde TMDB…</span>
                  </div>
                ) : episodes.length === 0 ? (
                  <p className="text-xs text-[var(--text-secondary)]">
                    No hay episodios informados para esta temporada en TMDB.
                  </p>
                ) : (
                  <div className="grid max-h-72 grid-cols-1 gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {episodes.map((ep) => (
                      <div
                        key={ep.id}
                        className="flex gap-3 rounded-xl border border-[var(--border-subtle)] bg-[#06132d]/80 p-3 text-left"
                      >
                        <div className="h-16 w-24 shrink-0 overflow-hidden rounded-lg bg-[#07111D]">
                          {ep.stillUrl ? (
                            <img
                              src={ep.stillUrl}
                              alt={ep.name}
                              loading="lazy"
                              referrerPolicy="no-referrer"
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <div className="flex h-full w-full items-center justify-center text-slate-500">
                              <Film className="h-5 w-5" />
                            </div>
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-bold text-white">
                              {ep.episodeNumber}. {ep.name}
                            </span>
                            {ep.runtime && (
                              <span className="shrink-0 font-mono text-[10px] text-[var(--text-secondary)]">
                                {ep.runtime}m
                              </span>
                            )}
                          </div>
                          <p className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                            {ep.overview}
                          </p>
                          {playbackInfo?.configured && (
                            <button
                              type="button"
                              disabled={resolvingEpisodeId === ep.id}
                              onClick={() => void handlePlayEpisode(ep)}
                              className="tv-focus mt-2 inline-flex items-center gap-1 rounded-lg border border-[var(--border-neon)] px-2.5 py-1 text-[10px] font-semibold text-white hover:bg-[var(--accent)] disabled:opacity-50"
                            >
                              <Play className="h-3 w-3" />
                              <span>{resolvingEpisodeId === ep.id ? 'Consultando…' : 'Reproducir episodio'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
