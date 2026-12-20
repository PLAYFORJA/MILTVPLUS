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
import { DEFAULT_PLAYBACK_PREFERENCES, loadPlaybackPreferencesLocal, PlaybackPreferences, savePlaybackPreferencesLocal } from '../lib/localState';
import { applyNativeAudioTrackPreference, applyNativeSubtitleTrackPreference, resolveAudioTrackSelection, resolvePreferredAudioTrackIndex, resolvePreferredSubtitleTrackIndex, setNativeAudioTrackIndex } from '../utils/playbackTrackPreferences';
import { playbackQualityFromHeight } from '../utils/playbackPreferences';
import { findNextRemoteFocusableButton, getTopVisibleRemoteDialog, isRemotePlayerInActiveDialog } from '../utils/tvSpatialNavigation';
import { classifyStreamUrl } from '../utils/streamClassification';
import { getPlaybackSessionKey, shouldReportPlaybackStarted } from '../utils/playbackSession';
import { detectDeviceProfile, DeviceProfile, getPlaybackEngineProfile } from '../utils/deviceProfile';
import { resolveHlsPlaybackEngine } from '../utils/hlsPlaybackEngine';
import { resolveRemoteInputKey } from '../utils/remoteControlDiagnostics';

interface NativeAudioTrackLike {
  enabled: boolean;
  language?: string;
  label?: string;
  kind?: string;
}

interface NativeAudioTrackListLike {
  length: number;
  [index: number]: NativeAudioTrackLike;
  addEventListener?: (type: string, listener: EventListener) => void;
  removeEventListener?: (type: string, listener: EventListener) => void;
}

function getNativeAudioTrackList(videoEl: HTMLVideoElement): NativeAudioTrackListLike | null {
  return (videoEl as HTMLVideoElement & { audioTracks?: NativeAudioTrackListLike }).audioTracks ?? null;
}

function getNativeAudioTracks(videoEl: HTMLVideoElement): NativeAudioTrackLike[] {
  const list = getNativeAudioTrackList(videoEl);
  return list ? Array.from({ length: list.length }, (_, index) => list[index]) : [];
}

function mapNativeAudioTracks(tracks: NativeAudioTrackLike[]) {
  return tracks.map((track, index) => {
    const language = (track.language || '').toLowerCase();
    return {
      index,
      label: track.label || (language ? language.toUpperCase() : 'Pista ' + (index + 1)),
      language,
    };
  });
}

function mapMediaErrorToMessage(error: MediaError | null): string {
  if (!error) return 'Señal offline — Error al cargar el video.';
  switch (error.code) {
    case MediaError.MEDIA_ERR_ABORTED:
      return 'La reproducción fue interrumpida antes de completarse.';
    case MediaError.MEDIA_ERR_NETWORK:
      return 'Error de red al descargar el flujo multimedia desde el origen.';
    case MediaError.MEDIA_ERR_DECODE:
      return 'El códec o contenedor del video no pudo decodificarse en este dispositivo.';
    case MediaError.MEDIA_ERR_SRC_NOT_SUPPORTED:
      return 'Formato multimedia o fuente no compatible con este navegador o televisor.';
    default:
      return 'Señal offline — Error al cargar el video.';
  }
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
  deviceProfile?: DeviceProfile | null;
  onToggleFavorite?: (channelId: string) => void;
  onPrev?: () => void;
  onNext?: () => void;
  onClose?: () => void;
  onPlaybackStarted?: (channel: Channel) => void;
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
  deviceProfile,
  onToggleFavorite,
  onPrev,
  onNext,
  onClose,
  onPlaybackStarted,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const stallTimerRef = useRef<number | null>(null);
  const onNextRef = useRef(onNext);
  const onPrevRef = useRef(onPrev);
  const onCloseRef = useRef(onClose);
  const lastPlaybackSessionKeyRef = useRef<string | null>(null);

  const resolvedDeviceProfile = useMemo(
    () => deviceProfile ?? detectDeviceProfile(),
    [deviceProfile]
  );
  const engineProfile = useMemo(
    () => getPlaybackEngineProfile(resolvedDeviceProfile),
    [resolvedDeviceProfile]
  );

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

  useEffect(() => {
    lastPlaybackSessionKeyRef.current = null;
  }, [effectiveChannel?.id, effectiveChannel?.streamUrl]);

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
  const [levels, setLevels] = useState<{ index: number; label: string; height: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [progressPct, setProgressPct] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackPreferences, setPlaybackPreferences] = useState<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const playbackPreferencesRef = useRef<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const [isSubtitlesEnabled, setIsSubtitlesEnabled] = useState(DEFAULT_PLAYBACK_PREFERENCES.subtitlesEnabled);
  const [audioTracks, setAudioTracks] = useState<{ index: number; label: string; language: string }[]>([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState(-1);
  const [isAudioAutomatic, setIsAudioAutomatic] = useState(DEFAULT_PLAYBACK_PREFERENCES.audioLanguage === 'Original');
  const [subtitleTrackCount, setSubtitleTrackCount] = useState(0);

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current !== null) {
      window.clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadPlaybackPreferencesLocal()
      .then((preferences) => {
        if (!cancelled) {
          setPlaybackPreferences(preferences);
          setIsAudioAutomatic(preferences.audioLanguage === 'Original');
        }
      })
      .catch(() => {
        // Keep defaults if local preferences cannot be read.
      });
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    playbackPreferencesRef.current = playbackPreferences;
    setIsSubtitlesEnabled(playbackPreferences.subtitlesEnabled);
    const videoEl = videoRef.current;
    const syncNativeSubtitleTracks = () => {
      if (!videoEl) return;
      const nativeTracks = Array.from(videoEl.textTracks);
      setSubtitleTrackCount(nativeTracks.length);
      applyNativeSubtitleTrackPreference(nativeTracks, playbackPreferences.subtitleLanguage, playbackPreferences.subtitlesEnabled);
    };
    const syncNativeAudioTracks = () => {
      if (!videoEl || hlsRef.current) return;
      const nativeTracks = getNativeAudioTracks(videoEl);
      if (nativeTracks.length === 0) {
        setAudioTracks([]);
        setCurrentAudioTrack(-1);
        return;
      }
      const selectedIndex = applyNativeAudioTrackPreference(nativeTracks, playbackPreferences.audioLanguage);
      setAudioTracks(mapNativeAudioTracks(nativeTracks));
      setCurrentAudioTrack(selectedIndex);
    };
    const refreshNativeAudioTrackState = () => {
      if (!videoEl || hlsRef.current) return;
      const nativeTracks = getNativeAudioTracks(videoEl);
      setAudioTracks(mapNativeAudioTracks(nativeTracks));
      setCurrentAudioTrack(nativeTracks.findIndex((track) => track.enabled));
    };
    const nativeAudioTrackList = videoEl ? getNativeAudioTrackList(videoEl) : null;
    const syncPlaybackSpeed = () => {
      if (videoEl) videoEl.playbackRate = playbackPreferences.playbackSpeed;
    };
    if (videoEl) {
      syncPlaybackSpeed();
      videoEl.addEventListener('loadedmetadata', syncPlaybackSpeed);
      syncNativeSubtitleTracks();
      syncNativeAudioTracks();
      videoEl.addEventListener('loadedmetadata', syncNativeSubtitleTracks);
      videoEl.addEventListener('loadedmetadata', syncNativeAudioTracks);
      videoEl.textTracks.addEventListener('addtrack', syncNativeSubtitleTracks);
      videoEl.textTracks.addEventListener('removetrack', syncNativeSubtitleTracks);
      videoEl.textTracks.addEventListener('change', syncNativeSubtitleTracks);
      nativeAudioTrackList?.addEventListener?.('addtrack', syncNativeAudioTracks);
      nativeAudioTrackList?.addEventListener?.('removetrack', syncNativeAudioTracks);
      nativeAudioTrackList?.addEventListener?.('change', refreshNativeAudioTrackState);
    }
    const hls = hlsRef.current;
    if (hls) {
      const targetHeight = playbackPreferences.playbackQuality === 'auto' ? 0 : Math.min(Number.parseInt(playbackPreferences.playbackQuality, 10), engineProfile.maxHeight);
      const matchingLevels = hls.levels.map((level, index) => ({ index, height: level.height || 0 })).filter((level) => targetHeight > 0 && level.height > 0 && level.height <= targetHeight).sort((a, b) => b.height - a.height);
      const selectedLevel = targetHeight === 0 ? -1 : matchingLevels[0]?.index ?? 0;
      hls.currentLevel = selectedLevel;
      setCurrentLevel(selectedLevel);
      if (hls.audioTracks.length > 0) {
        const selectedIndex = resolvePreferredAudioTrackIndex(hls.audioTracks.map((track) => ({ language: track.lang, label: track.name, isDefault: track.default })), playbackPreferences.audioLanguage);
        if (selectedIndex >= 0) { hls.audioTrack = selectedIndex; setCurrentAudioTrack(selectedIndex); }
      }
      const selectedSubtitleIndex = resolvePreferredSubtitleTrackIndex(hls.subtitleTracks.map((track) => ({ language: track.lang, label: track.name, isDefault: track.default })), playbackPreferences.subtitleLanguage);
      hls.subtitleTrack = playbackPreferences.subtitlesEnabled ? selectedSubtitleIndex : -1;
    }
    return () => {
      if (videoEl) {
        videoEl.removeEventListener('loadedmetadata', syncPlaybackSpeed);
        videoEl.removeEventListener('loadedmetadata', syncNativeSubtitleTracks);
        videoEl.removeEventListener('loadedmetadata', syncNativeAudioTracks);
        videoEl.textTracks.removeEventListener('addtrack', syncNativeSubtitleTracks);
        videoEl.textTracks.removeEventListener('removetrack', syncNativeSubtitleTracks);
        videoEl.textTracks.removeEventListener('change', syncNativeSubtitleTracks);
        nativeAudioTrackList?.removeEventListener?.('addtrack', syncNativeAudioTracks);
        nativeAudioTrackList?.removeEventListener?.('removetrack', syncNativeAudioTracks);
        nativeAudioTrackList?.removeEventListener?.('change', refreshNativeAudioTrackState);
      }
    };
  }, [engineProfile.maxHeight, playbackPreferences]);

  useEffect(() => {
    if (!isPlaying || typeof navigator === 'undefined') return;

    type ScreenWakeLock = {
      release: () => Promise<void>;
      addEventListener: (type: 'release', listener: () => void) => void;
    };
    const wakeLockApi = (navigator as Navigator & {
      wakeLock?: { request: (type: 'screen') => Promise<ScreenWakeLock> };
    }).wakeLock;
    if (!wakeLockApi) return;

    let disposed = false;
    let sentinel: ScreenWakeLock | null = null;

    const requestScreenWakeLock = async () => {
      if (disposed || sentinel || document.visibilityState !== 'visible') return;
      try {
        const lock = await wakeLockApi.request('screen');
        if (disposed) {
          void lock.release().catch(() => undefined);
          return;
        }
        sentinel = lock;
        lock.addEventListener('release', () => {
          if (sentinel === lock) sentinel = null;
        });
      } catch {
        // Algunos WebViews o políticas del sistema pueden denegar el bloqueo.
        // Android TV mantiene su pantalla activa desde MainActivity.
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void requestScreenWakeLock();
      } else if (sentinel) {
        const current = sentinel;
        sentinel = null;
        void current.release().catch(() => undefined);
      }
    };

    void requestScreenWakeLock();
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      disposed = true;
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      if (sentinel) {
        const current = sentinel;
        sentinel = null;
        void current.release().catch(() => undefined);
      }
    };
  }, [isPlaying]);

  useEffect(() => {
    setServerIndex(0);
  }, [effectiveChannel?.id, effectiveChannel?.streamUrl]);

  useEffect(() => {
    setIsAudioAutomatic(playbackPreferencesRef.current.audioLanguage === 'Original');
  }, [effectiveChannel?.id, effectiveChannel?.streamUrl, serverIndex]);

  useEffect(() => {
    const handleFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handleFs);
    return () => document.removeEventListener('fullscreenchange', handleFs);
  }, []);

  useEffect(() => {
    const player = containerRef.current;
    if (!player) return;
    const activeDialog = getTopVisibleRemoteDialog(document);
    if (activeDialog?.contains(player)) {
      player.focus({ preventScroll: true });
    }
  }, []);

  useEffect(() => {
    if (!autoFullscreen || !containerRef.current) return;
    const el = containerRef.current;
    const timer = window.setTimeout(() => {
      if (!document.fullscreenElement && el.requestFullscreen) {
        el.requestFullscreen().catch(() => {
          // Ignore fullscreen restriction in embedded frames.
        });
      }
    }, 120);
    return () => window.clearTimeout(timer);
  }, [autoFullscreen, effectiveChannel?.id]);

  const safePlay = useCallback((videoEl: HTMLVideoElement) => {
    videoEl
      .play()
      .then(() => {
        setAutoplayMutedNotice(false);
      })
      .catch(() => {
        videoEl.muted = true;
        setIsMuted(true);
        setAutoplayMutedNotice(true);
        videoEl
          .play()
          .then(() => setAutoplayMutedNotice(false))
          .catch(() => setIsPlaying(false));
      });
  }, []);

  const activeStreamUrl = serverUrls[serverIndex] || effectiveChannel?.streamUrl || '';
  const canTryNextServer = serverIndex + 1 < serverUrls.length;

  useEffect(() => {
    const videoEl = videoRef.current;
    if (!effectiveChannel || !videoEl) return;

    clearStallTimer();
    let effectCancelled = false;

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
    setSubtitleTrackCount(0);
    setProgressPct(0);
    setDuration(0);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let retryCount = 0;
    const maxRetries = 2;
    const streamClass = classifyStreamUrl(activeStreamUrl, { requireHttps: true });
    if (streamClass.kind === 'unsupported') {
      setIsBuffering(false);
      setIsPlaying(false);
      setRetryStatus(null);
      setErrorMessage(
        streamClass.reason || 'Este formato de señal no es compatible con el reproductor.'
      );
      return;
    }

    const isHlsStream = streamClass.kind === 'hls';
    const hlsPlaybackEngine = isHlsStream
      ? resolveHlsPlaybackEngine({
        preferNativeHls: engineProfile.preferNativeHls,
        nativeHlsSupported: Boolean(videoEl.canPlayType('application/vnd.apple.mpegurl')),
        hlsJsSupported: Hls.isSupported(),
      })
      : 'unsupported';
    const shouldUseHlsJs = isHlsStream && hlsPlaybackEngine === 'hls-js';

    if (shouldUseHlsJs) {
      const hls = new Hls({
        enableWorker: engineProfile.enableWorker,
        lowLatencyMode: false,
        capLevelToPlayerSize: true,
        startFragPrefetch: true,
        startLevel: -1,
        maxBufferLength: engineProfile.maxBufferLength,
        maxMaxBufferLength: engineProfile.maxMaxBufferLength,
        backBufferLength: engineProfile.backBufferLength,
        maxBufferSize: engineProfile.maxBufferSize,
        abrEwmaDefaultEstimate: engineProfile.abrDefaultEstimate,
        abrBandWidthFactor: 0.85,
        abrBandWidthUpFactor: 0.65,
        liveSyncDurationCount: 3,
        liveMaxLatencyDurationCount: 6,
        maxLiveSyncPlaybackRate: 1.05,
        manifestLoadingTimeOut: engineProfile.manifestTimeoutMs,
        fragLoadingTimeOut: engineProfile.fragTimeoutMs,
        manifestLoadingMaxRetry: 2,
        fragLoadingMaxRetry: 3,
      });
      hlsRef.current = hls;

      const syncAudioTracks = () => {
        if (effectCancelled) return;
        const availableAudioTracks = hls.audioTracks.map((track, index) => {
          const language = (track.lang || '').toLowerCase();
          const label = track.name || (language ? language.toUpperCase() : `Pista ${index + 1}`);
          return { index, label, language };
        });
        setAudioTracks(availableAudioTracks);
        setCurrentAudioTrack(hls.audioTrack);
        const preference = playbackPreferencesRef.current;
        if (availableAudioTracks.length > 0) {
          const selectedTrack = resolvePreferredAudioTrackIndex(
            hls.audioTracks.map((track) => ({ language: track.lang, label: track.name, isDefault: track.default })),
            preference.audioLanguage,
          );
          if (selectedTrack >= 0) {
            // Always select a valid stream track when the requested language is unavailable.
            hls.audioTrack = selectedTrack;
            setCurrentAudioTrack(selectedTrack);
          }
        }
      };

      const onAudioSwitched = (_event: string, data: { id: number }) => {
        if (!effectCancelled) setCurrentAudioTrack(data.id);
      };

      const syncSubtitleTracks = () => {
        if (effectCancelled) return;
        const preference = playbackPreferencesRef.current;
        setSubtitleTrackCount(hls.subtitleTracks.length);
        const selectedIndex = resolvePreferredSubtitleTrackIndex(hls.subtitleTracks.map((track) => ({ language: track.lang, label: track.name, isDefault: track.default })), preference.subtitleLanguage);
        hls.subtitleTrack = preference.subtitlesEnabled ? selectedIndex : -1;
      };

      hls.on(Hls.Events.MANIFEST_PARSED, (_evt, data) => {
        if (effectCancelled) return;
        clearStallTimer();
        setIsBuffering(false);
        setRetryStatus(null);
        if (data.levels && data.levels.length > 0) {
          const eligibleLevels = data.levels
            .map((level, index) => ({ index, height: level.height || 0 }))
            .filter((level) => level.height === 0 || level.height <= engineProfile.maxHeight);
          const highestEligibleIndex = eligibleLevels.length > 0
            ? eligibleLevels[eligibleLevels.length - 1].index
            : 0;
          hls.autoLevelCapping = highestEligibleIndex;
          setLevels(eligibleLevels.map((level) => ({
            index: level.index,
            height: level.height,
            label: level.height ? `${level.height}p` : `Nivel ${level.index + 1}`,
          })));
          const preference = playbackPreferencesRef.current;
          const targetHeight = preference.playbackQuality === 'auto'
            ? 0
            : Math.min(Number.parseInt(preference.playbackQuality, 10), engineProfile.maxHeight);
          const matchingLevels = eligibleLevels
            .filter((level) => targetHeight > 0 && level.height > 0 && level.height <= targetHeight)
            .sort((a, b) => b.height - a.height);
          const selectedLevel = targetHeight === 0 ? -1 : matchingLevels[0]?.index ?? eligibleLevels[0]?.index ?? 0;
          hls.currentLevel = selectedLevel;
          setCurrentLevel(selectedLevel);
        }

        syncAudioTracks();
        syncSubtitleTracks();
        if (autoPlay) {
          safePlay(videoEl);
        } else {
          setIsPlaying(false);
        }
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, syncAudioTracks);
      hls.on(Hls.Events.AUDIO_TRACK_SWITCHED, onAudioSwitched);
      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, syncSubtitleTracks);

      hls.on(Hls.Events.ERROR, (_evt, data) => {
        if (effectCancelled || !data.fatal) return;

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

        if (canTryNextServer) {
          setRetryStatus(`Cambiando al servidor ${serverIndex + 2} de ${serverUrls.length}...`);
          setServerIndex((prev) => prev + 1);
          return;
        }

        clearStallTimer();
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

      hls.loadSource(activeStreamUrl);
      hls.attachMedia(videoEl);

      stallTimerRef.current = window.setTimeout(() => {
        if (effectCancelled || !hlsRef.current) return;
        if (videoEl.readyState < 2 && !videoEl.paused) {
          setRetryStatus('Señal lenta — optimizando búfer...');
          hlsRef.current.startLoad();
        }
      }, engineProfile.stallTimeoutMs);
    } else if (isHlsStream && hlsPlaybackEngine === 'native') {
      videoEl.src = activeStreamUrl;
      if (autoPlay) safePlay(videoEl);
      else setIsBuffering(false);
    } else if (isHlsStream) {
      setIsBuffering(false);
      setIsPlaying(false);
      setErrorMessage('Este dispositivo no ofrece soporte HLS compatible. Probá desde un navegador o dispositivo con reproducción HLS.');
    } else {
      videoEl.src = activeStreamUrl;
      if (autoPlay) safePlay(videoEl);
      else setIsBuffering(false);
    }

    return () => {
      effectCancelled = true;
      clearStallTimer();
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      videoEl.pause();
      videoEl.removeAttribute('src');
      videoEl.load();
    };
  }, [activeStreamUrl, autoPlay, canTryNextServer, clearStallTimer, effectiveChannel, engineProfile, isLive, reloadNonce, safePlay, serverIndex, serverUrls.length]);

  const scheduleWaitingRecovery = useCallback(() => {
    clearStallTimer();
    stallTimerRef.current = window.setTimeout(() => {
      const videoEl = videoRef.current;
      if (!videoEl || videoEl.paused) return;
      if (hlsRef.current) {
        setRetryStatus('Recuperando transmisión en búfer...');
        hlsRef.current.startLoad();
      } else if (canTryNextServer) {
        setRetryStatus(`Cambiando al servidor ${serverIndex + 2}...`);
        setServerIndex((prev) => prev + 1);
      }
    }, engineProfile.stallTimeoutMs);
  }, [canTryNextServer, clearStallTimer, engineProfile.stallTimeoutMs, serverIndex]);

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
      clearStallTimer();
      videoEl.pause();
      setIsPlaying(false);
    }
  }, [clearStallTimer, safePlay]);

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
      const key = resolveRemoteInputKey(e.key, e.code, e.keyCode);
      const activeEl = document.activeElement as HTMLElement | null;
      const tag = activeEl?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (activeEl?.closest('[data-sidebar]')) return;

      // Allow media keys when this player belongs to the top visible dialog.
      // Other dialogs still block background players and global media shortcuts.
      const activeDialog = getTopVisibleRemoteDialog(document);
      if (activeDialog && !isRemotePlayerInActiveDialog(activeEl, activeDialog)) return;
      if (!activeDialog && activeEl?.closest('[role="dialog"], [aria-modal="true"]')) return;

      if (key === 'ChannelUp' || key === 'PageUp' || key === 'MediaTrackPrevious') {
        e.preventDefault();
        onPrevRef.current?.();
      } else if (key === 'ChannelDown' || key === 'PageDown' || key === 'MediaTrackNext') {
        e.preventDefault();
        onNextRef.current?.();
      } else if (key === 'Escape' || key === 'Backspace' || key === 'Back' || key === 'BrowserBack' || key === 'GoBack') {
        e.preventDefault();
        if (document.fullscreenElement) {
          void document.exitFullscreen().catch(() => undefined);
        } else {
          onCloseRef.current?.();
        }
      } else if (key === 'MediaPlayPause' || key === 'PlayPause') {
        e.preventDefault();
        handleTogglePlay();
      } else if (key === 'MediaPlay') {
        e.preventDefault();
        if (videoRef.current) safePlay(videoRef.current);
      } else if (key === 'MediaPause' || key === 'MediaStop') {
        e.preventDefault();
        videoRef.current?.pause();
        setIsPlaying(false);
      } else if ((key === 'ArrowLeft' || key === 'ArrowRight') && activeEl?.closest('[data-player-container]')) {
        const player = activeEl.closest<HTMLElement>('[data-player-container]');
        if (player) {
          const nextControl = findNextRemoteFocusableButton(
            player,
            activeEl.closest<HTMLButtonElement>('button'),
            key,
          );
          if (nextControl) {
            e.preventDefault();
            nextControl.focus();
          }
        }
      } else if (key === 'ArrowUp' && activeEl?.closest('[data-player-container]')) {
        e.preventDefault();
        onPrevRef.current?.();
      } else if (key === 'ArrowDown' && activeEl?.closest('[data-player-container]')) {
        e.preventDefault();
        onNextRef.current?.();
      } else if (key === 'm' || key === 'M') {
        setIsMuted((m) => !m);
      } else if (key === 'f' || key === 'F') {
        handleFullscreen();
      } else if (key === 'k' || key === 'K') {
        handleTogglePlay();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleFullscreen, handleTogglePlay, safePlay]);

  const handleChangeQuality = (levelIndex: number) => {
    setCurrentLevel(levelIndex);
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIndex;
    }
    const selectedLevel = levels.find((level) => level.index === levelIndex);
    const nextPreferences: PlaybackPreferences = {
      ...playbackPreferencesRef.current,
      playbackQuality: levelIndex === -1
        ? 'auto'
        : playbackQualityFromHeight(selectedLevel?.height ?? 480),
    };
    playbackPreferencesRef.current = nextPreferences;
    setPlaybackPreferences(nextPreferences);
    void savePlaybackPreferencesLocal(nextPreferences).catch((error) => {
      console.warn('[MILTVPLUS] No se pudo guardar la preferencia de calidad:', error);
    });
  };

  const handleChangePlaybackSpeed = (speed: PlaybackPreferences['playbackSpeed']) => {
    const nextPreferences: PlaybackPreferences = {
      ...playbackPreferencesRef.current,
      playbackSpeed: speed,
    };
    playbackPreferencesRef.current = nextPreferences;
    setPlaybackPreferences(nextPreferences);
    if (videoRef.current) videoRef.current.playbackRate = speed;
    void savePlaybackPreferencesLocal(nextPreferences).catch((error) => {
      console.warn('[MILTVPLUS] No se pudo guardar la velocidad de reproducción:', error);
    });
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
      ? levels.find((l) => l.index === currentLevel)?.label || `${engineProfile.maxHeight}p`
      : levels.some((l) => l.label.includes('1080'))
        ? '1080p'
        : levels[levels.length - 1]?.label || 'Auto';

  const containerStyleClass =
    variant === 'crimson'
      ? 'miltv-player-crimson tv-focus relative overflow-hidden rounded-2xl border-[1.5px] border-rose-500/80 bg-[#0d040a] shadow-[0_0_28px_rgba(244,63,94,0.3)]'
      : 'miltv-panel tv-focus relative overflow-hidden rounded-2xl bg-[#020814]';

  const progressGradient =
    variant === 'crimson'
      ? 'from-rose-600 to-pink-500 shadow-[0_0_12px_rgba(244,63,94,0.85)]'
      : 'from-[#118c87] via-[#43d5c4] to-[#b6fff4] shadow-[0_0_14px_rgba(67,213,196,0.42)]';

  return (
    <div
      ref={containerRef}
      data-player-container
      data-player-variant={variant === 'crimson' ? 'crimson' : 'standard'}
      tabIndex={0}
      className={`${containerStyleClass} miltv-player-premium`}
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
          preload="metadata"
          onClick={handleTogglePlay}
          onLoadedMetadata={() => {
            const d = videoRef.current?.duration;
            if (d && Number.isFinite(d)) setDuration(d);
            setIsBuffering(false);
          }}
          onTimeUpdate={() => {
            const vid = videoRef.current;
            if (!vid) return;
            if (vid.duration && Number.isFinite(vid.duration) && vid.duration > 0) {
              setDuration(vid.duration);
              setProgressPct(Math.min(100, (vid.currentTime / vid.duration) * 100));
            } else {
              setProgressPct(0);
            }
          }}
          onPlaying={() => {
            clearStallTimer();
            setIsBuffering(false);
            setRetryStatus(null);
            setIsPlaying(true);
            if (effectiveChannel && shouldReportPlaybackStarted(effectiveChannel, lastPlaybackSessionKeyRef.current)) {
              lastPlaybackSessionKeyRef.current = getPlaybackSessionKey(effectiveChannel);
              onPlaybackStarted?.(effectiveChannel);
            }
          }}
          onWaiting={() => {
            setIsBuffering(true);
            scheduleWaitingRecovery();
          }}
          onStalled={() => {
            setIsBuffering(true);
            scheduleWaitingRecovery();
          }}
          onPause={() => {
            clearStallTimer();
            setIsPlaying(false);
          }}
          onError={() => {
            if (!shouldUseHlsJsEngine(activeStreamUrl, videoRef.current, engineProfile.preferNativeHls)) {
              if (canTryNextServer) {
                setServerIndex((prev) => prev + 1);
                return;
              }
              clearStallTimer();
              setIsBuffering(false);
              setErrorMessage(mapMediaErrorToMessage(videoRef.current?.error ?? null));
              if (onNextRef.current) setSkipCountdown(5);
            }
          }}
          className="h-full w-full cursor-pointer bg-black object-contain"
        />

        {/* Top-Left Live Indicator + Server / Audio Badges */}
        <div className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 sm:top-4 sm:left-4">
          {isLive ? (
            <span className="pointer-events-none inline-flex items-center gap-2 rounded-full border border-red-400/55 bg-gradient-to-r from-red-600/95 to-red-500/85 px-3 py-1 text-[11px] font-extrabold tracking-wide text-white shadow-[0_0_18px_rgba(239,68,68,0.55)] sm:px-3.5 sm:text-xs">
              <Radio className="h-3.5 w-3.5" />
              <span>EN VIVO</span>
            </span>
          ) : (
            <span className="pointer-events-none inline-flex items-center gap-2 rounded-full border border-[var(--border-neon)] bg-[#06183b]/85 px-3 py-1 text-[11px] font-bold tracking-wide text-white sm:px-3.5 sm:text-xs">
              <span>{effectiveChannel.group}</span>
            </span>
          )}

          {serverUrls.length > 1 && (
            <button
              type="button"
              onClick={handleSwitchServer}
              title="Cambiar de servidor HLS"
              className="tv-focus inline-flex items-center gap-1.5 rounded-full border border-white/25 bg-[#040B1A]/85 px-3 py-1 text-[11px] font-semibold text-slate-200 hover:border-[var(--accent-cyan)] hover:text-white"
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
              className="tv-focus inline-flex items-center gap-1.5 rounded-full border border-amber-400/70 bg-amber-500/25 px-3 py-1 text-[11px] font-bold text-amber-200 hover:bg-amber-500/40"
            >
              <VolumeX className="h-3.5 w-3.5" />
              <span>Activar audio</span>
            </button>
          )}
        </div>

        {/* Top-Right Quick Actions */}
        <div className="absolute top-3 right-3 z-20 flex items-center gap-1.5 sm:top-4 sm:right-4 sm:gap-2">
          {onPrev && (
            <button
              type="button"
              onClick={onPrev}
              aria-label="Canal anterior"
              title="Canal anterior (Flecha arriba / CH+)"
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/80 text-white hover:border-[var(--border-neon)]"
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
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/80 text-white hover:border-[var(--border-neon)]"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          )}
          {onToggleFavorite && (
            <button
              type="button"
              onClick={() => onToggleFavorite(effectiveChannel.id)}
              aria-label={isFavorite ? 'Quitar de favoritos' : 'Añadir a favoritos'}
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/80 text-white hover:border-[var(--border-neon)]"
            >
              <Star className={`h-4 w-4 ${isFavorite ? 'fill-amber-400 text-amber-400' : ''}`} />
            </button>
          )}
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar reproductor"
              className="tv-focus flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-[#040B1A]/80 text-white hover:border-[var(--border-neon)]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        {/* Buffering / Reconnecting Pill */}
        {(isBuffering || retryStatus) && !errorMessage && (
          <div className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center bg-black/45">
            <div className="miltv-panel rounded-xl px-4 py-2 text-xs font-semibold text-white">
              {retryStatus || 'Cargando señal...'}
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
              <p className="mt-1.5 text-xs font-semibold text-[var(--accent-cyan)] tabular-nums">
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
        <div className="absolute inset-x-0 bottom-0 z-20 bg-gradient-to-t from-[#020816]/95 via-[#030b1e]/85 to-transparent px-3 pt-10 pb-3 sm:px-6 sm:pb-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Pausar' : 'Reproducir'}
                className="tv-focus flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white hover:bg-[var(--accent)]"
              >
                {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 fill-white" />}
              </button>
              <h2 className="truncate font-display text-sm font-bold text-white sm:text-xl">
                {effectiveChannel.name}
                {isLive ? ' — En Directo' : ''}
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {levels.length > 0 ? (
                <select
                  aria-label="Calidad HLS"
                  value={currentLevel}
                  onChange={(e) => handleChangeQuality(Number(e.target.value))}
                  className="tv-focus rounded-md border border-white/25 bg-[#071430]/90 px-2 py-1 font-mono text-xs font-semibold text-white"
                >
                  <option value={-1}>Auto ({qualityLabel})</option>
                  {levels.map((lvl) => (
                    <option key={lvl.index} value={lvl.index}>
                      {lvl.label}
                    </option>
                  ))}
                </select>
              ) : (
                <span className="rounded-md border border-white/25 bg-[#071430]/90 px-2 py-1 font-mono text-xs font-semibold text-white">
                  {streamClassBadge(activeStreamUrl)}
                </span>
              )}

              <select
                aria-label="Velocidad de reproducción"
                value={String(playbackPreferences.playbackSpeed)}
                onChange={(event) => handleChangePlaybackSpeed(Number(event.target.value) as PlaybackPreferences['playbackSpeed'])}
                className="tv-focus rounded-md border border-white/25 bg-[#071430]/90 px-2 py-1 font-mono text-[11px] font-semibold text-white"
              >
                <option value="0.5">0,5×</option>
                <option value="0.75">0,75×</option>
                <option value="1">1×</option>
                <option value="1.25">1,25×</option>
                <option value="1.5">1,5×</option>
                <option value="2">2×</option>
              </select>

              {audioTracks.length > 0 && (
                <select
                  aria-label="Idioma de audio"
                  title="Cambiar pista o idioma de audio disponible en esta señal"
                  value={isAudioAutomatic ? -1 : currentAudioTrack}
                  onChange={(event) => {
                    const requestedIndex = Number(event.target.value);
                    setIsAudioAutomatic(requestedIndex === -1);
                    const hls = hlsRef.current;
                    const hlsTracks = hls?.audioTracks ?? [];
                    const nativeTracks = videoRef.current ? getNativeAudioTracks(videoRef.current) : [];
                    const candidates = hlsTracks.length > 0
                      ? hlsTracks.map((track) => ({ language: track.lang, label: track.name, isDefault: track.default }))
                      : nativeTracks.map((track) => ({
                          language: track.language,
                          label: track.label,
                          isDefault: track.kind === 'main',
                        }));
                    const selection = resolveAudioTrackSelection(
                      candidates,
                      requestedIndex,
                      playbackPreferencesRef.current.audioLanguage,
                    );
                    setCurrentAudioTrack(selection.index);
                    if (hls && hlsTracks.length > 0) {
                      hls.audioTrack = selection.index;
                    } else if (nativeTracks.length > 0) {
                      setNativeAudioTrackIndex(nativeTracks, selection.index);
                    }
                    const nextPreferences: PlaybackPreferences = {
                      ...playbackPreferencesRef.current,
                      audioLanguage: selection.preference,
                    };
                    playbackPreferencesRef.current = nextPreferences;
                    setPlaybackPreferences(nextPreferences);
                    void savePlaybackPreferencesLocal(nextPreferences).catch((error) => {
                      console.warn('[MILTVPLUS] No se pudo guardar la preferencia de audio:', error);
                    });
                  }}
                  className="tv-focus max-w-36 rounded-md border border-white/25 bg-[#071430]/90 px-2 py-1 font-mono text-[11px] font-semibold text-white"
                >
                  <option value={-1}>Audio automático</option>
                  {audioTracks.map((track) => (
                    <option key={track.index} value={track.index}>
                      {track.label}{track.language ? ` · ${track.language.toUpperCase()}` : ''}
                    </option>
                  ))}
                </select>
              )}
                <button
                type="button"
                aria-label={isSubtitlesEnabled ? 'Desactivar subtítulos' : 'Activar subtítulos'}
                disabled={subtitleTrackCount === 0}
                onClick={() => {
                  const enabled = !isSubtitlesEnabled;
                  setIsSubtitlesEnabled(enabled);
                  if (hlsRef.current) {
                    const selectedIndex = resolvePreferredSubtitleTrackIndex(hlsRef.current.subtitleTracks.map((track) => ({ language: track.lang, label: track.name, isDefault: track.default })), playbackPreferencesRef.current.subtitleLanguage);
                    hlsRef.current.subtitleTrack = enabled ? selectedIndex : -1;
                  }
                  const nextPreferences: PlaybackPreferences = {
                    ...playbackPreferencesRef.current,
                    subtitlesEnabled: enabled,
                  };
                  playbackPreferencesRef.current = nextPreferences;
                  setPlaybackPreferences(nextPreferences);
                  void savePlaybackPreferencesLocal(nextPreferences).catch((error) => {
                    console.warn('[MILTVPLUS] No se pudo guardar la preferencia de subtítulos:', error);
                  });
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

function shouldUseHlsJsEngine(
  streamUrl: string,
  videoEl: HTMLVideoElement | null,
  preferNativeHls: boolean,
): boolean {
  const kind = classifyStreamUrl(streamUrl, { requireHttps: true }).kind;
  if (kind !== 'hls') return false;
  return resolveHlsPlaybackEngine({
    preferNativeHls,
    nativeHlsSupported: Boolean(videoEl?.canPlayType('application/vnd.apple.mpegurl')),
    hlsJsSupported: Hls.isSupported(),
  }) === 'hls-js';
}

function streamClassBadge(streamUrl: string): string {
  const kind = classifyStreamUrl(streamUrl, { requireHttps: true }).kind;
  return kind === 'progressive' ? 'MP4' : 'HLS';
}
