import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, AudioLines, Guitar, Heart, Loader2, Mic2, Music2, Newspaper, Pause, Piano, Play, Radio, RefreshCw, Search, Signal, Volume2 } from 'lucide-react';
import type { Channel } from '../types/tv';
import { fetchRadioStations, type RadioStation } from '../services/radioService';
import { getPlaybackSessionKey, shouldReportPlaybackStarted } from '../utils/playbackSession';
import radioBackdrop from '../assets/images/radio_category_backdrop.svg';

interface RadioViewProps {
  favoriteIds: string[];
  initialStation?: Channel | null;
  onInitialStationConsumed?: () => void;
  onToggleFavorite: (channel: Channel) => void;
  onPlaybackStarted?: (channel: Channel) => void;
}

// Shared aqua identity for public radio cards and player controls.
const RADIO_GENRES = [
  { label: 'Todas', tag: 'Todas' },
  { label: 'Pop', tag: 'pop' },
  { label: 'Rock', tag: 'rock' },
  { label: 'Noticias', tag: 'news' },
  { label: 'Latina', tag: 'latin' },
  { label: 'Jazz', tag: 'jazz' },
  { label: 'Clásica', tag: 'classical' },
  { label: 'Electrónica', tag: 'electronic' },
  { label: 'Talk', tag: 'talk' },
] as const;

const RADIO_GENRE_VISUALS: Record<string, {
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
  accent: string;
}> = {
  Todas: { icon: Radio, tone: 'from-cyan-950 via-blue-950 to-slate-950', accent: 'text-cyan-200' },
  pop: { icon: Music2, tone: 'from-fuchsia-950 via-pink-950 to-slate-950', accent: 'text-fuchsia-200' },
  rock: { icon: Guitar, tone: 'from-orange-950 via-red-950 to-slate-950', accent: 'text-orange-200' },
  news: { icon: Newspaper, tone: 'from-rose-950 via-red-950 to-slate-950', accent: 'text-rose-200' },
  latin: { icon: Mic2, tone: 'from-amber-950 via-orange-950 to-slate-950', accent: 'text-amber-200' },
  jazz: { icon: Piano, tone: 'from-violet-950 via-purple-950 to-slate-950', accent: 'text-violet-200' },
  classical: { icon: Music2, tone: 'from-sky-950 via-blue-950 to-slate-950', accent: 'text-sky-200' },
  electronic: { icon: AudioLines, tone: 'from-indigo-950 via-blue-950 to-slate-950', accent: 'text-indigo-200' },
  talk: { icon: Signal, tone: 'from-emerald-950 via-green-950 to-slate-950', accent: 'text-emerald-200' },
};

function stationToChannel(station: RadioStation): Channel {
  return {
    id: `radio-${station.stationuuid}`,
    name: station.name,
    streamUrl: station.url,
    group: `Radio · ${station.tags[0] || 'General'}`,
    country: station.country || 'Internacional',
    countryCode: station.countrycode,
    logoUrl: station.favicon,
    logoText: 'FM',
    description: [station.language, station.codec, station.bitrate ? `${station.bitrate} kbps` : ''].filter(Boolean).join(' · '),
  };
}

export const RadioView: React.FC<RadioViewProps> = ({
  favoriteIds,
  initialStation,
  onInitialStationConsumed,
  onToggleFavorite,
  onPlaybackStarted,
}) => {
  const [stations, setStations] = useState<RadioStation[]>([]);
  const [selectedStation, setSelectedStation] = useState<RadioStation | null>(null);
  const [activeGenre, setActiveGenre] = useState<string>('Todas');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [failedLogos, setFailedLogos] = useState<Record<string, boolean>>({});
  const [reloadNonce, setReloadNonce] = useState(0);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastPlaybackSessionKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!initialStation) return;
    const station: RadioStation = {
      stationuuid: initialStation.id.replace(/^radio-/, ''),
      name: initialStation.name,
      url: initialStation.streamUrl,
      favicon: initialStation.logoUrl,
      country: initialStation.country,
      countrycode: initialStation.countryCode,
      tags: [initialStation.group.replace(/^Radio · /, '')],
      codec: undefined,
      bitrate: undefined,
    };
    setSelectedStation(station);
    setPlaybackError(null);
    onInitialStationConsumed?.();
  }, [initialStation, onInitialStationConsumed]);

  useEffect(() => {
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const results = await fetchRadioStations({
          search,
          tag: activeGenre,
          signal: controller.signal,
          limit: 60,
        });
        if (!controller.signal.aborted) setStations(results);
      } catch (err) {
        if (!controller.signal.aborted) {
          setStations([]);
          setError(err instanceof Error ? err.message : 'No se pudo cargar el catálogo de radios.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }, search.trim() ? 350 : 0);
    return () => {
      controller.abort();
      window.clearTimeout(timer);
    };
  }, [activeGenre, search, reloadNonce]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !selectedStation) return;
    lastPlaybackSessionKeyRef.current = null;
    setPlaying(false);
    setPlaybackError(null);
    audio.src = selectedStation.url;
    audio.load();
    void audio.play().catch(() => {
      setPlaying(false);
      setPlaybackError('El navegador no pudo iniciar esta señal. Probá otra emisora o revisá tu conexión.');
    });
  }, [selectedStation]);

  const favoriteSet = useMemo(() => new Set(favoriteIds), [favoriteIds]);
  const selectedChannel = selectedStation ? stationToChannel(selectedStation) : null;

  const handlePlay = (station: RadioStation) => {
    if (selectedStation?.stationuuid === station.stationuuid) {
      if (playing) {
        audioRef.current?.pause();
        setPlaying(false);
      } else {
        void audioRef.current?.play().catch(() => setPlaybackError('No se pudo reanudar esta emisora.'));
      }
      return;
    }
    setSelectedStation(station);
  };

  const handleAudioError = () => {
    setPlaying(false);
    setPlaybackError('Esta emisora no está disponible ahora o el formato no es compatible con tu dispositivo.');
  };

  return (
    <div className="radio-v6-experience radio-premium-shell space-y-6 pb-28 md:pb-8">
      <section className="radio-v6-hero radio-hero miltv-panel relative overflow-hidden rounded-3xl border border-[var(--border-neon)] p-6 sm:p-8">
        <div className="radio-v6-hero-art" aria-hidden="true"><img src={radioBackdrop} alt="" loading="lazy" decoding="async" /></div>
        <div aria-hidden="true" className="pointer-events-none absolute -right-12 -top-16 h-64 w-64 rounded-full bg-cyan-400/10 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-[var(--border-neon)] bg-[var(--bg-card)] text-[var(--accent-cyan)] shadow-[var(--glow-panel)]">
              <Radio className="h-8 w-8" />
            </div>
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-[0.24em] text-[var(--accent-cyan)]">MILTVPLUS · AUDIO EN DIRECTO</p>
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">Estaciones de radio</h1>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">Emisoras públicas de todo el mundo, con reproducción de audio.</p>
            </div>
          </div>
          <div className="rounded-2xl border border-white/10 bg-black/15 px-4 py-3 text-xs text-[var(--text-secondary)]">
            <span className="flex items-center gap-2 font-semibold text-white"><Signal className="h-4 w-4 text-emerald-400" /> Directorio en vivo</span>
            <span className="mt-1 block">Fuentes HTTPS · emisoras públicas</span>
          </div>
        </div>
      </section>

      <div className="space-y-3">
        <div className="radio-v6-genres grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-5">
          {RADIO_GENRES.map((genre) => {
            const active = activeGenre === genre.tag;
            const visual = RADIO_GENRE_VISUALS[genre.tag] ?? RADIO_GENRE_VISUALS.Todas;
            const Icon = visual.icon;
            return (
              <button
                key={genre.tag}
                type="button"
                onClick={() => setActiveGenre(genre.tag)}
                aria-pressed={active}
                className={`tv-focus group relative isolate flex min-h-[68px] items-center gap-2.5 overflow-hidden rounded-xl border bg-gradient-to-br ${visual.tone} p-2.5 text-left shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-white/45 hover:shadow-lg ${active ? 'border-white/65 ring-1 ring-white/25' : 'border-white/15'}`}
              >
                <span aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-gradient-to-br from-black/10 via-black/25 to-black/65" />
                <span aria-hidden="true" className="pointer-events-none absolute -right-4 -top-5 -z-10 h-16 w-16 rounded-full border border-white/10 bg-white/5" />
                <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-black/30 ${visual.accent}`}>
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="min-w-0">
                  <span className="block text-xs font-extrabold leading-snug text-white">{genre.label}</span>
                  <span className={`mt-1 block text-[9px] font-semibold ${active ? visual.accent : 'text-slate-300'}`}>
                    {active ? 'Género activo' : 'Explorar emisoras'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <label className="flex min-w-0 items-center gap-2 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-card)] px-3 py-2.5">
          <Search className="h-4 w-4 shrink-0 text-[var(--accent-cyan)]" />
          <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Buscar emisora..." aria-label="Buscar emisora"
            className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-[var(--text-secondary)]" />
        </label>
      </div>

      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold text-white">Explorá emisoras</h2>
          <p className="text-xs text-[var(--text-secondary)]">{loading ? 'Actualizando directorio…' : `${stations.length} emisoras compatibles encontradas`}</p>
        </div>
        <button type="button" onClick={() => setReloadNonce((value) => value + 1)} className="tv-focus inline-flex items-center gap-2 rounded-xl border border-[var(--border-subtle)] px-3 py-2 text-xs font-semibold text-white hover:border-[var(--border-neon)]">
          <RefreshCw className="h-4 w-4" /> Actualizar
        </button>
      </div>

      {error && (
        <div role="alert" className="miltv-panel flex items-start gap-3 rounded-2xl border border-rose-400/30 p-4 text-sm text-rose-200">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" /><div><p className="font-bold">No se pudo cargar la radio</p><p className="mt-1 text-xs">{error}</p></div>
        </div>
      )}

      {loading ? (
        <div className="miltv-panel flex items-center justify-center gap-3 rounded-2xl p-12 text-sm text-white"><Loader2 className="h-5 w-5 animate-spin text-[var(--accent-cyan)]" /> Buscando emisoras compatibles…</div>
      ) : stations.length > 0 ? (
        <div className="radio-v6-stations-grid grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {stations.map((station) => {
            const channel = stationToChannel(station);
            const isFavorite = favoriteSet.has(channel.id);
            const isSelected = selectedStation?.stationuuid === station.stationuuid;
            return (
              <article key={station.stationuuid} className={`radio-v6-station-card radio-station-card miltv-card group relative flex min-w-0 items-center gap-3 overflow-hidden rounded-2xl border p-3 transition hover:-translate-y-0.5 hover:border-[var(--border-neon)] ${isSelected ? 'border-[var(--accent-cyan)] shadow-[var(--glow-panel)]' : 'border-[var(--border-subtle)]'}`}>
                <div className="radio-station-mark flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 text-[var(--accent-cyan)]">
                  {station.favicon && !failedLogos[station.stationuuid] ? <img src={station.favicon} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailedLogos((prev) => ({ ...prev, [station.stationuuid]: true }))} className="h-full w-full object-contain" /> : <AudioLines className="h-6 w-6" />}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-bold text-white" title={station.name}>{station.name}</h3>
                  <p className="mt-1 truncate text-[11px] text-[var(--text-secondary)]">{[station.country, station.language, station.codec].filter(Boolean).join(' · ') || 'Radio internacional'}</p>
                  <p className="mt-1 truncate text-[10px] text-[var(--text-secondary)]">{station.tags.slice(0, 3).join(' · ') || 'Emisión en directo'}</p>
                </div>
                <div className="flex shrink-0 flex-col gap-2">
                  <button type="button" onClick={() => handlePlay(station)} aria-label={isSelected && playing ? `Pausar ${station.name}` : `Reproducir ${station.name}`} className="tv-focus flex h-9 w-9 items-center justify-center rounded-xl miltv-active-btn text-white">
                    {isSelected && playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-current" />}
                  </button>
                  <button type="button" onClick={() => onToggleFavorite(channel)} aria-label={isFavorite ? 'Quitar de favoritos' : 'Agregar a favoritos'} className={`tv-focus flex h-9 w-9 items-center justify-center rounded-xl border ${isFavorite ? 'border-[var(--border-neon)] bg-[var(--premium-gold-soft)] text-[var(--accent-cyan)]' : 'border-white/10 text-slate-300 hover:border-[var(--border-neon)] hover:text-[var(--accent-cyan)]'}`}>
                    <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : !error ? (
        <div className="miltv-panel rounded-2xl p-10 text-center">
          <Radio className="mx-auto h-9 w-9 text-[var(--accent-cyan)]" />
          <p className="mt-3 font-bold text-white">No encontramos emisoras</p>
          <p className="mt-1 text-xs text-[var(--text-secondary)]">Probá otra categoría o una búsqueda diferente.</p>
        </div>
      ) : null}

      {selectedStation && selectedChannel && (
        <section className="radio-v6-player miltv-panel fixed inset-x-3 bottom-3 z-30 mx-auto max-w-5xl rounded-2xl border border-[var(--border-neon)] p-3 shadow-[var(--glow-active)] md:bottom-5">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[var(--bg-card)] text-[var(--accent-cyan)]"><Volume2 className="h-5 w-5" /></div>
            <div className="min-w-0 flex-1">
              <p className="text-[9px] font-bold uppercase tracking-widest text-[var(--accent-cyan)]">Reproduciendo radio</p>
              <p className="truncate text-sm font-bold text-white">{selectedStation.name}</p>
              {playbackError && <p role="alert" className="truncate text-[10px] text-rose-300">{playbackError}</p>}
            </div>
            <audio
              ref={audioRef}
              controls
              preload="none"
              onError={handleAudioError}
              onPlay={() => setPlaybackError(null)}
              onPlaying={() => {
                setPlaying(true);
                if (selectedChannel && shouldReportPlaybackStarted(selectedChannel, lastPlaybackSessionKeyRef.current)) {
                  lastPlaybackSessionKeyRef.current = getPlaybackSessionKey(selectedChannel);
                  onPlaybackStarted?.(selectedChannel);
                }
              }}
              onPause={() => setPlaying(false)}
              className="h-9 min-w-0 w-36 shrink-0"
              aria-label="Controles de reproducción de radio"
            />
            <button type="button" onClick={() => { audioRef.current?.pause(); audioRef.current?.removeAttribute('src'); audioRef.current?.load(); setSelectedStation(null); setPlaying(false); setPlaybackError(null); }} className="tv-focus rounded-xl border border-white/10 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-rose-400/60 hover:text-rose-200">Cerrar</button>
          </div>
        </section>
      )}
    </div>
  );
};
