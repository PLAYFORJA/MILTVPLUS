import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  AlertTriangle,
  Captions,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Radio,
  RefreshCw,
  Server,
  Star,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { Channel } from '../types/tv';
import { DEFAULT_PLAYBACK_PREFERENCES, loadPlaybackPreferencesSupabase, PlaybackPreferences } from '../lib/supabase';

function isLowPowerPlaybackDevice(): boolean {
  const threads = typeof navigator !== 'undefined' ? navigator.hardwareConcurrency || 4 : 4;
  const memory = (typeof navigator !== 'undefined' ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory : undefined) || 8;
  return threads <= 2 || memory <= 4;
}

interface HlsPlayerProps {
  channel?: Channel | null;
  url?: string;
  title?: string;
  isFavorite?: boolean;
  autoPlay?: boolean;
  isLive?: boolean;
  autoFullscreen?: boolean;
  compactStage?: boolean;
  variant?: 'neon' | 'crimson';
  onToggleFavorite?: (channelId: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose?: () => void;
}

export const HlsPlayer: React.FC<HlsPlayerProps> = ({
  channel,
  url,
  title,
  isFavorite = false,
  autoPlay = true,
  isLive = true,
  autoFullscreen = false,
  compactStage = false,
  variant = 'neon',
  onToggleFavorite,
  onPrev,
  onNext,
  onClose,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const onNextRef = useRef(onNext);
  const onPrevRef = useRef(onPrev);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onNextRef.current = onNext;
    onPrevRef.current = onPrev;
    onCloseRef.current = onClose;
  }, [onNext, onPrev, onClose]);

  const effectiveChannel: Channel | null = useMemo(() => {
    if (channel) return channel;
    if (url) {
      return {
        id: `direct-${url}`,
        name: title || 'Señal en Directo',
        streamUrl: url,
        group: isLive ? 'En Vivo' : 'Cine',
      };
    }
    return null;
  }, [channel, isLive, title, url]);

  const serverUrls = useMemo(() => {
    if (!effectiveChannel) return [];
    const list = [
      effectiveChannel.streamUrl,
      ...(effectiveChannel.fallbackUrls || []),
    ].filter(Boolean);
    return Array.from(new Set(list));
  }, [effectiveChannel]);

  const [serverIndex, setServerIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [retryStatus, setRetryStatus] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [autoplayMutedNotice, setAutoplayMutedNotice] = useState(false);
  const [volume, setVolume] = useState(85);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [skipCountdown, setSkipCountdown] = useState<number | null>(null);
  const [levels, setLevels] = useState<{ index: number; label: string }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackPreferences, setPlaybackPreferences] = useState<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const playbackPreferencesRef = useRef<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const [isSubtitlesEnabled, setIsSubtitlesEnabled] = useState(DEFAULT_PLAYBACK_PREFERENCES.subtitlesEnabled);
  const [audioTracks, setAudioTracks] = useState<{ index: number; label: string; language: string }[]>([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState(-1);

  useEffect(() => {
    let cancelled = false;
    void loadPlaybackPreferencesSupabase()
      .then((preferences) => {
        if (!cancelled) setPlaybackPreferences(preferences);
      })
      .catch(() => {
        // Keep local defaults if account preferences are unavailable.
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    playbackPreferencesRef.current = playbackPreferences;
    setIsSubtitlesEnabled(playbackPreferences.subtitlesEnabled);
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackPreferences.playbackSpeed;
      Array.from(videoRef.current.textTracks).forEach((track) => {
        track.mode = playbackPreferences.subtitlesEnabled ? 'showing' : 'hidden';
      });
    }

    const hls = hlsRef.current;
    if (!hls) return;

    const targetHeight = playbackPreferences.playbackQuality === 'auto'
      ? 0
      : Math.min(Number.parseInt(playbackPreferences.playbackQuality, 10), isLowPowerPlaybackDevice() ? 720 : 1080);
    const matchingLevels = hls.levels
      .map((level, index) => ({ index, height: level.height || 0 }))
      .filter((level) => targetHeight > 0 && level.height > 0 && level.height <= targetHeight)
      .sort((a, b) => b.height - a.height);
    const selectedLevel = targetHeight === 0 ? -1 : matchingLevels[0]?.index ?? 0;
    hls.currentLevel = selectedLevel;
    setCurrentLevel(selectedLevel);

    if (playbackPreferences.audioLanguage !== 'Original' && hls.audioTracks.length > 0) {
      const languageCode = playbackPreferences.audioLanguage === 'Español'
        ? 'es'
        : playbackPreferences.audioLanguage === 'English'
          ? 'en'
          : 'pt';
      const index = hls.audioTracks.findIndex((track) => (track.lang || '').toLowerCase().startsWith(languageCode));
      if (index >= 0) {
        hls.audioTrack = index;
        setCurrentAudioTrack(index);
      }
    }
    if (hls.subtitleTracks.length > 0) {
      hls.subtitleTrack = playbackPreferences.subtitlesEnabled ? 0 : -1;
    }
  }, [playbackPreferences]);

  useEffect(() => {
    setServerIndex(0);
  }, [effectiveChannel?.id, effectiveChannel?.streamUrl]);

  useEffect(() => {
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  useEffect(() => {
    if (!autoFullscreen || !containerRef.current) return;
    const el = containerRef.current;
    const timer = window.setTimeout(() => {
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {
          // Ignore fullscreen restriction in embedded sandbox
        });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [autoFullscreen, effectiveChannel?.id]);

  const safePlay = useCallback((videoEl: HTMLVideoElement) => {
    videoEl
      .play()
      .then(() => {
        setIsPlaying(true);
        setAutoplayMutedNotice(false);
      })
      .catch(() => {
        videoEl.muted = true;
        setIsMuted(true);
        setAutoplayMutedNotice(true);
        videoEl
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      });
  }, []);

  const activeStreamUrl = serverUrls[serverIndex] || effectiveChannel?.streamUrl || '';

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!effectiveChannel || !videoEl) return;
    if (!activeStreamUrl) {
      setIsBuffering(false);
      setIsPlaying(false);
      setRetryStatus(null);
      setErrorMessage('Este canal o título no tiene una fuente de reproducción configurada.');
      return;
    }

    setErrorMessage(null);
    setRetryStatus(null);
    setSkipCountdown(null);
    setIsBuffering(true);
    setLevels([]);
    setCurrentLevel(-1);
    setAudioTracks([]);
    setCurrentAudioTrack(-1);
    setProgressPct(0);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let retryCount = 0;
    const maxRetries = 2;
    const isHlsStream =
      activeStreamUrl.includes('.m3u8') || !/\.(mp4|webm|ogg)(\?|$)/i.test(activeStreamUrl);

    if (isHlsStream && Hls.isSupported()) {
      const lowPowerDevice = isLowPowerPlaybackDevice();
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: false,
        capLevelToPlayerSize: true,
        startLevel: -1,
        maxBufferLength: 18,
        maxMaxBufferLength: 24,
        backBufferLength: 18,
        maxBufferSize: 24 * 1000 * 1000,
        abrEwmaDefaultEstimate: 1_500_000,
        abrBandWidthFactor: 0.8,
        abrBandWidthUpFactor: 0.6,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 6,
        maxLiveSyncPlaybackRate: 1.05,
        manifestLoadingTimeOut: 15000,
        fragLoadingTimeOut: 20000,
        manifestLoadingMaxRetry: 2,
        fragLoadingMaxRetry: 3,
      });
      hlsRef.current = hls;
      hls.loadSource(activeStreamUrl);
      hls.attachMedia(videoEl);

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        setIsBuffering(false);
        setRetryStatus(null);
        if (data.levels && data.levels.length > 0) {
          const maxHeight = lowPowerDevice ? 720 : 1080;
          const eligibleLevels = data.levels
            .map((level, index) => ({ index, height: level.height || 0 }))
            .filter((level) => level.height === 0 || level.height <= maxHeight);
          const highestEligibleIndex = eligibleLevels.length > 0
            ? eligibleLevels[eligibleLevels.length - 1].index
            : 0;
          hls.autoLevelCapping = highestEligibleIndex;
          setLevels(eligibleLevels.map((level) => ({
            index: level.index,
            label: level.height ? `${level.height}p` : `Nivel ${level.index + 1}`,
          })));
          const preference = playbackPreferencesRef.current;
          const targetHeight = preference.playbackQuality === 'auto'
            ? 0
            : Math.min(Number.parseInt(preference.playbackQuality, 10), maxHeight);
          const matchingLevels = eligibleLevels
            .filter((level) => targetHeight > 0 && level.height > 0 && level.height <= targetHeight)
            .sort((a, b) => b.height - a.height);
          const selectedLevel = targetHeight === 0 ? -1 : matchingLevels[0]?.index ?? eligibleLevels[0]?.index ?? 0;
          hls.currentLevel = selectedLevel;
          setCurrentLevel(selectedLevel);
        }
        const preference = playbackPreferencesRef.current;
        const syncAudioTracks = () => {
          const availableAudioTracks = hls.audioTracks.map((track, index) => {
            const language = (track.lang || '').toLowerCase();
            const label = track.name || (language ? language.toUpperCase() : `Pista ${index + 1}`);
            return { index, label, language };
          });
          setAudioTracks(availableAudioTracks);
          setCurrentAudioTrack(hls.audioTrack);
          if (preference.audioLanguage !== 'Original' && availableAudioTracks.length > 0) {
            const languageCode = preference.audioLanguage === 'Español' ? 'es' : preference.audioLanguage === 'English' ? 'en' : 'pt';
            const preferredTrack = availableAudioTracks.find((track) => track.language.startsWith(languageCode));
            if (preferredTrack) {
              hls.audioTrack = preferredTrack.index;
              setCurrentAudioTrack(preferredTrack.index);
            }
          }
        };
        syncAudioTracks();
        hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, syncAudioTracks);
        hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, (_event, data) => {
          setCurrentAudioTrack(data.id);
        });
        if (hls.subtitleTracks.length > 0) {
          hls.subtitleTrack = preference.subtitlesEnabled ? 0 : -1;
        }
        if (autoPlay) {
          safePlay(videoEl);
        } else {
          setIsPlaying(false);
        }
      });

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (!data.fatal) return;

        if (retryCount < maxRetries) {
          retryCount += 1;
          setRetryStatus(`Reconectando señal (intento ${retryCount}/${maxRetries})...`);
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
          } else {
            hls.startLoad();
          }
          return;
        }

        setIsBuffering(false);
        setIsPlaying(false);
        setRetryStatus(null);
        setErrorMessage(
          data.type === Hls.ErrorTypes.NETWORK_ERROR
            ? 'No se pudo descargar el manifiesto o los segmentos. La fuente puede estar offline, geobloqueada o bloquear solicitudes del navegador (CORS).'
            : 'La fuente respondió, pero el dispositivo no pudo decodificar la transmisión HLS.'
        );
        if (onNextRef.current) {
          setSkipCountdown(5);
        }
      });
    } else if (isHlsStream && videoEl.canPlayType('application/vnd.apple.mpegurl')) {
      // Safari and compatible TV browsers can play HLS natively.
      videoEl.src = activeStreamUrl;
      if (autoPlay) safePlay(videoEl);
      else setIsBuffering(false);
    } else if (isHlsStream) {
      // Do not assign an HLS manifest to a browser that cannot decode it.
      setIsBuffering(false);
      setIsPlaying(false);
      setErrorMessage('Este dispositivo no ofrece soporte HLS compatible. Probá desde un navegador o dispositivo con reproducción HLS.');
    } else {
      videoEl.src = activeStreamUrl;
      if (autoPlay) safePlay(videoEl);
      else setIsBuffering(false);
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [activeStreamUrl, autoPlay, effectiveChannel, isLive, reloadNonce, safePlay]);

  useEffect(() => {
    if (skipCountdown === null) return;
    if (skipCountdown <= 0) {
      setSkipCountdown(null);
      onNextRef.current?.();
      return;
    }
    const timer = window.setTimeout(() => {
      setSkipCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [skipCountdown]);

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    videoEl.muted = isMuted;
    videoEl.volume = volume / 100;
  }, [isMuted, volume]);

  const handleTogglePlay = useCallback(() => {
    const videoEl = videoRef.current;
    if (!videoEl) return;
    if (videoEl.paused) {
      safePlay(videoEl);
    } else {
      videoEl.pause();
      setIsPlaying(false);
    }
  }, [safePlay]);

  const handleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    try {
      if (!document.fullscreenElement) {
        await containerRef.current.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch {
      // Fullscreen restricted by host iframe policy
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (activeEl?.closest('[data-sidebar], [role="dialog"], [aria-modal="true"]')) return;

      if (e.key === 'ChannelUp' || e.key === 'PageUp' || e.key === 'MediaTrackPrevious') {
        e.preventDefault();
        onPrevRef.current?.();
      } else if (e.key === 'ChannelDown' || e.key === 'PageDown' || e.key === 'MediaTrackNext') {
        e.preventDefault();
        onNextRef.current?.();
      } else if (e.key === 'Escape' || e.key === 'Backspace') {
        e.preventDefault();
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined);
        } else {
          onCloseRef.current?.();
        }
      } else if (e.key === 'MediaPlayPause' || e.key === 'PlayPause') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.key === 'MediaPlay') {
        e.preventDefault();
        if (videoRef.current) safePlay(videoRef.current);
      } else if (e.key === 'MediaPause' || e.key === 'MediaStop') {
        e.preventDefault();
        videoRef.current?.pause();
        setIsPlaying(false);
      } else if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && activeEl?.closest('[data-player-container]')) {
        const player = activeEl.closest<HTMLElement>('[data-player-container]');
        const controls = Array.from(player?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') || [])
          .filter((button) => button.getClientRects().length > 0);
        const currentButton = activeEl.closest('button');
        const currentIndex = currentButton ? controls.indexOf(currentButton) : -1;
        const direction = e.key === 'ArrowRight' ? 1 : -1;
        const nextIndex = currentIndex < 0
          ? (direction > 0 ? 0 : controls.length - 1)
          : Math.max(0, Math.min(controls.length - 1, currentIndex + direction));
        if (controls[nextIndex]) {
          e.preventDefault();
          controls[nextIndex].focus();
        }
      } else if (e.key === 'ArrowUp' && activeEl?.closest('[data-player-container]')) {
        e.preventDefault();
        onPrevRef.current?.();
      } else if (e.key === 'ArrowDown' && activeEl?.closest('[data-player-container]')) {
        e.preventDefault();
        onNextRef.current?.();
      } else if (e.key === 'm' || e.key === 'M') {
        setIsMuted((m) => !m);
      } else if (e.key === 'f' || e.key === 'F') {
        handleFullscreen();
      } else if (e.key === 'k' || e.key === 'K') {
        handleTogglePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFullscreen, handleTogglePlay]);

  const handleChangeQuality = (levelIndex: number) => {
    setCurrentLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
  };

  const handleSwitchServer = () => {
    setSkipCountdown(null);
    if (serverUrls.length > 1) {
      setServerIndex((prev) => (prev + 1) % serverUrls.length);
    } else {
      setReloadNonce((n) => n + 1);
    }
  };

  const handleSeek = (e: React.MouseEvent<HTMLDivElement>) => {
    const videoEl = videoRef.current;
    if (!videoEl || !Number.isFinite(duration) || duration <= 0) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    videoEl.currentTime = ratio * duration;
    setProgressPct(ratio * 100);
  };

  if (!effectiveChannel) return null;

  const qualityLabel =
    currentLevel >= 0
      ? levels.find((l) => l.index === currentLevel)?.label || '1080p'
      : levels.some((l) => l.label.includes('1080'))
        ? '1080p'
        : levels[levels.length - 1]?.label || 'Auto';

  const containerStyleClass =
    variant === 'crimson'
      ? 'tv-focus relative overflow-hidden rounded-2xl border-[1.5px] border-rose-500/80 bg-[#0d040a] shadow-[0_0_28px_rgba(244,63,94,0.3)]'
      : 'miltv-panel tv-focus relative overflow-hidden rounded-2xl bg-[#020814]';

  const progressGradient =
    variant === 'crimson'
      ? 'from-rose-600 to-pink-500 shadow-[0_0_12px_rgba(244,63,94,0.85)]'
      : 'from-[#2589FF] to-[#00E5FF] shadow-[0_0_12px_rgba(0,229,255,0.85)]';

  return (
    <div
      ref={containerRef}
      data-player-container
      tabIndex={0}
      className={containerStyleClass}
    >
      {/* Panoramic Video Stage */}
      <div
        className={`relative w-full bg-black ${
          compactStage && !isFullscreen
            ? 'aspect-video lg:aspect-[21/8.5] lg:min-h-[300px] lg:max-h-[370px]'
            : 'aspect-video'
        }`}
      >
        <video
          ref={videoRef}
          playsInline
          onClick={handleTogglePlay}
          onLoadedMetadata={() => {
            const d = videoRef.current?.duration;
            if (d && Number.isFinite(d)) setDuration(d);
          }}
          onTimeUpdate={() => {
            const vid = videoRef.current;
            if (!vid) return;
            if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
              setDuration(vid.duration);
              setProgressPct(Math.min(100, (vid.currentTime / vid.duration) * 100));
            } else {
              // Live streams have no finite VOD timeline; never show fabricated progress.
              setProgressPct(0);
            }
          }}
          onPlaying={() => {
            setIsBuffering(false);
            setRetryStatus(null);
            setIsPlaying(true);
          }}
          onWaiting={() => setIsBuffering(true)}
          onPause={() => setIsPlaying(false)}
          onError={() => {
            if (!activeStreamUrl.includes('.m3u8')) {
              setIsBuffering(false);
              setErrorMessage('Señal offline — Error al cargar el video.');
              if (onNextRef.current) setSkipCountdown(5);
            }
          }}
          className="h-full w-full cursor-pointer object-cover"
        />

        {/* Top-Left Live Indicator + Server / Audio Badges */}
        <div className="absolute top-4 left-4 z-20 flex flex-wrap items-center gap-2">
          {isLive ? (
            <span className="pointer-events-none inline-flex items-center gap-2 rounded-full border border-red-400/55 bg-gradient-to-r from-red-600/95 to-red-500/85 px-3.5 py-1 text-xs font-extrabold tracking-wide text-white shadow-[0_0_18px_rgba(239,68,68,0.55)]">
              <Radio className="h-3.5 w-3.5" />
              <span>EN VIVO</span>
            </span>
          ) : (
            <span className="pointer-events-none inline-flex items-center gap-2 rounded-full border border-[var(--border-neon)] bg-[#06183b]/85 px-3.5 py-1 text-xs font-bold tracking-wide text-white backdrop-blur-md">
              <span>{effectiveChannel.group}</span>
            </span>
          )}

          {serverUrls.length > 1 && (
            <button
              type="button"
              onClick={handleSwitchServer}
              title="Cambiar de servidor HLS"
              className="tv-focus inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#040B1A]/80 px-3 py-1 text-[11px] font-semibold text-slate-200 backdrop-blur-md hover:border-[var(--accent-cyan)] hover:text-white"
            >
              <Server className="h-3 w-3 text-[var(--accent-cyan)]" />
              <span>
                Srv {serverIndex + 1}/{serverUrls.length}
              </span>
            </button>
          )}

          {autoplayMutedNotice && isMuted && !errorMessage && (
            <button
              type="button"
              onClick={() => {
                setIsMuted(false);
                setAutoplayMutedNotice(false);
                if (videoRef.current) {
                  videoRef.current.muted = false;
                  videoRef.current.volume = volume / 100;
                }
              }}
              className="tv-focus inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-500/25 px-3 py-1 text-[11px] font-bold text-amber-200 backdrop-blur-md hover:bg-amber-500/40"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Activar audio</span>
            </button>
          )}
        </div>

        {/* Top-Right Quick Actions */}
        <div className="absolute top-4 right-4 z-20 flex items-center gap-2">
          {onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Canal anterior"
              title="Canal anterior (Flecha arriba / CH+)"
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/75 text-white backdrop-blur-md hover:border-[var(--border-neon)]"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
          )}
          {onNext && (
            <button
              type="button"
              onClick={onNext}
              aria-label="Siguiente canal"
              title="Siguiente canal (Flecha abajo / CH-)"
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/75 text-white backdrop-blur-md hover:border-[var(--border-neon)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(effectiveChannel.id)}
              aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/75 text-white backdrop-blur-md hover:border-[var(--border-neon)]"
            >
              <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar reproductor"
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/75 text-white backdrop-blur-md hover:border-[var(--border-neon)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Buffering / Reconnecting Pill */}
        {(isBuffering || retryStatus) && !errorMessage && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/45">
            <div className="miltv-panel rounded-xl px-4 py-2 text-xs font-semibold text-white">
              {retryStatus || 'Cargando señal HLS (.m3u8)...'}
            </div>
          </div>
        )}

        {/* Stream Error & Server Switch Overlay */}
        {errorMessage && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-[#040B1A]/95 p-6 text-center">
            <AlertTriangle className="mb-2 h-8 w-8 text-amber-400" />
            <p className="font-display text-base font-bold text-white">{activeStreamUrl ? 'Señal offline' : 'Fuente no disponible'}</p>
            <p className="mt-1 max-w-md text-xs text-slate-300">{errorMessage}</p>
            {skipCountdown !== null && (
              <p className="mt-1.5 text-xs font-semibold text-[var(--accent-cyan)]">
                Pasando al siguiente canal en {skipCountdown}s...
              </p>
            )}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setSkipCountdown(null);
                  setReloadNonce((n) => n + 1);
                }}
                className="tv-focus inline-flex items-center gap-1.5 rounded-xl miltv-active-btn px-4 py-2 text-xs font-semibold text-white"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Reintentar</span>
              </button>

              <button
                type="button"
                onClick={handleSwitchServer}
                className="tv-focus inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-neon)] bg-[#071534]/80 px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--accent)]"
              >
                <Server className="h-3.5 w-3.5 text-[var(--accent-cyan)]" />
                <span>Cambiar de servidor</span>
              </button>

              {onNext && (
                <button
                  type="button"
                  onClick={() => {
                    setSkipCountdown(null);
                    onNext();
                  }}
                  className="tv-focus rounded-xl border border-white/25 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-[var(--border-neon)] hover:text-white"
                >
                  Siguiente canal →
                </button>
              )}
            </div>
          </div>
        )}

        {/* Bottom Translucent Overlay Bar */}
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#020816]/95 via-[#030b1e]/85 to-transparent px-4 pt-10 pb-3.5 sm:px-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                className="tv-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-[var(--accent)]"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
              </button>
              <h2 className="truncate font-display text-base font-bold text-white sm:text-xl">
                {effectiveChannel.name}
                {isLive ? ' — En Directo' : ''}
              </h2>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {levels.length > 0 ? (
                <select
                  aria-label="Calidad HLS"
                  value={currentLevel}
                  onChange={(e) => handleChangeQuality(Number(e.target.value))}
                  className="tv-focus rounded-md border border-white/25 bg-[#071430]/85 px-2.5 py-1 font-mono text-xs font-semibold text-white"
                >
                  <option value={-1}>Auto ({qualityLabel})</option>
                  {levels.map((lvl) => (
                    <option key={lvl.index} value={lvl.index}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="rounded-md border border-white/25 bg-[#071430]/85 px-2.5 py-1 font-mono text-xs font-semibold text-white">
                  HLS
                </span>
              )}

              {audioTracks.length > 0 && (
                <select
                  aria-label="Idioma de audio"
                  title="Cambiar pista o idioma de audio disponible en esta señal"
                  value={currentAudioTrack}
                  onChange={(event) => {
                    const index = Number(event.target.value);
                    setCurrentAudioTrack(index);
                    if (hlsRef.current) hlsRef.current.audioTrack = index;
                  }}
                  className="tv-focus max-w-36 rounded-md border border-white/25 bg-[#071430]/85 px-2 py-1 font-mono text-[11px] font-semibold text-white"
                >
                  <option value={-1}>Audio automático</option>
                  {audioTracks.map((track) => (
                    <option key={track.index} value={track.index}>
                      {track.label}{track.language ? ` · ${track.language.toUpperCase()}` : ''}
                    </option>
                  ))}
                </select>
              )}
              <select
                aria-label="Velocidad de reproducción"
                value={String(playbackPreferences.playbackSpeed)}
                onChange={(event) => {
                  const speed = Number(event.target.value) as PlaybackPreferences['playbackSpeed'];
                  const next = { ...playbackPreferences, playbackSpeed: speed };
                  setPlaybackPreferences(next);
                  if (videoRef.current) videoRef.current.playbackRate = speed;
                }}
                className="tv-focus rounded-md border border-white/25 bg-[#071430]/85 px-2 py-1 font-mono text-[11px] font-semibold text-white"
              >
                {[0.5, 0.75, 1, 1.25, 1.5, 2].map((speed) => <option key={speed} value={speed}>{speed}x</option>)}
              </select>
              <button
                type="button"
                aria-label={isSubtitlesEnabled ? 'Desactivar subtítulos' : 'Activar subtítulos'}
                disabled={!hlsRef.current?.subtitleTracks.length}
                onClick={() => {
                  const enabled = !isSubtitlesEnabled;
                  setIsSubtitlesEnabled(enabled);
                  if (hlsRef.current) hlsRef.current.subtitleTrack = enabled ? 0 : -1;
                }}
                className={`tv-focus flex h-8 w-8 items-center justify-center rounded-lg border text-white disabled:opacity-40 ${isSubtitlesEnabled ? 'border-[var(--accent-cyan)] bg-[var(--accent)]/30' : 'border-white/20 hover:bg-white/10'}`}
              >
                <Captions className="h-4 w-4" />
              </button>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setIsMuted((m) => !m);
                    setAutoplayMutedNotice(false);
                  }}
                  aria-label={isMuted ? 'Activar sonido' : 'Silenciar'}
                  className="tv-focus flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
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
                    const v = Number(e.target.value);
                    setVolume(v);
                    if (v > 0 && isMuted) {
                      setIsMuted(false);
                      setAutoplayMutedNotice(false);
                    }
                  }}
                  aria-label="Volumen"
                  className="hidden w-20 accent-[var(--accent-cyan)] sm:block"
                />
              </div>

              <button
                type="button"
                onClick={handleFullscreen}
                aria-label={isFullscreen ? 'Salir de pantalla completa' : 'Pantalla completa'}
                className="tv-focus flex h-8 w-8 items-center justify-center rounded-lg text-white hover:bg-white/10"
              >
                {isFullscreen ? (
                  <Minimize2 className="h-4 w-4" />
                ) : (
                  <Maximize2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Glowing Progress Bar */}
          <div
            onClick={handleSeek}
            role={duration > 0 ? 'slider' : undefined}
            aria-label="Progreso de reproducción"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={Math.round(progressPct)}
            className={`relative mt-2.5 h-1.5 w-full rounded-full bg-white/20 ${
              duration > 0 ? 'cursor-pointer' : ''
            }`}
          >
            <div
              style={{ width: `${Math.max(4, Math.min(100, progressPct))}%` }}
              className={`relative h-full rounded-full bg-gradient-to-r transition-[width] duration-150 ${progressGradient}`}
            >
              <span className="absolute top-1/2 -right-1.5 h-3 w-3 -translate-y-1/2 rounded-full bg-white shadow-[0_0_10px_#ffffff]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
