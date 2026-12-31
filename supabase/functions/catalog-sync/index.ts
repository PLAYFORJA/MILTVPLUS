import { createClient } from '@supabase/supabase-js'
import { parseM3U, type M3UChannel } from './m3uParser.ts'
import { parseXMLTV } from './xmltvParser.ts'

type KeyMap = Record<string, string>
type Source = {
  run_id: string
  source_id: string
  provider_name: string
  base_url: string
  playlist_path: string
  epg_path: string | null
}
type SyncItem = {
  relativePath: string
  categorySlug: 'live_tv' | 'radio' | 'music'
  title: string
  description: string | null
  artworkUrl: string | null
  streamType: M3UChannel['streamType']
  displayNumber: number
  countryCode: string | null
  languageCode: string | null
}
type SyncProgram = {
  relativePath: string
  title: string
  description: string | null
  startsAt: string
  endsAt: string
}
const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info, x-miltvplus-sync-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
  Vary: 'Origin',
}
function readDefaultKey(variable: string): string | undefined {
  const raw = Deno.env.get(variable)
  if (!raw) return undefined
  try {
    const keys = JSON.parse(raw) as KeyMap
    const key = keys.default
    return typeof key === 'string' && key.length > 0 ? key : undefined
  } catch { return undefined }
}
const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()
const publishableKey = readDefaultKey('SUPABASE_PUBLISHABLE_KEYS') ?? Deno.env.get('SUPABASE_ANON_KEY')?.trim()
const secretKey = readDefaultKey('SUPABASE_SECRET_KEYS') ?? Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()
const client = supabaseUrl && secretKey ? createClient(supabaseUrl, secretKey, {
  auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
}) : null
function respond(status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), { status, headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' } })
}
function safeBase(baseUrl: string): URL {
  const base = new URL(baseUrl.endsWith('/') ? baseUrl : baseUrl + '/')
  if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash) throw new Error('invalid_source_base_url')
  return base
}
function safeFeedUrl(base: URL, path: string): URL {
  if (!path || path.startsWith('/') || path.includes('..') || /[?#]/.test(path)) throw new Error('invalid_feed_path')
  const url = new URL(path, base)
  if (url.protocol !== 'https:' || url.origin !== base.origin || !url.pathname.startsWith(base.pathname) || url.search || url.hash) throw new Error('feed_url_outside_source')
  return url
}
function relativeStreamPath(base: URL, streamUrl: string): string {
  const target = new URL(streamUrl)
  if (target.protocol !== 'https:' || target.origin !== base.origin || !target.pathname.startsWith(base.pathname) || target.search || target.hash || target.username || target.password) throw new Error('stream_outside_authorized_source')
  const path = target.pathname.slice(base.pathname.length)
  let decoded = path
  try { decoded = decodeURIComponent(path) } catch { throw new Error('invalid_stream_path_encoding') }
  if (!path || decoded.includes('\\\\') || decoded.split('/').some(part => part === '..' || part === '.') || /%(2e|2f|5c)/i.test(path) || /[?#]/.test(path)) throw new Error('unsafe_stream_path')
  return path
}
function safeArtwork(value: string | null, base: URL): string | null {
  if (!value) return null
  try {
    const url = new URL(value, base)
    if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash) return null
    return url.toString()
  } catch { return null }
}
async function readLimited(response: Response, maxBytes: number): Promise<string> {
  const length = Number(response.headers.get('content-length') ?? '0')
  if (length > maxBytes) throw new Error('source_payload_too_large')
  if (!response.body) {
    const value = await response.text()
    if (new TextEncoder().encode(value).byteLength > maxBytes) throw new Error('source_payload_too_large')
    return value
  }
  const reader = response.body.getReader()
  const decoder = new TextDecoder()
  let size = 0
  let output = ''
  try {
    while (true) {
      const { done, value } = await reader.read()
      if (done) break
      size += value.byteLength
      if (size > maxBytes) {
        await reader.cancel()
        throw new Error('source_payload_too_large')
      }
      output += decoder.decode(value, { stream: true })
    }
    return output + decoder.decode()
  } finally { reader.releaseLock() }
}
async function fetchText(url: URL, base: URL, maxBytes: number): Promise<string> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30_000)
  try {
    const response = await fetch(url, {
      method: 'GET',
      redirect: 'follow',
      credentials: 'omit',
      cache: 'no-store',
      headers: { Accept: 'application/vnd.apple.mpegurl, audio/x-mpegurl, application/x-mpegURL, application/xml, text/xml, text/plain, */*' },
      signal: controller.signal,
    })
    if (!response.ok) throw new Error('source_http_' + response.status)
    const finalUrl = new URL(response.url || url.toString())
    if (finalUrl.protocol !== 'https:' || finalUrl.origin !== base.origin || !finalUrl.pathname.startsWith(base.pathname) || finalUrl.search || finalUrl.hash) throw new Error('source_redirect_outside_authorized_domain')
    return await readLimited(response, maxBytes)
  } catch (error) {
    if (error instanceof DOMException && error.name === 'AbortError') throw new Error('source_request_timeout')
    throw error
  } finally { clearTimeout(timer) }
}
async function syncOne(source: Source): Promise<Record<string, unknown>> {
  if (!client) throw new Error('sync_backend_not_configured')
  const base = safeBase(source.base_url)
  const playlistUrl = safeFeedUrl(base, source.playlist_path)
  const content = await fetchText(playlistUrl, base, 10 * 1024 * 1024)
  const parsed = parseM3U(content, playlistUrl.toString())
  const safeChannels: M3UChannel[] = []
  const itemByChannel = new Map<string, SyncItem>()
  const pathByChannel = new Map<string, string>()
  let sequence = 0
  for (const channel of parsed.channels) {
    try {
      const path = relativeStreamPath(base, channel.streamUrl)
      sequence += 1
      safeChannels.push(channel)
      pathByChannel.set(channel.id, path)
      itemByChannel.set(channel.id, {
        relativePath: path,
        categorySlug: channel.section,
        title: channel.title,
        description: channel.groupTitle,
        artworkUrl: safeArtwork(channel.logoUrl, base),
        streamType: channel.streamType,
        displayNumber: sequence,
        countryCode: channel.country && /^[A-Za-z]{2}$/.test(channel.country) ? channel.country.toUpperCase() : null,
        languageCode: channel.language && /^[A-Za-z0-9-]{2,12}$/.test(channel.language) ? channel.language : null,
      })
    } catch { /* external, credentialled or unsafe streams are excluded */ }
  }
  if (!safeChannels.length) throw new Error('no_safe_streams_in_authorized_playlist')

  const items = [...itemByChannel.values()]
  let programs: SyncProgram[] | null = null
  let epgWarning: string | null = null
  if (source.epg_path) {
    try {
      const xmltvUrl = safeFeedUrl(base, source.epg_path)
      const xmltvText = await fetchText(xmltvUrl, base, 25 * 1024 * 1024)
      const xmltv = parseXMLTV(xmltvText, source.source_id, safeChannels)
      programs = xmltv.programs.flatMap(program => {
        const relativePath = pathByChannel.get(program.channelId)
        return relativePath ? [{
          relativePath,
          title: program.title,
          description: program.description,
          startsAt: program.startsAt,
          endsAt: program.endsAt,
        }] : []
      })
      if (!programs.length) programs = null
    } catch (error) {
      epgWarning = error instanceof Error ? error.message.slice(0, 180) : 'xmltv_sync_failed'
    }
  }
  const { data: stats, error } = await client.rpc('catalog_sync_apply_source_result', {
    p_run_id: source.run_id,
    p_source_id: source.source_id,
    p_items: items,
    p_programs: programs,
    p_parser_stats: {
      skippedVideoOnDemand: parsed.skippedVideoOnDemand,
      skippedInvalid: parsed.skippedInvalid,
      skippedDuplicates: parsed.skippedDuplicates,
      rejectedUnsafeStreams: parsed.channels.length - safeChannels.length,
      epgWarning,
    },
  })
  if (error) throw new Error('catalog_persist_failed:' + error.message.slice(0, 180))
  return { sourceId: source.source_id, provider: source.provider_name, status: 'success', counts: stats, epgWarning }
}

Deno.serve(async (request: Request) => {
  try {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: corsHeaders })
    if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })
    if (!client || !supabaseUrl || !publishableKey || !secretKey) return respond(503, { error: 'sync_backend_not_configured' })
    if (request.headers.get('apikey') !== publishableKey) return respond(401, { error: 'invalid_api_key' })
    const syncToken = request.headers.get('x-miltvplus-sync-secret')
    const { data: allowed, error: authError } = await client.rpc('catalog_sync_validate_secret', { p_secret: syncToken })
    if (authError || allowed !== true) return respond(401, { error: 'invalid_sync_authorization' })

    const { data: sources, error: claimError } = await client.rpc('catalog_sync_claim_due_sources')
    if (claimError) return respond(500, { error: 'could_not_claim_due_sources' })
    const results: Record<string, unknown>[] = []
    for (const source of (sources ?? []) as Source[]) {
      try {
        results.push(await syncOne(source))
      } catch (error) {
        const message = error instanceof Error ? error.message.slice(0, 500) : 'catalog_sync_failed'
        await client.rpc('catalog_sync_fail_run', {
          p_run_id: source.run_id,
          p_source_id: source.source_id,
          p_error: message,
        })
        results.push({ sourceId: source.source_id, provider: source.provider_name, status: 'error', error: message })
      }
    }
    return respond(200, { processed: results.length, results })
  } catch {
    return respond(500, { error: 'catalog_sync_unexpected_error' })
  }
})
