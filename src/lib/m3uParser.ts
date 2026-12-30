export type M3USection = 'live_tv' | 'radio' | 'music'
export type M3UStreamType = 'hls' | 'dash' | 'mp3' | 'aac' | 'direct'

export type M3UChannel = {
  id: string
  title: string
  streamUrl: string
  section: M3USection
  streamType: M3UStreamType
  tvgId: string | null
  tvgName: string | null
  logoUrl: string | null
  groupTitle: string | null
  country: string | null
  language: string | null
  favorite: boolean
}

export type M3UParseResult = {
  channels: M3UChannel[]
  skippedVideoOnDemand: number
  skippedInvalid: number
  skippedDuplicates: number
}

const MAX_SOURCE_LENGTH = 10 * 1024 * 1024
const MAX_CHANNELS = 10_000
const MAX_LINE_LENGTH = 8_192
const VOD_GROUPS = /\b(vod|movies?|films?|peliculas|películas|series|tv shows|on demand|video on demand)\b/i
const AUDIO_EXTENSIONS = /\.(mp3|aac|m4a|ogg|opus|flac|wav)(?:$|[?#])/i
const VIDEO_EXTENSIONS = /\.(mp4|mkv|avi|mov|m4v|wmv|webm)(?:$|[?#])/i

const COUNTRY_ALIASES: Record<string, string> = {
  AR: 'Argentina', ARG: 'Argentina', ARGENTINA: 'Argentina',
  UY: 'Uruguay', URY: 'Uruguay', URUGUAY: 'Uruguay',
  CL: 'Chile', CHL: 'Chile', CHILE: 'Chile',
  PY: 'Paraguay', PRY: 'Paraguay', PARAGUAY: 'Paraguay',
  BO: 'Bolivia', BOL: 'Bolivia', BOLIVIA: 'Bolivia',
  BR: 'Brasil', BRA: 'Brasil', BRASIL: 'Brasil', BRAZIL: 'Brasil',
  PE: 'Perú', PER: 'Perú', PERU: 'Perú', 'PERÚ': 'Perú',
  CO: 'Colombia', COL: 'Colombia', COLOMBIA: 'Colombia',
  VE: 'Venezuela', VEN: 'Venezuela', VENEZUELA: 'Venezuela',
  EC: 'Ecuador', ECU: 'Ecuador', ECUADOR: 'Ecuador',
  MX: 'México', MEX: 'México', MEXICO: 'México', 'MÉXICO': 'México',
}

const COUNTRY_NAMES = [...new Set(Object.values(COUNTRY_ALIASES))]

function normalizeCountry(value?: string): string | null {
  const trimmed = value?.trim()
  if (!trimmed) return null
  const key = trimmed.normalize('NFC').toLocaleUpperCase()
  return COUNTRY_ALIASES[key] ?? trimmed
}

function inferCountry(groupTitle: string, declaredCountry?: string, tvgId?: string): string | null {
  const declared = normalizeCountry(declaredCountry)
  if (declared) return declared

  const countryCode = tvgId?.match(/\.([a-z]{2,3})(?:@|$)/i)?.[1]
  if (countryCode) {
    const mapped = normalizeCountry(countryCode)
    if (mapped && mapped !== countryCode) return mapped
  }

  const tokens = groupTitle.toLocaleLowerCase().replace(/[^a-záéíóúüñ]+/gi, ' ').split(/\s+/).filter(Boolean)
  for (const token of tokens) {
    const mapped = normalizeCountry(token)
    if (mapped && mapped !== token) return mapped
  }
  return COUNTRY_NAMES.find(name => tokens.includes(name.toLocaleLowerCase())) ?? null
}

function findUnquotedComma(value: string): number {
  let quote = ''
  for (let index = 0; index < value.length; index += 1) {
    const char = value[index]
    if ((char === '"' || char === "'") && (!quote || quote === char)) {
      quote = quote ? '' : char
    } else if (char === ',' && !quote) {
      return index
    }
  }
  return -1
}

function readAttributes(value: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  const expression = /([\w-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s,]*))/g
  for (const match of value.matchAll(expression)) {
    const key = match[1].toLowerCase()
    const raw = match[2] ?? match[3] ?? match[4] ?? ''
    attributes[key] = raw.trim()
  }
  return attributes
}

function stableHash(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

function classifySection(
  attributes: Record<string, string>,
  groupTitle: string,
  streamUrl: string,
): M3USection | null {
  const group = groupTitle.toLowerCase()
  const declaredType = (attributes['tvg-type'] ?? attributes.type ?? '').toLowerCase()
  const radioFlag = (attributes.radio ?? '').toLowerCase()

  if (
    /^(movie|movies|series|episode|vod)$/i.test(declaredType) ||
    VOD_GROUPS.test(group) ||
    /\/(movie|movies|series|vod)\//i.test(new URL(streamUrl).pathname) ||
    /(?:^|[?&])action=(?:vod|series)(?:&|$)/i.test(streamUrl) ||
    VIDEO_EXTENSIONS.test(streamUrl)
  ) return null

  if (
    declaredType === 'radio' ||
    declaredType === 'audio' ||
    radioFlag === 'true' ||
    /\bradios?\b/i.test(group)
  ) return 'radio'

  if (
    declaredType === 'music' ||
    /\b(music|musica|música)\b/i.test(group)
  ) return 'music'

  if (AUDIO_EXTENSIONS.test(streamUrl)) return 'radio'

  return 'live_tv'
}

function inferStreamType(streamUrl: string, section: M3USection): M3UStreamType {
  const pathname = new URL(streamUrl).pathname.toLowerCase()
  if (pathname.endsWith('.m3u8')) return 'hls'
  if (pathname.endsWith('.mpd')) return 'dash'
  if (pathname.endsWith('.mp3') || pathname.endsWith('.m4a') || pathname.endsWith('.ogg')) return 'mp3'
  if (pathname.endsWith('.aac') || pathname.endsWith('.opus') || pathname.endsWith('.flac')) return 'aac'
  if (section !== 'live_tv') return 'direct'
  return 'direct'
}

function normalizeStreamUrl(raw: string, baseUrl?: string): string | null {
  try {
    const candidate = baseUrl ? new URL(raw, baseUrl) : new URL(raw)
    if (candidate.protocol !== 'http:' && candidate.protocol !== 'https:') return null
    if (!candidate.hostname || candidate.hash) return null
    return candidate.toString()
  } catch {
    return null
  }
}

/**
 * Parses standard extended M3U playlists. It deliberately excludes VOD groups
 * and series so this player only exposes live TV, radio and music.
 */
export function parseM3U(source: string, baseUrl?: string): M3UParseResult {
  if (typeof source !== 'string' || source.length === 0) {
    throw new Error('El contenido M3U está vacío.')
  }
  if (new TextEncoder().encode(source).byteLength > MAX_SOURCE_LENGTH) {
    throw new Error('La lista supera el límite de 10 MB.')
  }

  const normalized = source.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n')
  const lines = normalized.split('\n')
  if (!lines[0]?.trim().startsWith('#EXTM3U')) {
    throw new Error('El archivo no comienza con la cabecera #EXTM3U.')
  }

  const channels: M3UChannel[] = []
  const seen = new Set<string>()
  let pending: { attributes: Record<string, string>; title: string } | null = null
  let explicitGroup = ''
  let skippedVideoOnDemand = 0
  let skippedInvalid = 0
  let skippedDuplicates = 0

  for (const rawLine of lines.slice(1)) {
    const line = rawLine.trim()
    if (!line) continue
    if (line.length > MAX_LINE_LENGTH) {
      if (pending) skippedInvalid += 1
      pending = null
      continue
    }

    if (line.startsWith('#EXTGRP:')) {
      explicitGroup = line.slice(8).trim()
      continue
    }

    if (line.startsWith('#EXTINF:')) {
      const comma = findUnquotedComma(line)
      if (comma < 0) {
        pending = null
        skippedInvalid += 1
        continue
      }
      const metadata = line.slice(8, comma)
      const firstSpace = metadata.search(/\s/)
      const attributeText = firstSpace >= 0 ? metadata.slice(firstSpace + 1) : ''
      const attributes = readAttributes(attributeText)
      const title = line.slice(comma + 1).trim()
      pending = { attributes, title }
      explicitGroup = ''
      continue
    }

    if (line.startsWith('#')) continue
    if (!pending) continue

    const streamUrl = normalizeStreamUrl(line, baseUrl)
    if (!streamUrl) {
      skippedInvalid += 1
      pending = null
      continue
    }

    const groupTitle = explicitGroup || pending.attributes['group-title'] || ''
    const section = classifySection(pending.attributes, groupTitle, streamUrl)
    if (!section) {
      skippedVideoOnDemand += 1
      pending = null
      continue
    }

    const tvgId = pending.attributes['tvg-id'] || null
    const duplicateKey = streamUrl.toLowerCase()
    if (seen.has(duplicateKey)) {
      skippedDuplicates += 1
      pending = null
      continue
    }
    seen.add(duplicateKey)

    const title = pending.title || pending.attributes['tvg-name'] || `Canal ${channels.length + 1}`
    const id = stableHash(`${streamUrl}| ${tvgId ?? ''}`)
    channels.push({
      id,
      title: title.slice(0, 200),
      streamUrl,
      section,
      streamType: inferStreamType(streamUrl, section),
      tvgId,
      tvgName: pending.attributes['tvg-name'] || null,
      logoUrl: pending.attributes['tvg-logo'] ? normalizeStreamUrl(pending.attributes['tvg-logo'], baseUrl) : null,
      groupTitle: groupTitle || null,
      country: inferCountry(groupTitle, pending.attributes['tvg-country'], tvgId ?? undefined),
      language: pending.attributes['tvg-language'] || null,
      favorite: false,
    })

    if (channels.length > MAX_CHANNELS) {
      throw new Error(`La lista supera el límite de ${MAX_CHANNELS.toLocaleString('es-AR')} canales.`)
    }
    pending = null
  }

  if (channels.length === 0) {
    throw new Error('No se encontraron canales compatibles de TV en vivo, radios o música.')
  }

  return { channels, skippedVideoOnDemand, skippedInvalid, skippedDuplicates }
}
