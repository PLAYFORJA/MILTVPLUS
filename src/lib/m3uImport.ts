import { parseM3U } from './m3uParser'
import type { M3UChannel } from './m3uParser'
import {
  createLocalPlaylistId,
  getLocalPlaylist,
  saveLocalPlaylist,
  type LocalPlaylist,
} from './playlistStore'

const MAX_PLAYLIST_BYTES = 10 * 1024 * 1024
const FETCH_TIMEOUT_MS = 25_000

async function readLimitedResponse(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length') ?? '0')
  if (declaredLength > MAX_PLAYLIST_BYTES) throw new Error('La lista supera el límite de 10 MB.')
  if (!response.body) {
    const text = await response.text()
    if (new TextEncoder().encode(text).byteLength > MAX_PLAYLIST_BYTES) throw new Error('La lista supera el límite de 10 MB.')
    return text
  }

  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let bytes = 0
  let content = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      bytes += value.byteLength
      if (bytes > MAX_PLAYLIST_BYTES) {
        await reader.cancel()
        throw new Error('La lista supera el límite de 10 MB.')
      }
      content += decoder.decode(value, { stream: true })
    }
    content += decoder.decode()
  } finally {
    reader.releaseLock()
  }
  return content
}

function validatePlaylistUrl(value: string): URL {
  let parsed: URL
  try {
    parsed = new URL(value.trim())
  } catch {
    throw new Error('Ingresá una dirección URL M3U válida.')
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error('La lista debe utilizar una dirección HTTP o HTTPS.')
  }
  if (parsed.username || parsed.password) {
    throw new Error('No incluyas usuario o contraseña en la autoridad de la URL. Usá el formato de enlace M3U del proveedor.')
  }
  if (parsed.hash) throw new Error('La dirección de la lista no debe contener fragmentos (#).')
  return parsed
}

async function fetchPlaylistText(sourceUrl: string): Promise<{ content: string; finalUrl: string }> {
  const url = validatePlaylistUrl(sourceUrl)
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
      headers: { Accept: 'application/vnd.apple.mpegurl, audio/x-mpegurl, application/x-mpegURL, text/plain, */*' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`El proveedor respondió HTTP ${response.status}.`)
    const finalUrl = response.url || url.toString()
    if (!['http:', 'https:'].includes(new URL(finalUrl).protocol)) {
      throw new Error('El proveedor redirigió a una dirección no permitida.')
    }
    return { content: await readLimitedResponse(response), finalUrl }
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw new Error('La descarga superó el tiempo máximo de 25 segundos.')
    }
    if (cause instanceof TypeError) {
      throw new Error('No se pudo descargar la lista. El proveedor puede bloquear solicitudes CORS; probá pegar el contenido M3U.')
    }
    throw cause instanceof Error ? cause : new Error('No se pudo descargar la lista.')
  } finally {
    window.clearTimeout(timeout)
  }
}

function channelIds(playlistId: string, channels: M3UChannel[], previous: LocalPlaylist | null): M3UChannel[] {
  const favorites = new Set(previous?.channels.filter(channel => channel.favorite).map(channel => channel.id) ?? [])
  return channels.map(channel => {
    const id = `${playlistId}:${channel.id}`
    return { ...channel, id, favorite: favorites.has(id) }
  })
}

export async function importM3UPlaylist(input: {
  name: string
  sourceUrl: string
  pastedContent: string
  existingId?: string
}): Promise<LocalPlaylist> {
  const sourceUrl = input.sourceUrl.trim()
  const pastedContent = input.pastedContent.trim()
  if (!sourceUrl && !pastedContent) {
    throw new Error('Ingresá una URL M3U o pegá el contenido de la lista.')
  }

  let content = pastedContent
  let finalUrl: string | null = null
  let baseUrl: string | undefined
  if (sourceUrl) baseUrl = validatePlaylistUrl(sourceUrl).toString()
  if (!content && sourceUrl) {
    const fetched = await fetchPlaylistText(sourceUrl)
    content = fetched.content
    finalUrl = fetched.finalUrl
    baseUrl = fetched.finalUrl
  }

  const parsed = parseM3U(content, baseUrl)
  const id = input.existingId ?? createLocalPlaylistId()
  const previous = input.existingId ? await getLocalPlaylist(input.existingId) : null
  const fallbackName = finalUrl || baseUrl
    ? new URL(finalUrl ?? baseUrl!).hostname
    : `Lista ${new Date().toLocaleDateString('es-AR')}`
  const name = input.name.trim().slice(0, 80) || previous?.name || fallbackName
  const now = new Date().toISOString()
  const playlist: LocalPlaylist = {
    id,
    name,
    sourceUrl: finalUrl,
    importedAt: previous?.importedAt ?? now,
    refreshedAt: now,
    channels: channelIds(id, parsed.channels, previous),
    epgSourceUrl: previous?.epgSourceUrl ?? null,
    epgImportedAt: previous?.epgImportedAt ?? null,
    epgProgramCount: previous?.epgProgramCount ?? 0,
  }
  await saveLocalPlaylist(playlist)
  return playlist
}

export async function refreshM3UPlaylist(id: string): Promise<LocalPlaylist> {
  const existing = await getLocalPlaylist(id)
  if (!existing) throw new Error('La lista ya no existe en este dispositivo.')
  if (!existing.sourceUrl) throw new Error('Esta lista se importó pegando el contenido y no tiene una URL para actualizar.')
  return importM3UPlaylist({
    name: existing.name,
    sourceUrl: existing.sourceUrl,
    pastedContent: '',
    existingId: id,
  })
}
