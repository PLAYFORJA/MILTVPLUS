import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Link2, LoaderCircle, Plus, RefreshCw, Trash2, X } from 'lucide-react'
import { deleteLocalPlaylist, getLocalPlaylists, type LocalPlaylist } from './lib/playlistStore'
import { importM3UPlaylist, refreshM3UPlaylist } from './lib/m3uImport'

type Props = {
  onClose: () => void
  onUpdated: () => void
}

function sourceLabel(sourceUrl: string | null): string {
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
      const playlist = await refreshM3UPlaylist(id)
      await reload()
      onUpdated()
      setMessage(`“${playlist.name}” actualizada: ${playlist.channels.length} canales.`)
      setMessageKind('success')
    } catch (cause) {
      setMessage(cause instanceof Error ? cause.message : 'No se pudo actualizar la lista.')
      setMessageKind('error')
    } finally {
      setBusyId(null)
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
                <span><Link2 size={13} /> {sourceLabel(playlist.sourceUrl)}</span>
                <small>{playlist.channels.length} canales · Actualizada {dateLabel(playlist.refreshedAt)}</small>
              </div>
              <div className="playlist-row-actions">
                {playlist.sourceUrl && (
                  <button type="button" onClick={() => void updatePlaylist(playlist.id)} disabled={busyId !== null} aria-label={'Actualizar ' + playlist.name}>
                    {busyId === playlist.id ? <LoaderCircle className="spin" size={16} /> : <RefreshCw size={16} />} Actualizar
                  </button>
                )}
                <button type="button" className={pendingDeleteId === playlist.id ? 'danger confirm' : 'danger'} onClick={() => void removePlaylist(playlist.id)} disabled={busyId !== null}>
                  {pendingDeleteId === playlist.id ? <CheckCircle2 size={16} /> : <Trash2 size={16} />}
                  {pendingDeleteId === playlist.id ? 'Confirmar' : 'Eliminar'}
                </button>
                {pendingDeleteId === playlist.id && <button type="button" onClick={() => setPendingDeleteId(null)} disabled={busyId !== null}>Cancelar</button>}
              </div>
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
      <p className="playlist-privacy-note">Privacidad: las URLs, credenciales y canales importados se guardan localmente en este dispositivo. No se envían a Supabase ni se sincronizan todavía. Algunos proveedores bloquean la descarga desde la app (CORS); en ese caso, pegá el contenido M3U.</p>
    </section>
  )
}
