import { parseXMLTV } from './xmltvParser'
import {
  getLocalPlaylist,
  saveLocalEpgPrograms,
} from './playlistStore'

const MAX_XMLTV_BYTES = 25 * 1024 * 1024
const FETCH_TIMEOUT_MS = 45_000

async function readLimitedResponse(response: Response): Promise<string> {
  const declaredLength = Number(response.headers.get('content-length') ?? '0')
  if (declaredLength > MAX_XMLTV_BYTES) {
    throw new Error('La guía XMLTV supera el límite de 25 MB.')
  }
  if (!response.body) {
    const content = await response.text()
    if (new TextEncoder().encode(content).byteLength > MAX_XMLTV_BYTES) {
      throw new Error('La guía XMLTV supera el límite de 25 MB.')
    }
    return content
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
      if (bytes > MAX_XMLTV_BYTES) {
        await reader.cancel()
        throw new Error('La guía XMLTV supera el límite de 25 MB.')
      }
      content += decoder.decode(value, { stream: true })
    }
    content += decoder.decode()
  } finally {
    reader.releaseLock()
  }
  return content
}

function validateXMLTVUrl(value: string): URL {
  let parsed: URL
  try {
    parsed = new URL(value.trim())
  } catch {
    throw new Error('Ingresá una dirección URL XMLTV válida.')
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    throw new Error('La guía debe utilizar una dirección HTTP o HTTPS.')
  }
  if (parsed.username || parsed.password) {
    throw new Error('No incluyas credenciales en la autoridad de la URL XMLTV.')
  }
  if (parsed.hash) throw new Error('La dirección XMLTV no debe contener fragmentos (#).')
  return parsed
}

async function fetchXMLTV(sourceUrl: string): Promise<{ content: string; finalUrl: string }> {
  const url = validateXMLTVUrl(sourceUrl)
  const controller = new AbortController()
  const timeout = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS)
  try {
    const response = await fetch(url.toString(), {
      method: 'GET',
      mode: 'cors',
      credentials: 'omit',
      cache: 'no-store',
      redirect: 'follow',
      headers: { Accept: 'application/xml, text/xml, text/plain, */*' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error(`El proveedor EPG respondió HTTP ${response.status}.`)
    const finalUrl = response.url || url.toString()
    if (!['http:', 'https:'].includes(new URL(finalUrl).protocol)) {
      throw new Error('El proveedor redirigió la guía a una dirección no permitida.')
    }
    return { content: await readLimitedResponse(response), finalUrl }
  } catch (cause) {
    if (cause instanceof DOMException && cause.name === 'AbortError') {
      throw new Error('La descarga XMLTV superó el tiempo máximo de 45 segundos.')
    }
    if (cause instanceof TypeError) {
      throw new Error('No se pudo descargar la guía. El proveedor puede bloquear CORS; probá pegar el XMLTV.')
    }
    throw cause instanceof Error ? cause : new Error('No se pudo descargar la guía XMLTV.')
  } finally {
    window.clearTimeout(timeout)
  }
}

export type XMLTVImportSummary = {
  programCount: number
  matchedChannels: number
  unmatchedPrograms: number
  invalidPrograms: number
  sourceUrl: string | null
}

export async function importXMLTVForPlaylist(input: {
  playlistId: string
  sourceUrl: string
  pastedContent: string
}): Promise<XMLTVImportSummary> {
  const playlist = await getLocalPlaylist(input.playlistId)
  if (!playlist) throw new Error('La lista M3U ya no existe en este dispositivo.')

  const sourceUrl = input.sourceUrl.trim()
  let content = input.pastedContent.trim()
  let savedSourceUrl: string | null = sourceUrl || null

  if (sourceUrl) validateXMLTVUrl(sourceUrl)
  if (!content) {
    if (!sourceUrl) throw new Error('Ingresá una URL XMLTV o pegá el contenido de la guía.')
    const downloaded = await fetchXMLTV(sourceUrl)
    content = downloaded.content
    savedSourceUrl = downloaded.finalUrl
  }

  const parsed = parseXMLTV(content, playlist.id, playlist.channels)
  await saveLocalEpgPrograms(playlist.id, parsed.programs, savedSourceUrl)

  return {
    programCount: parsed.programs.length,
    matchedChannels: parsed.matchedChannels,
    unmatchedPrograms: parsed.unmatchedPrograms,
    invalidPrograms: parsed.invalidPrograms,
    sourceUrl: savedSourceUrl,
  }
}

export async function refreshXMLTVForPlaylist(playlistId: string): Promise<XMLTVImportSummary> {
  const playlist = await getLocalPlaylist(playlistId)
  if (!playlist) throw new Error('La lista M3U ya no existe en este dispositivo.')
  if (!playlist.epgSourceUrl) throw new Error('Esta lista no tiene una URL XMLTV para actualizar.')
  return importXMLTVForPlaylist({
    playlistId,
    sourceUrl: playlist.epgSourceUrl,
    pastedContent: '',
  })
}
