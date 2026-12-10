import React, { useEffect, useState } from 'react';
import { Clapperboard, Loader2, Lock, Play, Star, Users, X } from 'lucide-react';
import { fetchTmdbDetails, TmdbDetailsResponse } from '../services/tmdbService';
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

    if (!item.tmdbId || !item.mediaType) return;
    const controller = new AbortController();
    setLoadingDetails(true);

    fetchTmdbDetails(item.mediaType, item.tmdbId, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted && data) {
          setEnriched(data);
        }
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
  }, [item.id, item.mediaType, item.tmdbId]);

  const displayCast = enriched?.cast?.length ? enriched.cast : item.cast;
  const displayDuration = enriched?.duration || item.duration;
  const displaySynopsis = enriched?.synopsis || item.synopsis;
  const displayGenre = enriched?.genre || item.genre;
  const displayRating = enriched?.rating ?? item.rating;
  const rawYoutubeKey = enriched?.youtubeKey ?? item.youtubeKey ?? null;
  const validYoutubeKey =
    rawYoutubeKey && /^[A-Za-z0-9_-]{6,20}$/.test(rawYoutubeKey) ? rawYoutubeKey : null;

  const toChannel = (): Channel => ({
    id: item.id,
    name: item.title,
    streamUrl: item.streamUrl,
    group: displayGenre,
    country: item.year,
    description: displayDuration,
    logoUrl: item.posterUrl,
    isAdult: item.isAdult,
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
    if (!item.streamUrl) return;
    if (isLockedAdult) {
      onRequestUnlockAdult();
      return;
    }
    onPlayFull({
      ...item,
      genre: displayGenre,
      duration: displayDuration,
      synopsis: displaySynopsis,
      cast: displayCast,
    });
  };

  const heroImageUrl = item.backdropUrl || item.posterUrl;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="cine-detail-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-md overflow-y-auto"
    >
      <div className="miltv-panel relative w-full max-w-4xl overflow-hidden rounded-3xl bg-[#040B1A] shadow-[0_0_50px_rgba(0,163,255,0.35)]">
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
          <div className="absolute inset-0 bg-gradient-to-t from-[#040B1A] via-[#040B1A]/85 to-[#040B1A]/45" />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={onClose}
          aria-label="Cerrar detalle"
          className="tv-focus absolute top-4 right-4 z-30 flex h-10 w-10 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/80 text-white backdrop-blur-md hover:border-[var(--accent-cyan)]"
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
              <div className="absolute inset-0 bg-gradient-to-t from-[#040B1A] via-[#040B1A]/35 to-transparent" />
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

          {/* Full Metadata & 3 Primary Action Buttons */}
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

            <div className="flex items-start gap-2.5 text-xs text-slate-300">
              <Users className="mt-0.5 h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />
              <div>
                <span className="font-semibold text-white">Reparto y créditos: </span>
                <span>{displayCast.join(', ')}</span>
              </div>
            </div>

            {/* 3 Required Action Buttons */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handlePlayMovie}
                disabled={!item.streamUrl}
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
                    <span>{item.streamUrl ? 'Reproducir' : 'Fuente no disponible'}</span>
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
          </div>
        </div>
      </div>
    </div>
  );
};
