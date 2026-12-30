import { useEffect, useState } from 'react'
import { CalendarClock, Clock, Tv2, X } from 'lucide-react'
import type { XMLTVProgram } from './lib/xmltvParser'

export type EPGGuideChannel = {
  id: string
  title: string
  logoUrl: string | null
  programs: XMLTVProgram[]
}

type Props = {
  channels: EPGGuideChannel[]
  onClose: () => void
}

function clockTime(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '--:--'
  return new Intl.DateTimeFormat('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date)
}

function dateTime(value: number): string {
  return new Intl.DateTimeFormat('es-AR', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(new Date(value))
}

function channelPrograms(programs: XMLTVProgram[]): XMLTVProgram[] {
  return [...programs].sort((a, b) => a.startsAt.localeCompare(b.startsAt))
}

export default function EPGGuide({ channels, onClose }: Props) {
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30_000)
    return () => window.clearInterval(timer)
  }, [])

  const rows = channels
    .map(channel => {
      const programs = channelPrograms(channel.programs)
      const current = programs.find(program =>
        new Date(program.startsAt).getTime() <= now &&
        new Date(program.endsAt).getTime() > now,
      ) ?? null
      const next = programs.find(program => new Date(program.startsAt).getTime() > now) ?? null
      const progress = current
        ? Math.min(100, Math.max(0, ((now - new Date(current.startsAt).getTime()) /
          (new Date(current.endsAt).getTime() - new Date(current.startsAt).getTime())) * 100))
        : 0
      return { channel, current, next, progress }
    })
    .filter(row => row.current || row.next)

  return (
    <section className="epg-guide" aria-label="Guía electrónica de programación">
      <header className="epg-guide-header">
        <div className="epg-guide-title">
          <span className="epg-guide-icon"><CalendarClock size={22} /></span>
          <div>
            <span className="eyebrow">PROGRAMACIÓN DE TV EN VIVO</span>
            <h2>Guía de programación</h2>
            <p><Clock size={13} /> {dateTime(now)} · hora local del dispositivo</p>
          </div>
        </div>
        <button type="button" className="playlist-close" onClick={onClose} aria-label="Cerrar guía"><X size={19} /></button>
      </header>

      {rows.length === 0 ? (
        <div className="epg-empty">
          <CalendarClock size={30} />
          <strong>No hay programación disponible</strong>
          <span>Importá una guía XMLTV y asociá sus canales mediante tvg-id o nombre.</span>
        </div>
      ) : (
        <div className="epg-channel-list">
          {rows.map(({ channel, current, next, progress }) => (
            <article className="epg-channel-row" key={channel.id}>
              <div className="epg-channel-identity">
                {channel.logoUrl
                  ? <img src={channel.logoUrl} alt="" loading="lazy" />
                  : <span className="epg-channel-fallback"><Tv2 size={19} /></span>}
                <strong>{channel.title}</strong>
              </div>
              <div className="epg-program-details">
                {current ? (
                  <>
                    <div className="epg-current-program">
                      <span className="epg-live-label"><i /> AHORA</span>
                      <span className="epg-program-time">{clockTime(current.startsAt)} – {clockTime(current.endsAt)}</span>
                    </div>
                    <strong className="epg-program-title">{current.title}</strong>
                    {current.description && <p>{current.description}</p>}
                    <div className="epg-progress-track"><span style={{ width: progress + '%' }} /></div>
                  </>
                ) : (
                  <div className="epg-upcoming-label">Sin programa en este momento</div>
                )}
                {next && (
                  <div className="epg-next-program">
                    <span>A CONTINUACIÓN</span>
                    <strong>{next.title}</strong>
                    <small>{clockTime(next.startsAt)} – {clockTime(next.endsAt)}</small>
                  </div>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
      <p className="epg-guide-footer">MILTVPLUS · Datos de programación proporcionados por tu fuente XMLTV</p>
    </section>
  )
}
