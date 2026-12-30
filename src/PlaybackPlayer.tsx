import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, AudioLines, CircleAlert, Maximize2, Pause, Play, Volume2, VolumeX, X } from 'lucide-react'
import Hls from 'hls.js'
import { MediaPlayer } from 'dashjs'

export type PlaybackPayload = {
  itemId: string
  title: string
  category: 'live_tv' | 'radio' | 'music'
  description: string | null
  artworkUrl: string | null
  streamType: 'hls' | 'dash' | 'mp3' | 'aac' | 'direct'
  streamUrl: string
}

type Props = {
  playback: PlaybackPayload
  onClose: () => void
  autoPlay?: boolean
  inline?: boolean
}

function formatPlaybackTime(value: number): string {
  if (!Number.isFinite(value) || value < 0) return '00:00'
  const seconds = Math.floor(value)
  return Math.floor(seconds / 60).toString().padStart(2, '0') + ':' + (seconds % 60).toString().padStart(2, '0')
}

export default function PlaybackPlayer({ playback, onClose, autoPlay = true, inline = false }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const mediaPanelRef = useRef<HTMLDivElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState('Conectando con la señal…')
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.82)
  // HLS/DASH may carry video even when tagged as Music or Radio.
  // Use the audio element only for explicitly audio-coded streams.
  const isAudio = playback.streamType === 'mp3' || playback.streamType === 'aac' ||
    (playback.category !== 'live_tv' && playback.streamType === 'direct')

  useEffect(() => {
    closeRef.current?.focus()
  }, [])

  useEffect(() => {
    const media: HTMLMediaElement | null = isAudio ? audioRef.current : videoRef.current
    const video = videoRef.current
    if (!media) return

    let disposed = false
    let destroyEngine: () => void = () => {}

    const showAutoplayHint = () => {
      if (!autoPlay) {
        if (!disposed) setHint('Señal preparada. Presioná Reproducir para comenzar.')
        return
      }
      void media.play()
        .then(() => {
          if (!disposed) setHint('Reproduciendo')
        })
        .catch(() => {
          if (!disposed) setHint('Presioná Reproducir en los controles para comenzar.')
        })
    }

    const handleMediaError = () => {
      if (!disposed && media.error) {
        setError('El dispositivo no pudo reproducir esta señal. Revisá el formato y la disponibilidad del proveedor.')
      }
    }

    const updatePlaying = () => setIsPlaying(!media.paused)
    const updateTime = () => setCurrentTime(media.currentTime || 0)
    const updateDuration = () => setDuration(Number.isFinite(media.duration) ? media.duration : 0)

    media.addEventListener('error', handleMediaError)
    media.addEventListener('play', updatePlaying)
    media.addEventListener('pause', updatePlaying)
    media.addEventListener('ended', updatePlaying)
    media.addEventListener('timeupdate', updateTime)
    media.addEventListener('loadedmetadata', updateDuration)
    media.addEventListener('durationchange', updateDuration)
    if (isAudio) media.volume = volume
    setError(null)
    setIsPlaying(false)
    setCurrentTime(0)
    setDuration(0)
    setHint('Preparando la señal…')

    if (playback.streamType === 'hls') {
      if (Hls.isSupported()) {
        const hls = new Hls({ enableWorker: true, lowLatencyMode: true })
        hls.on(Hls.Events.MANIFEST_PARSED, showAutoplayHint)
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (data.fatal && !disposed) {
            setError('La señal HLS falló. Comprobá la señal y que el proveedor permita solicitudes CORS para sus listas y segmentos.')
          }
        })
        hls.loadSource(playback.streamUrl)
        hls.attachMedia(media)
        destroyEngine = () => { hls.destroy() }
      } else {
        const nativeHls = media.canPlayType('application/vnd.apple.mpegurl') ||
          media.canPlayType('application/x-mpegURL')
        if (nativeHls) {
          media.src = playback.streamUrl
          media.load()
          media.addEventListener('canplay', showAutoplayHint, { once: true })
        } else {
          setError('Este dispositivo no ofrece compatibilidad con HLS en su reproductor web.')
        }
      }
    } else if (playback.streamType === 'dash') {
      if (!video) {
        setError('La reproducción DASH requiere un reproductor de video.')
      } else {
        const dash = MediaPlayer().create()
        dash.on(MediaPlayer.events.ERROR, () => {
          if (!disposed) setError('La señal DASH no pudo iniciarse. Revisá el manifiesto y los segmentos del proveedor.')
        })
        dash.initialize(video, playback.streamUrl, autoPlay)
        destroyEngine = () => { dash.reset() }
      }
    } else {
      media.src = playback.streamUrl
      media.load()
      media.addEventListener('canplay', showAutoplayHint, { once: true })
    }

    return () => {
      disposed = true
      media.removeEventListener('error', handleMediaError)
      media.removeEventListener('play', updatePlaying)
      media.removeEventListener('pause', updatePlaying)
      media.removeEventListener('ended', updatePlaying)
      media.removeEventListener('timeupdate', updateTime)
      media.removeEventListener('loadedmetadata', updateDuration)
      media.removeEventListener('durationchange', updateDuration)
      media.pause()
      destroyEngine()
      media.removeAttribute('src')
      media.load()
    }
  }, [playback.streamUrl, playback.streamType, playback.category, isAudio, autoPlay])

  useEffect(() => {
    if (audioRef.current) audioRef.current.volume = volume
  }, [volume])

  async function toggleAudioPlayback() {
    const audio = audioRef.current
    if (!audio) return
    if (audio.paused) {
      try {
        await audio.play()
        setHint('Reproduciendo')
      } catch {
        setHint('No se pudo iniciar. Volvé a presionar Reproducir.')
      }
    } else {
      audio.pause()
      setHint('En pausa')
    }
  }

  const canSeekAudio = isAudio && Number.isFinite(duration) && duration > 0

  async function enterFullscreen() {
    const target = mediaPanelRef.current
    if (!target) return
    try {
      if (target.requestFullscreen) await target.requestFullscreen()
      else {
        const video = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
        video?.webkitEnterFullscreen?.()
      }
    } catch {
      setHint('El dispositivo no permitió activar la pantalla completa.')
    }
  }

  return (
    <section className={inline ? 'player-overlay vip-inline-player' : 'player-overlay'} role={inline ? 'region' : 'dialog'} aria-modal={inline ? undefined : true} aria-label={'Reproductor: ' + playback.title}>
      <div className="player-shell">
        {inline ? (
          <header className="player-header xuper-inline-player-header">
            <div className="xuper-inline-player-title"><i/>{playback.category === 'live_tv' ? 'EN DIRECTO' : playback.category === 'radio' ? 'RADIO' : 'MÚSICA'} · {playback.title}</div>
            <div className="xuper-inline-player-actions">
              {!isAudio&&<button type="button" onClick={()=>void enterFullscreen()} aria-label="Pantalla completa"><Maximize2 size={18}/></button>}
              <button ref={closeRef} type="button" onClick={onClose} aria-label="Detener reproducción"><X size={18}/></button>
            </div>
          </header>
        ) : (
          <header className="player-header">
            <button ref={closeRef} type="button" className="player-back" onClick={onClose}>
              <ArrowLeft size={20} /> Volver al catálogo
            </button>
            <div className="player-heading">
              <span className="player-kicker">{playback.category === 'live_tv' ? 'TV EN VIVO' : playback.category === 'radio' ? 'RADIO EN VIVO' : 'MÚSICA'}</span>
              <h2>{playback.title}</h2>
            </div>
          </header>
        )}

        {isAudio ? (
          <div className="player-audio-panel">
            {playback.artworkUrl
              ? <img className="player-artwork" src={playback.artworkUrl} alt="" />
              : <div className="player-audio-mark"><AudioLines size={54} /></div>}
            <div className="player-audio-copy">
              <span className="player-live-indicator"><i /> {playback.category === 'radio' ? 'EMISORA EN DIRECTO' : 'REPRODUCCIÓN MUSICAL'}</span>
              <h3>{playback.title}</h3>
              {playback.description && <p>{playback.description}</p>}
            </div>
            <audio ref={audioRef} className="vip-audio-element" autoPlay={autoPlay} preload="metadata" aria-label={'Audio de ' + playback.title} />
            <div className={'vip-audio-visualizer ' + (isPlaying ? 'is-playing' : '')} aria-label={isPlaying ? 'Visualizador activo mientras reproduce' : 'Visualizador en reposo'}>
              {Array.from({ length: 30 }, (_, index) => (
                <span key={index} style={{ height: (16 + ((index * 17) % 62)) + '%' }} />
              ))}
            </div>
            <div className="vip-audio-controls">
              <div className="vip-audio-time">
                <span>{canSeekAudio ? formatPlaybackTime(currentTime) : 'EN DIRECTO'}</span>
                <span>{canSeekAudio ? formatPlaybackTime(duration) : playback.category === 'radio' ? 'RADIO' : 'AUDIO'}</span>
              </div>
              {canSeekAudio && (
                <input
                  className="vip-audio-seek"
                  type="range"
                  min="0"
                  max={duration}
                  step="1"
                  value={Math.min(currentTime, duration)}
                  onChange={event => {
                    const nextTime = Number(event.target.value)
                    if (audioRef.current) audioRef.current.currentTime = nextTime
                    setCurrentTime(nextTime)
                  }}
                  aria-label="Posición de reproducción"
                />
              )}
              <div className="vip-audio-buttons">
                <button type="button" className="vip-audio-toggle" onClick={() => void toggleAudioPlayback()} aria-label={isPlaying ? 'Pausar' : 'Reproducir'}>
                  {isPlaying ? <Pause size={25} fill="currentColor" /> : <Play size={25} fill="currentColor" />}
                </button>
                <label className="vip-volume-control">
                  {volume === 0 ? <VolumeX size={18} /> : <Volume2 size={18} />}
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={event => setVolume(Number(event.target.value))}
                    aria-label="Volumen"
                  />
                </label>
              </div>
            </div>
          </div>
        ) : (
          <div ref={mediaPanelRef} className="player-video-panel">
            <video ref={videoRef} className="player-video" controls autoPlay={autoPlay} playsInline preload="metadata" />
            {playback.description && <p className="player-description">{playback.description}</p>}
          </div>
        )}

        {error ? (
          <div className="player-status player-status-error" role="alert">
            <CircleAlert size={18} /> {error}
          </div>
        ) : (
          <div className="player-status">{hint}</div>
        )}
        <p className="player-footer">MILTVPLUS · {playback.category === 'live_tv' ? 'TELEVISIÓN EN VIVO' : playback.category === 'radio' ? 'RADIO' : 'MÚSICA'}</p>
      </div>
    </section>
  )
}
