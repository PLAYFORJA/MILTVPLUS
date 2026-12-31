import type { M3UChannel } from './m3uParser.ts'

export type XMLTVProgram = {
  id: string
  playlistId: string
  channelId: string
  channelName: string
  title: string
  subtitle: string | null
  description: string | null
  category: string | null
  startsAt: string
  endsAt: string
}

export type XMLTVParseResult = {
  programs: XMLTVProgram[]
  matchedChannels: number
  unmatchedPrograms: number
  invalidPrograms: number
}

const MAX_XMLTV_BYTES = 25 * 1024 * 1024
const MAX_XMLTV_PROGRAMS = 50_000
const MAX_PROGRAM_DURATION_MS = 24 * 60 * 60 * 1000

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&#x([\da-f]+);/gi, (_match, hex: string) => {
      const code = Number.parseInt(hex, 16)
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : ''
    })
    .replace(/&#(\d+);/g, (_match, decimal: string) => {
      const code = Number.parseInt(decimal, 10)
      return Number.isInteger(code) && code >= 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
        ? String.fromCodePoint(code)
        : ''
    })
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function readAttributes(source: string): Record<string, string> {
  const attributes: Record<string, string> = {}
  const expression = /([\w:.-]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g
  for (const match of source.matchAll(expression)) {
    attributes[match[1].toLowerCase()] = decodeXmlEntities(match[2] ?? match[3] ?? '').trim()
  }
  return attributes
}

function innerTagText(block: string, tagName: string): string | null {
  const expression = new RegExp(`<${tagName}\\b[^>]*>([\\s\\S]*?)<\\/${tagName}\\s*>`, 'i')
  const match = block.match(expression)
  if (!match) return null

  const value = match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<br\s*\/?\s*>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
  const decoded = decodeXmlEntities(value).replace(/\s+/g, ' ').trim()
  return decoded || null
}

function normalizeMatchName(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase().replace(/\s+/g, ' ').trim()
}

export function parseXMLTVDateTime(value: string): Date | null {
  const match = value.trim().match(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})?(?:\s*([+-])(\d{2})(\d{2}))?$/)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6] ?? '0')
  if (
    month < 1 || month > 12 || day < 1 || day > 31 ||
    hour > 23 || minute > 59 || second > 59
  ) return null

  if (!match[7]) {
    const local = new Date(year, month - 1, day, hour, minute, second, 0)
    if (
      local.getFullYear() !== year || local.getMonth() !== month - 1 ||
      local.getDate() !== day
    ) return null
    return local
  }

  const offsetHours = Number(match[8])
  const offsetMinutesPart = Number(match[9])
  if (offsetHours > 14 || offsetMinutesPart > 59 || (offsetHours === 14 && offsetMinutesPart !== 0)) return null
  const signedOffsetMinutes = (offsetHours * 60 + offsetMinutesPart) * (match[7] === '+' ? 1 : -1)
  const wallClock = new Date(Date.UTC(year, month - 1, day, hour, minute, second))
  if (
    wallClock.getUTCFullYear() !== year || wallClock.getUTCMonth() !== month - 1 ||
    wallClock.getUTCDate() !== day || wallClock.getUTCHours() !== hour ||
    wallClock.getUTCMinutes() !== minute || wallClock.getUTCSeconds() !== second
  ) return null
  const date = new Date(wallClock.getTime() - signedOffsetMinutes * 60_000)
  return Number.isFinite(date.getTime()) ? date : null
}

function stableHash(value: string): string {
  let hash = 2166136261
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index)
    hash = Math.imul(hash, 16777619)
  }
  return (hash >>> 0).toString(36)
}

type XMLTVChannel = {
  id: string
  displayNames: string[]
}

function extractXMLTVChannels(source: string): XMLTVChannel[] {
  const channels: XMLTVChannel[] = []
  const expression = /<channel\b([^>]*)>([\s\S]*?)<\/channel\s*>/gi
  for (const match of source.matchAll(expression)) {
    const attributes = readAttributes(match[1])
    const id = attributes.id
    if (!id) continue
    const displayNames = [...match[2].matchAll(/<display-name\b[^>]*>([\s\S]*?)<\/display-name\s*>/gi)]
      .map(item => decodeXmlEntities(item[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()))
      .filter(Boolean)
    channels.push({ id, displayNames })
  }
  return channels
}

/**
 * Parses XMLTV without a general-purpose entity-expanding XML processor.
 * DTDs and custom entities are rejected; only predefined and numeric entities
 * are decoded. Only programmes matching live-TV channels in the M3U are kept.
 */
export function parseXMLTV(
  source: string,
  playlistId: string,
  m3uChannels: M3UChannel[],
): XMLTVParseResult {
  if (typeof source !== 'string' || source.trim().length === 0) {
    throw new Error('El contenido XMLTV está vacío.')
  }
  if (new TextEncoder().encode(source).byteLength > MAX_XMLTV_BYTES) {
    throw new Error('La guía XMLTV supera el límite de 25 MB.')
  }
  if (/<!DOCTYPE|<!ENTITY/i.test(source)) {
    throw new Error('La guía contiene una declaración DTD/ENTITY no permitida.')
  }
  const xmlSource = source.replace(/<!--[\s\S]*?-->/g, '')
  if (!/<tv\b/i.test(xmlSource) || !/<\/tv\s*>/i.test(xmlSource)) {
    throw new Error('El archivo no parece ser una guía XMLTV válida.')
  }

  const xmlChannels = extractXMLTVChannels(xmlSource)
  if (xmlChannels.length === 0) {
    throw new Error('La guía XMLTV no contiene canales identificables.')
  }

  const xmlById = new Map(xmlChannels.map(channel => [channel.id.toLowerCase(), channel]))
  const xmlChannelsByName = new Map<string, string[]>()
  for (const channel of xmlChannels) {
    for (const displayName of channel.displayNames) {
      const key = normalizeMatchName(displayName)
      if (!key) continue
      const ids = xmlChannelsByName.get(key) ?? []
      ids.push(channel.id)
      xmlChannelsByName.set(key, ids)
    }
  }

  const xmlIdToM3UChannels = new Map<string, M3UChannel[]>()
  for (const channel of m3uChannels) {
    if (channel.section !== 'live_tv') continue
    let matchedXmlChannel: XMLTVChannel | undefined
    if (channel.tvgId) {
      matchedXmlChannel = xmlById.get(channel.tvgId.toLowerCase())
    }
    if (!matchedXmlChannel) {
      const nameKeys = [channel.tvgName, channel.title]
        .filter((value): value is string => Boolean(value))
        .map(normalizeMatchName)
      const matchingIds = nameKeys.flatMap(key => xmlChannelsByName.get(key) ?? [])
      const uniqueIds = [...new Set(matchingIds)]
      if (uniqueIds.length === 1) matchedXmlChannel = xmlById.get(uniqueIds[0].toLowerCase())
    }
    if (!matchedXmlChannel) continue
    const current = xmlIdToM3UChannels.get(matchedXmlChannel.id.toLowerCase()) ?? []
    current.push(channel)
    xmlIdToM3UChannels.set(matchedXmlChannel.id.toLowerCase(), current)
  }

  const programs: XMLTVProgram[] = []
  const matchedChannelIds = new Set<string>()
  let unmatchedPrograms = 0
  let invalidPrograms = 0
  let processedPrograms = 0
  const expression = /<programme\b([^>]*)>([\s\S]*?)<\/programme\s*>/gi
  for (const match of xmlSource.matchAll(expression)) {
    processedPrograms += 1
    if (processedPrograms > MAX_XMLTV_PROGRAMS) {
      throw new Error('La guía supera el límite de 50.000 programas.')
    }
    const attributes = readAttributes(match[1])
    const xmlChannelId = attributes.channel?.toLowerCase()
    const channelTargets = xmlChannelId ? xmlIdToM3UChannels.get(xmlChannelId) : undefined
    const title = innerTagText(match[2], 'title')
    const starts = parseXMLTVDateTime(attributes.start ?? '')
    const ends = parseXMLTVDateTime(attributes.stop ?? '')
    if (!channelTargets?.length) {
      unmatchedPrograms += 1
      continue
    }
    if (!title || !starts || !ends || ends.getTime() <= starts.getTime() || ends.getTime() - starts.getTime() > MAX_PROGRAM_DURATION_MS) {
      invalidPrograms += 1
      continue
    }

    const programData = {
      title,
      subtitle: innerTagText(match[2], 'sub-title'),
      description: innerTagText(match[2], 'desc'),
      category: innerTagText(match[2], 'category'),
      startsAt: starts.toISOString(),
      endsAt: ends.toISOString(),
    }

    for (const channel of channelTargets) {
      if (programs.length >= MAX_XMLTV_PROGRAMS) throw new Error('La guía genera demasiadas asociaciones de canales. Reducí las coincidencias de tvg-id.')
      const dedupeKey = `${channel.id}|${programData.startsAt}|${programData.title}`
      const id = `${playlistId}:${stableHash(dedupeKey)}`
      programs.push({
        id,
        playlistId,
        channelId: channel.id,
        channelName: channel.title,
        ...programData,
      })
      matchedChannelIds.add(channel.id)
    }
  }

  if (programs.length === 0) {
    throw new Error('La guía se leyó, pero no se encontraron programas asociados a los canales de TV en vivo. Revisá los tvg-id o los nombres de canal de tu lista.')
  }

  programs.sort((a, b) => a.startsAt.localeCompare(b.startsAt))
  return {
    programs,
    matchedChannels: matchedChannelIds.size,
    unmatchedPrograms,
    invalidPrograms,
  }
}
