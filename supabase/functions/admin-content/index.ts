import { createClient, type User } from '@supabase/supabase-js'

type KeyMap = Record<string, string>
type RequestPayload = {
  action?: unknown
  providerName?: unknown
  baseUrl?: unknown
  licenseReference?: unknown
}

const supabaseUrl = Deno.env.get('SUPABASE_URL')?.trim()

function readDefaultKey(variable: string): string | undefined {
  const raw = Deno.env.get(variable)
  if (!raw) return undefined
  try {
    const keys = JSON.parse(raw) as KeyMap
    const key = keys.default
    return typeof key === 'string' && key.length > 0 ? key : undefined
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

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Max-Age': '86400',
  'Cache-Control': 'no-store',
  Vary: 'Origin',
}

function respond(status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json; charset=utf-8' },
  })
}

function validAdmin(user: User): boolean {
  return user.app_metadata?.role === 'admin'
}

function normalizeProviderUrl(value: unknown): string | null {
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > 500) return null
  try {
    const url = new URL(value.trim())
    if (
      url.protocol !== 'https:' ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.search ||
      url.hash
    ) return null
    return url.toString().replace(/\/$/, '')
  } catch {
    return null
  }
}

Deno.serve(async (request: Request) => {
  if (request.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders })
  }
  if (request.method !== 'POST') return respond(405, { error: 'method_not_allowed' })

  const contentLength = Number(request.headers.get('content-length') ?? '0')
  if (Number.isFinite(contentLength) && contentLength > 16_384) {
    return respond(413, { error: 'request_too_large' })
  }
  if (!request.headers.get('content-type')?.toLowerCase().includes('application/json')) {
    return respond(415, { error: 'application_json_required' })
  }
  if (!supabaseUrl || !publishableKey || !secretKey) {
    return respond(503, { error: 'admin_backend_not_configured' })
  }

  const authorization = request.headers.get('authorization') ?? ''
  const tokenMatch = authorization.match(/^Bearer\s+(.+)$/i)
  const accessToken = tokenMatch?.[1]?.trim()
  if (!accessToken) return respond(401, { error: 'authentication_required' })

  let payload: RequestPayload
  try {
    payload = await request.json() as RequestPayload
  } catch {
    return respond(400, { error: 'invalid_json' })
  }
  if (payload.action !== 'source.list' && payload.action !== 'source.register') {
    return respond(400, { error: 'unsupported_action' })
  }

  const userClient = createClient(supabaseUrl, publishableKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  })
  const { data: userData, error: authError } = await userClient.auth.getUser(accessToken)
  const user = userData.user
  if (authError || !user) return respond(401, { error: 'invalid_or_expired_session' })
  if (!validAdmin(user)) return respond(403, { error: 'administrator_role_required' })

  const adminClient = createClient(supabaseUrl, secretKey, {
    auth: { autoRefreshToken: false, detectSessionInUrl: false, persistSession: false },
  })

  if (payload.action === 'source.list') {
    const { data, error } = await adminClient.rpc('admin_list_content_sources')
    if (error) return respond(500, { error: 'provider_list_failed' })
    return respond(200, { sources: data ?? [] })
  }

  const providerName = typeof payload.providerName === 'string' ? payload.providerName.trim() : ''
  const licenseReference = typeof payload.licenseReference === 'string' ? payload.licenseReference.trim() : ''
  const baseUrl = normalizeProviderUrl(payload.baseUrl)

  if (providerName.length < 2 || providerName.length > 120) {
    return respond(400, { error: 'invalid_provider_name' })
  }
  if (!baseUrl) {
    return respond(400, { error: 'provider_url_must_be_https_without_credentials_or_query' })
  }
  if (licenseReference.length < 3 || licenseReference.length > 300) {
    return respond(400, { error: 'license_reference_required' })
  }

  const { data: sourceId, error } = await adminClient.rpc('admin_register_content_source', {
    p_provider_name: providerName,
    p_base_url: baseUrl,
    p_license_reference: licenseReference,
    p_actor_user_id: user.id,
  })
  if (error) {
    if (error.code === '23505') return respond(409, { error: 'provider_already_registered' })
    if (error.code === '22023') return respond(400, { error: error.message })
    return respond(500, { error: 'provider_registration_failed' })
  }

  return respond(201, {
    sourceId,
    enabled: false,
    licenseVerified: false,
    message: 'Provider registered as disabled. Distribution rights must be verified before activation.',
  })
})
