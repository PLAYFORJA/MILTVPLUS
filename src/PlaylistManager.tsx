import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CalendarClock, CheckCircle2, Link2, LoaderCircle, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { deleteLocalPlaylist, getLocalPlaylists, type LocalPlaylist } from './lib/playlistStore'
import { importM3UPlaylist, refreshM3UPlaylist } from './lib/m3uImport'
import { refreshDefaultPublicPlaylist } from './lib/defaultPublicPlaylist'
import { importXMLTVForPlaylist, refreshXMLTVForPlaylist } from './lib/xmltvImport'

type Props = {
  onClose: () => void
  onUpdated: () => void
}

function sourceLabel(sourceUrl: string | null, catalogType?: 'public' | 'personal'): string {
  if (catalogType === 'public') return 'Catálogo abierto integrado · Argentina'
  if (!sourceUrl) return 'Contenido importado manualmente'
  try { return new URL(sourceUrl).host } catch { return 'URL guardada en este dispositivo' }
}

function dateLabel(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return 'Fecha no disponible'
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export default function PlaylistManager({ onClose, onUpdated }: Props) {
  const [playlists, setPlaylists] = useState<LocalPlaylist[]>([])
  const [name, setName] = useState('')
  const [sourceUrl, setSourceUrl] = useState('')
  const [pastedContent, setPastedContent] = useState('')
  const [busy, setBusy] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [messageKind, setMessageKind] = useState<'success' | 'error'>('success')
  const [epgOpenId, setEpgOpenId] = useState<string | null>(null)
  const [epgUrl, setEpgUrl] = useState('')
  const [epgContent, setEpgContent] = useState('')
  const [epgBusyId, setEpgBusyId] = useState<string | null>(null)

  async function reload() {
    setPlaylists(await getLocalPlaylists())
  }

  useEffect(() => {
    void reload().catch(cause => {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo leer el almacenamiento local.')
      setMessageKind('error')
    })
  }, [])

  async function addPlaylist(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      const playlist = await importM3UPlaylist({ name, sourceUrl, pastedContent })
      setName('')
      setSourceUrl('')
      setPastedContent('')
      await reload()
      onUpdated()
      setMessage(`Lista “${playlist.name}” importada: ${playlist.channels.length} canales compatibles.`)
      setMessageKind('success')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo importar la lista.')
      setMessageKind('error')
    } finally {
      setBusy(false)
    }
  }

  async function updatePlaylist(id: string) {
    if (busyId) return
    setBusyId(id)
    setMessage('')
    try {
      const current = playlists.find(item => item.id === id)
      const playlist = current?.catalogType === 'public'
        ? await refreshDefaultPublicPlaylist()
        : await refreshM3UPlaylist(id)
      await reload()
      onUpdated()
      setMessage(`“${playlist.name}” actualizada: ${playlist.channels.length} señales.`)
      setMessageKind('success')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo actualizar la lista.')
      setMessageKind('error')
    } finally {
      setBusyId(null)
    }
  }

  function toggleEpgEditor(playlist: LocalPlaylist) {
    const opening = epgOpenId !== playlist.id
    setEpgOpenId(opening ? playlist.id : null)
    setEpgUrl(opening ? playlist.epgSourceUrl ?? '' : '')
    setEpgContent('')
    setMessage('')
  }

  async function saveEpg(event: FormEvent<HTMLFormElement>, playlistId: string) {
    event.preventDefault()
    if (epgBusyId) return
    setEpgBusyId(playlistId)
    setMessage('')
    try {
      const result = await importXMLTVForPlaylist({ playlistId, sourceUrl: epgUrl, pastedContent: epgContent })
      await reload()
      onUpdated()
      setMessage('Guía importada: ' + result.programCount.toLocaleString('es-AR') + ' programas asociados a ' + result.matchedChannels + ' canales. Sin asociación: ' + result.unmatchedPrograms.toLocaleString('es-AR') + '; inválidos: ' + result.invalidPrograms.toLocaleString('es-AR') + '.')
      setMessageKind('success')
      setEpgOpenId(null)
      setEpgContent('')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo importar la guía XMLTV.')
      setMessageKind('error')
    } finally {
      setEpgBusyId(null)
    }
  }

  async function updateEpg(playlistId: string) {
    if (epgBusyId) return
    setEpgBusyId(playlistId)
    setMessage('')
    try {
      const result = await refreshXMLTVForPlaylist(playlistId)
      await reload()
      onUpdated()
      setMessage('Guía actualizada: ' + result.programCount.toLocaleString('es-AR') + ' programas asociados a ' + result.matchedChannels + ' canales.')
      setMessageKind('success')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo actualizar la guía XMLTV.')
      setMessageKind('error')
    } finally {
      setEpgBusyId(null)
    }
  }

  async function removePlaylist(id: string) {
    if (pendingDeleteId !== id) {
      setPendingDeleteId(id)
      return
    }
    setBusyId(id)
    try {
      await deleteLocalPlaylist(id)
      await reload()
      onUpdated()
      setMessage('La lista y sus canales se eliminaron de este dispositivo.')
      setMessageKind('success')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo eliminar la lista.')
      setMessageKind('error')
    } finally {
      setBusyId(null)
      setPendingDeleteId(null)
    }
  }

  return (
    <section className="playlist-manager" aria-label="Administrar listas M3U">
      <div className="playlist-manager-heading">
        <div>
          <span className="eyebrow">BIBLIOTECA PERSONAL</span>
          <h2>Listas de reproducción</h2>
          <p>Agregá varias fuentes M3U y administralas desde este dispositivo.</p>
        </div>
        <button type="button" className="playlist-close" onClick={onClose} aria-label="Cerrar administrador"><X size={19} /></button>
      </div>

      <form className="playlist-import-form" onSubmit={addPlaylist}>
        <div className="playlist-form-title"><Plus size={17} /> Agregar una lista</div>
        <label>
          Nombre (opcional)
          <input value={name} onChange={event => setName(event.target.value)} maxLength={80} placeholder="Ej.: Mi lista de canales" />
        </label>
        <label>
          URL de la lista M3U
          <input value={sourceUrl} onChange={event => setSourceUrl(event.target.value)} inputMode="url" autoComplete="off" placeholder="https://proveedor.com/lista.m3u" />
        </label>
        <div className="playlist-or">O pegá el contenido M3U</div>
        <label>
          Contenido de la lista
          <textarea value={pastedContent} onChange={event => setPastedContent(event.target.value)} rows={4} placeholder={'#EXTM3U\n#EXTINF:-1 tvg-name="Canal",Canal\nhttps://servidor/canal.m3u8'} />
        </label>
        <div className="playlist-form-footer">
          <p>Se importan únicamente TV en vivo, radios y música. Se excluyen películas y series.</p>
          <button className="playlist-submit" type="submit" disabled={busy || (!sourceUrl.trim() && !pastedContent.trim())}>
            {busy ? <><LoaderCircle className="spin" size={16} /> Importando…</> : <><Plus size={16} /> Importar lista</>}
          </button>
        </div>
      </form>

      <div className="playlist-library-heading"><h3>Tus listas</h3><span>{playlists.length} guardadas</span></div>
      {playlists.length === 0 ? (
        <div className="playlist-empty">Todavía no agregaste listas M3U.</div>
      ) : (
        <div className="playlist-list">
          {playlists.map(playlist => (
            <article className="playlist-row" key={playlist.id}>
              <div className="playlist-row-main">
                <strong>{playlist.name}</strong>
                <span><Link2 size={13} /> {sourceLabel(playlist.sourceUrl, playlist.catalogType)}</span>
                <small>{playlist.channels.length.toLocaleString('es-AR')} señales · Actualizada {dateLabel(playlist.refreshedAt)}</small>
                {playlist.epgImportedAt && <small className="playlist-epg-status">EPG: {playlist.epgProgramCount ?? 0} programas · {dateLabel(playlist.epgImportedAt)}</small>}
              </div>
              <div className="playlist-row-actions">
                {(playlist.sourceUrl || playlist.catalogType === 'public') && (
                  <button type="button" onClick={() => void updatePlaylist(playlist.id)} disabled={busyId !== null || epgBusyId !== null} aria-label={'Actualizar ' + playlist.name}>
                    {busyId === playlist.id ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />} Actualizar
                  </button>
                )}
                {playlist.channels.some(channel => channel.section === 'live_tv') && (
                  <button type="button" className="epg-config-button" onClick={() => toggleEpgEditor(playlist)} disabled={epgBusyId !== null}>
                    <CalendarClock size={15} /> {epgOpenId === playlist.id ? 'Cerrar EPG' : 'Configurar EPG'}
                  </button>
                )}
                {playlist.epgSourceUrl && (
                  <button type="button" onClick={() => void updateEpg(playlist.id)} disabled={epgBusyId !== null || busyId !== null}>
                    {epgBusyId === playlist.id ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={15} />} Actualizar EPG
                  </button>
                )}
                <button type="button" className={pendingDeleteId === playlist.id ? 'danger confirm' : 'danger'} onClick={() => void removePlaylist(playlist.id)} disabled={busyId !== null || epgBusyId !== null}>
                  {pendingDeleteId === playlist.id ? <CheckCircle2 size={16} /> : <Trash2 size={16} />}
                  {pendingDeleteId === playlist.id ? 'Confirmar' : 'Eliminar'}
                </button>
                {pendingDeleteId === playlist.id && <button type="button" onClick={() => setPendingDeleteId(null)} disabled={busyId !== null}>Cancelar</button>}
              </div>
              {epgOpenId === playlist.id && (
                <form className="epg-import-form" onSubmit={event => void saveEpg(event, playlist.id)}>
                  <div className="epg-import-heading">
                    <CalendarClock size={17} />
                    <div><strong>Guía XMLTV de {playlist.name}</strong><small>Se vincula con tvg-id; si falta, intenta por nombre de canal.</small></div>
                  </div>
                  <label>
                    URL de la guía (opcional)
                    <input value={epgUrl} onChange={event => setEpgUrl(event.target.value)} inputMode="url" autoComplete="off" placeholder="https://proveedor.com/epg.xml" />
                  </label>
                  <div className="playlist-or">O pegá el contenido XMLTV</div>
                  <label>
                    Archivo XMLTV en texto
                    <textarea value={epgContent} onChange={event => setEpgContent(event.target.value)} rows={4} placeholder={'<?xml version="1.0"?>\n<tv>…</tv>'} />
                  </label>
                  <div className="epg-import-footer">
                    <span>Máximo 25 MB · se guardan hasta 50.000 programas en este dispositivo.</span>
                    <button className="playlist-submit" type="submit" disabled={epgBusyId !== null || (!epgUrl.trim() && !epgContent.trim())}>
                      {epgBusyId === playlist.id ? <><LoaderCircle className="spin" size={16} /> Importando guía…</> : <><CalendarClock size={16} /> Importar guía</>}
                    </button>
                  </div>
                </form>
              )}
            </article>
          ))}
        </div>
      )}

      {message && (
        <div className={'playlist-message ' + messageKind} role="status">
          {messageKind === 'success' ? <CheckCircle2 size={17} /> : <AlertCircle size={17} />}
          <span>{message}</span>
        </div>
      )}
      <p className="playlist-privacy-note">Privacidad: las fuentes personales y sus credenciales se guardan localmente en este dispositivo. El catálogo abierto integrado no requiere usuario ni contraseña. La reproducción ocurre dentro de MILTVPLUS; no se abren páginas externas. Si un proveedor bloquea la descarga de una lista personal (CORS), pegá su contenido M3U.</p>
    </section>
  )
}
