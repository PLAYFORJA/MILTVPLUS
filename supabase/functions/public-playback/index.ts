import { createClient } from '@supabase/supabase-js'

type KeyMap = Record<string, string>
type ResolverPayload = { contentItemId?: unknown }
type ResolvedStream = {
  item_id: string
  title: string
  category_slug: 'live_tv' | 'radio' | 'music'
  description: string | null
  artwork_url: string | null
  stream_type: 'hls' | 'dash' | 'mp3' | 'aac' | 'direct'
  base_url: string
  relative_path: string
  auth_method: 'none' | 'vault'
}

const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()

function readDefaultKey(variable: string): string | undefined {
  const raw = Deno.env.get(variable)
  if (!raw) return undefined
  try {
    const values = JSON.parse(raw) as KeyMap
    return typeof values.default === 'string' ? values.default : undefined
  } catch {
    return undefined
  }
}

const publishableKey =
  readDefaultKey('SUPABASE_PUBLISHABLE_KEYS') ??
  Deno.env.get('SUPABASE_ANON_KEY')?.trim()

const secretKey =
  readDefaultKey('SUPABASE_SECRET_KEYS') ??
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')?.trim()

const headers = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'apikey, authorization, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
  Vary: 'Origin',
}

function respond(status: number, body: Record<string, unknown>): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...headers, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function isUuid(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

function isSafeRelativePath(value: string): boolean {
  if (
    !value ||
    value.length > 1000 ||
    value.startsWith('//') ||
    value.startsWith('\\\\') ||
    /^https?:\/\//i.test(value) ||
    value.includes('#') ||
    /[\u0000-\u001f\u007f]/.test(value)
  ) return false

  try {
    let decoded = value.split('?')[0]
    for (let depth = 0; depth < 3; depth += 1) {
      const next = decodeURIComponent(decoded)
      if (next === decoded) break
      decoded = next
    }
    if (decoded.includes('\\\\')) return false
    if (decoded.split('/').some(segment => segment === '.' || segment === '..')) return false
    return true
  } catch {
    return false
  }
}

function buildPublicUrl(sourceBase: string, relativePath: string): string | null {
  try {
    const base = new URL(sourceBase)
    if (
      base.protocol !== 'https:' ||
      !base.hostname ||
      base.username ||
      base.password ||
      base.search ||
      base.hash
    ) return null

    if (!isSafeRelativePath(relativePath)) return null

    const basePath = base.pathname.endsWith('/') ? base.pathname : base.pathname + '/'
    const target = new URL(relativePath.replace(/^\/+/, ''), base.origin + basePath)
    if (
      target.protocol !== 'https:' ||
      target.origin !== base.origin ||
      !target.pathname.startsWith(basePath) ||
      target.username ||
      target.password ||
      target.hash
    ) return null

    const forbiddenQueryKeys = new Set([
      'username', 'password', 'token', 'access_token', 'auth', 'api_key', 'key',
    ])
    for (const key of target.searchParams.keys()) {
      if (forbiddenQueryKeys.has(key.toLowerCase())) return null
    }

    return target.toString()
  } catch {
    return null
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers })
  }
  if (request.method !== 'POST') {
    return respond(405, { error: 'method_not_allowed' })
  }

  const contentLength = Number(request.headers.get('content-length') ?? '0')
  if (Number.isFinite(contentLength) && contentLength > 4096) {
    return respond(413, { error: 'request_too_large' })
  }
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return respond(415, { error: 'application_json_required' })
  }
  if (!supabaseUrl || !publishableKey || !secretKey) {
    return respond(503, { error: 'playback_backend_not_configured' })
  }

  // Public catalog resolution: the publishable key is intentionally public, not an admin secret.
  if (request.headers.get('apikey') !== publishableKey) {
    return respond(401, { error: 'valid_publishable_api_key_required' })
  }

  let body: ResolverPayload
  try {
    const rawBody = await request.text()
    if (rawBody.length > 4096) return respond(413, { error: 'request_too_large' })
    body = JSON.parse(rawBody) as ResolverPayload
  } catch {
    return respond(400, { error: 'invalid_json' })
  }
  if (!isUuid(body.contentItemId)) {
    return respond(400, { error: 'invalid_content_item_id' })
  }

  const admin = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  })
  const { data, error } = await admin.rpc('resolve_public_content_stream', {
    p_content_item_id: body.contentItemId,
  })
  if (error) {
    return respond(500, { error: 'playback_resolution_failed' })
  }

  const row = Array.isArray(data) ? data[0] as ResolvedStream | undefined : undefined
  if (!row) {
    return respond(404, { error: 'content_not_published_or_stream_unavailable' })
  }

  // Vault-backed sources require a future server-side proxy. Never return secret material.
  if (row.auth_method !== 'none') {
    return respond(503, { error: 'provider_requires_server_side_playback_proxy' })
  }

  const streamUrl = buildPublicUrl(row.base_url, row.relative_path)
  if (!streamUrl) {
    return respond(500, { error: 'provider_stream_path_invalid' })
  }

  return respond(200, {
    itemId: row.item_id,
    title: row.title,
    category: row.category_slug,
    description: row.description,
    artworkUrl: row.artwork_url,
    streamType: row.stream_type,
    streamUrl,
  })
})
