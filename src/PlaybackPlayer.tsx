import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, AudioLines, CircleAlert } from 'lucide-react'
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
}

export default function PlaybackPlayer({ playback, onClose, autoPlay = true }: Props) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const audioRef = useRef<HTMLAudioElement>(null)
  const closeRef = useRef<HTMLButtonElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [hint, setHint] = useState('Conectando con la señal…')
  const isAudio = playback.category !== 'live_tv'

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

    media.addEventListener('error', handleMediaError)
    setError(null)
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
        dash.initialize(video, playback.streamUrl, true)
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
      media.pause()
      destroyEngine()
      media.removeAttribute('src')
      media.load()
    }
  }, [playback.streamUrl, playback.streamType, playback.category, isAudio, autoPlay])

  return (
    <section className="player-overlay" role="dialog" aria-modal="true" aria-label={'Reproductor: ' + playback.title}>
      <div className="player-shell">
        <header className="player-header">
          <button ref={closeRef} type="button" className="player-back" onClick={onClose}>
            <ArrowLeft size={20} /> Volver al catálogo
          </button>
          <div className="player-heading">
            <span className="player-kicker">{playback.category === 'live_tv' ? 'TV EN VIVO' : playback.category === 'radio' ? 'RADIO EN VIVO' : 'MÚSICA'}</span>
            <h2>{playback.title}</h2>
          </div>
        </header>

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
            <audio ref={audioRef} className="player-audio" controls autoPlay={autoPlay} preload="metadata" />
          </div>
        ) : (
          <div className="player-video-panel">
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
        <p className="player-footer">MILTVPLUS · Señal publicada y verificada</p>
      </div>
    </section>
  )
}
