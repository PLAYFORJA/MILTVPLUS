import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Star,
  Subtitles,
  Tv,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { Channel } from '../types/tv';

interface VideoPlayerProps {
  channel: Channel | null;
  isFavorite: boolean;
  onToggleFavorite: (channelId: string) => void;
  onPrevChannel: () => void;
  onNextChannel: () => void;
}

type QualityOption = 'Auto' | '4K' | '1080p' | '720p';

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  isFavorite,
  onToggleFavorite,
  onPrevChannel,
  onNextChannel,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolume] = useState(80);
  const [quality, setQuality] = useState<QualityOption>('Auto');
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [streamError, setStreamError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [clockText, setClockText] = useState(() =>
    new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit' })
  );

  useEffect(() => {
    const timer = window.setInterval(() => {
      setClockText(
        new Date().toLocaleTimeString('es-ES', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  useEffect(() => {
    setStreamError(null);
    setIsPlaying(true);

    const videoEl = videoRef.current;
    if (!channel?.streamUrl || !videoEl) {
      setIsBuffering(false);
      return;
    }

    const url = channel.streamUrl;
    let hls: Hls | null = null;
    setIsBuffering(true);

    if (url.includes('.m3u8') && Hls.isSupported()) {
      hls = new Hls({ enableWorker: true, lowLatencyMode: true });
      hls.loadSource(url);
      hls.attachMedia(videoEl);
      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        setIsBuffering(false);
        videoEl.play().catch(() => {
          setIsPlaying(false);
        });
      });
      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          setIsBuffering(false);
          setStreamError('No se pudo cargar la señal HLS en este navegador.');
        }
      });
    } else {
      videoEl.src = url;
      videoEl
        .play()
        .then(() => setIsBuffering(false))
        .catch(() => {
          setIsBuffering(false);
        });
    }

    return () => {
      if (hls) {
        hls.destroy();
      }
      if (videoEl) {
        videoEl.pause();
        videoEl.removeAttribute('src');
        videoEl.load();
      }
    };
  }, [channel]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = isMuted;
    videoEl.volume = volume / 100;
  }, [isMuted, volume]);

  const handleTogglePlay = () => {
    const next = !isPlaying;
    setIsPlaying(next);
    if (channel?.streamUrl && videoRef.current) {
      if (next) {
        videoRef.current.play().catch(() => setIsPlaying(false));
      } else {
        videoRef.current.pause();
      }
    }
  };

  const handleToggleFullscreen = async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Ignored if fullscreen is blocked by iframe policy
    }
  };

  if (!channel) {
    return (
      <div className="flex aspect-video w-full flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#131822] p-8 text-center">
        <Tv className="mb-3 h-10 w-10 text-slate-500" />
        <p className="font-display text-lg font-semibold text-slate-200">
          Selecciona un canal para iniciar la reproducción
        </p>
        <p className="mt-1 text-sm text-slate-400">
          Usa las flechas del mando o haz clic sobre cualquier canal de la guía.
        </p>
      </div>
    );
  }

  return (
    <section aria-label="Reproductor de TV" className="space-y-4">
      <div
        ref={containerRef}
        className="group relative aspect-video w-full overflow-hidden rounded-xl border border-slate-800 bg-black"
      >
        {channel.streamUrl && !streamError ? (
          <video
            ref={videoRef}
            playsInline
            onCanPlay={() => setIsBuffering(false)}
            onError={() => {
              setIsBuffering(false);
              setStreamError('La URL de transmisión no es compatible o fue bloqueada por CORS.');
            }}
            className="h-full w-full object-contain bg-black"
          />
        ) : (
          <div className="relative h-full w-full overflow-hidden bg-[#0E131D]">
            {channel.backdropUrl ? (
              <img
                src={channel.backdropUrl}
                alt={channel.name}
                referrerPolicy="no-referrer"
                className={`h-full w-full object-cover transition-transform duration-700 ${
                  isPlaying ? 'scale-[1.02]' : 'scale-100 opacity-60'
                }`}
              />
            ) : (
              <div className="h-full w-full bg-gradient-to-br from-slate-900 via-[#111927] to-[#0B0E14]" />
            )}

            {/* Measured contrast scrim */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0B0E14] via-[#0B0E14]/45 to-black/35" />

            {/* Center broadcast frame info */}
            <div className="absolute inset-0 flex flex-col justify-between p-5 sm:p-7">
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3 text-xs font-medium text-slate-200">
                  <span className="font-mono tabular-nums text-slate-300">
                    CH {channel.number}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{channel.countryName}</span>
                  <span aria-hidden="true">·</span>
                  <span>{channel.resolution}</span>
                </div>

                <div className="flex items-center gap-2 text-xs font-medium">
                  {isPlaying && !streamError ? (
                    <span className="inline-flex items-center gap-2 text-white">
                      <span className="h-2 w-2 rounded-full bg-red-600" aria-hidden="true" />
                      <span>EN VIVO</span>
                    </span>
                  ) : (
                    <span className="text-slate-300">EN PAUSA</span>
                  )}
                  <span aria-hidden="true" className="text-slate-500">·</span>
                  <span className="font-mono tabular-nums text-slate-300">{clockText}</span>
                </div>
              </div>

              <div className="max-w-2xl">
                {streamError ? (
                  <div className="rounded-lg border border-red-500/40 bg-black/75 p-4 text-sm text-red-200">
                    <p className="font-semibold">{streamError}</p>
                    <p className="mt-1 text-xs text-slate-300">
                      Verifica que el enlace HLS (.m3u8) permita reproducción web HTTPS o prueba otro canal.
                    </p>
                  </div>
                ) : (
                  <>
                    <p className="text-xs font-medium text-blue-400">
                      {channel.category} · {channel.language}
                    </p>
                    <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-white sm:text-3xl">
                      {channel.name}
                    </h2>
                    <p className="mt-1.5 text-sm text-slate-200">
                      {channel.currentProgram.title}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-slate-300/90">
                      {channel.currentProgram.description}
                    </p>
                  </>
                )}

                {subtitlesEnabled && !streamError && (
                  <div className="mt-4 inline-block rounded bg-black/80 px-3 py-1.5 text-xs text-white">
                    [CC] Subtítulos activados · {channel.currentProgram.title} ({channel.language})
                  </div>
                )}
              </div>

              <div className="h-6" />
            </div>
          </div>
        )}

        {isBuffering && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/45">
            <div className="rounded-lg border border-slate-700 bg-[#131822] px-4 py-2 text-xs font-medium text-slate-200">
              Conectando señal en directo...
            </div>
          </div>
        )}

        {/* Interactive Player Controls Bar */}
        <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 bg-[#0B0E14]/90 px-4 py-2.5 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleTogglePlay}
              aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-100 transition-colors hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onPrevChannel}
              aria-label="Canal anterior"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={onNextChannel}
              aria-label="Siguiente canal"
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <ChevronRight className="h-4 w-4" />
            </button>

            <div className="ml-1 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsMuted((prev) => !prev)}
                aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
                className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-500"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={(e) => {
                  const nextVol = Number(e.target.value);
                  setVolume(nextVol);
                  if (nextVol > 0 && isMuted) setIsMuted(false);
                }}
                aria-label="Volumen"
                className="hidden w-20 accent-blue-500 sm:block"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <select
              aria-label="Calidad de vídeo"
              value={quality}
              onChange={(e) => setQuality(e.target.value as QualityOption)}
              className="rounded-md border border-slate-700 bg-[#131822] px-2.5 py-1.5 text-xs font-medium text-slate-200 focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              <option value="Auto">Auto ({channel.resolution})</option>
              <option value="4K">4K UHD</option>
              <option value="1080p">1080p HD</option>
              <option value="720p">720p</option>
            </select>

            <button
              type="button"
              onClick={() => setSubtitlesEnabled((prev) => !prev)}
              aria-pressed={subtitlesEnabled}
              aria-label="Subtítulos"
              className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                subtitlesEnabled
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Subtitles className="h-4 w-4" />
              <span className="hidden sm:inline whitespace-nowrap">CC</span>
            </button>

            <button
              type="button"
              onClick={() => onToggleFavorite(channel.id)}
              aria-pressed={isFavorite}
              aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              className={`flex h-9 items-center gap-1.5 rounded-lg px-2.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-blue-500 ${
                isFavorite
                  ? 'text-amber-400 hover:bg-slate-800'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-400' : ''}`} />
              <span className="hidden sm:inline whitespace-nowrap">Favorito</span>
            </button>

            <button
              type="button"
              onClick={handleToggleFullscreen}
              aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
              className="flex h-9 w-9 items-center justify-center rounded-lg text-slate-300 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-500"
            >
              {isFullscreen ? (
                <Minimize2 className="h-4 w-4" />
              ) : (
                <Maximize2 className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* EPG Now & Next Strip */}
      <div className="flex flex-col justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#131822] p-4 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="font-mono tabular-nums text-slate-300">
              {channel.currentProgram.startTime} – {channel.currentProgram.endTime}
            </span>
            <span aria-hidden="true">·</span>
            <span>Ahora en {channel.name}</span>
          </div>
          <p className="truncate font-display text-base font-semibold text-white">
            {channel.currentProgram.title}
          </p>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-blue-500"
              style={{ width: `${channel.currentProgram.progressPercent}%` }}
            />
          </div>
        </div>

        <div className="shrink-0 border-t border-slate-800 pt-3 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0">
          <p className="text-xs text-slate-400">
            A continuación ·{' '}
            <span className="font-mono tabular-nums text-slate-300">
              {channel.nextProgram.startTime}
            </span>
          </p>
          <p className="mt-0.5 text-sm font-medium text-slate-200">
            {channel.nextProgram.title}
          </p>
        </div>
      </div>
    </section>
  );
};
