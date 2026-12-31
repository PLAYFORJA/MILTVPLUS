import { createClient, type User } from '@supabase/supabase-js'

type KeyMap = Record<string, string>
type RequestPayload = {
  action?: unknown
  providerName?: unknown
  baseUrl?: unknown
  licenseReference?: unknown
  playlistPath?: unknown
  epgPath?: unknown
  sourceId?: unknown
  confirmDistributionRights?: unknown
  categorySlug?: unknown
  title?: unknown
  description?: unknown
  artworkUrl?: unknown
  relativePath?: unknown
  streamType?: unknown
  displayNumber?: unknown
  isFeatured?: unknown
  sortOrder?: unknown
  contentItemId?: unknown
  confirmPublication?: unknown
  confirmUnpublish?: unknown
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

function validUuid(value: unknown): value is string {
  return typeof value === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value)
}

function readText(value: unknown): string {
  return typeof value === 'string' ? value.trim() : ''
}

function normalizeRelativeFeedPath(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const path = value.trim()
  if (
    !path || path.length > 1000 || path.startsWith('/') ||
    path.includes('\\') || /[?#]/.test(path) ||
    /%2e/i.test(path) || /%2f/i.test(path) ||
    path.split('/').some(segment => segment === '.' || segment === '..') ||
    /^https?:\/\//i.test(path)
  ) return null
  return path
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

function rpcError(error: { code?: string; message?: string }): Response {
  if (error.code === '23505') return respond(409, { error: 'duplicate_record' })
  if (error.code === 'P0002') return respond(404, { error: 'record_not_found' })
  if (error.code === '22023' || error.code === '23503' || error.code === '23514') {
    return respond(400, { error: error.message ?? 'invalid_request' })
  }
  return respond(500, { error: 'admin_operation_failed' })
}

Deno.serve(async (request: Request) => {
  try {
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

    const actions = [
      'source.list', 'source.register', 'source.verify',
      'content.list', 'content.register', 'content.publish', 'content.unpublish',
    ]
    if (typeof payload.action !== 'string' || !actions.includes(payload.action)) {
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

    switch (payload.action) {
      case 'source.list': {
        const [sourceResult, syncResult] = await Promise.all([
          adminClient.rpc('admin_list_content_sources'),
          adminClient.rpc('admin_list_catalog_sync_status'),
        ])
        if (sourceResult.error) return rpcError(sourceResult.error)
        if (syncResult.error) return rpcError(syncResult.error)
        const syncById = new Map<string, Record<string, unknown>>()
        for (const item of syncResult.data ?? []) syncById.set(String(item.id), item as Record<string, unknown>)
        const sources = (sourceResult.data ?? []).map((source: Record<string, unknown>) => ({
          ...source,
          ...(syncById.get(String(source.id)) ?? {}),
        }))
        return respond(200, { sources })
      }

      case 'source.register': {
        const providerName = readText(payload.providerName)
        const licenseReference = readText(payload.licenseReference)
        const baseUrl = normalizeProviderUrl(payload.baseUrl)
        const playlistPath = normalizeRelativeFeedPath(payload.playlistPath)
        const epgPath = payload.epgPath === null || payload.epgPath === undefined || readText(payload.epgPath) === ''
          ? null
          : normalizeRelativeFeedPath(payload.epgPath)
        if (providerName.length < 2 || providerName.length > 120) return respond(400, { error: 'invalid_provider_name' })
        if (!baseUrl) return respond(400, { error: 'provider_url_must_be_https_without_credentials_or_query' })
        // Keep the previous admin client compatible until the redesigned web build is promoted.
        // Legacy registrations remain disabled and cannot be picked up by the automatic sync worker.
        if (!playlistPath && (payload.playlistPath === undefined || payload.playlistPath === null || readText(payload.playlistPath) === '')) {
          if (licenseReference.length < 3 || licenseReference.length > 300) return respond(400, { error: 'license_reference_required' })
          if (payload.confirmDistributionRights !== true) return respond(400, { error: 'distribution_rights_confirmation_required' })
          const { data, error } = await adminClient.rpc('admin_register_content_source', {
            p_provider_name: providerName,
            p_base_url: baseUrl,
            p_license_reference: licenseReference,
            p_actor_user_id: user.id,
          })
          if (error) return rpcError(error)
          return respond(201, {
            sourceId: data,
            enabled: false,
            licenseVerified: false,
            message: 'Proveedor registrado como pendiente de revisión en el panel anterior.',
          })
        }
        if (new URL(baseUrl).pathname !== '/') return respond(400, { error: 'provider_url_must_be_https_without_credentials_or_query' })
        if (!playlistPath) return respond(400, { error: 'playlist_path_invalid' })
        if (payload.epgPath !== null && payload.epgPath !== undefined && readText(payload.epgPath) !== '' && !epgPath) {
          return respond(400, { error: 'epg_path_invalid' })
        }
        if (licenseReference.length < 3 || licenseReference.length > 300) return respond(400, { error: 'license_reference_required' })
        if (payload.confirmDistributionRights !== true) return respond(400, { error: 'distribution_rights_confirmation_required' })

        const { data, error } = await adminClient.rpc('admin_register_automated_source', {
          p_provider_name: providerName,
          p_base_url: baseUrl,
          p_playlist_path: playlistPath,
          p_epg_path: epgPath,
          p_license_reference: licenseReference,
          p_actor_user_id: user.id,
          p_confirm_distribution_rights: true,
        })
        if (error) return rpcError(error)
        return respond(201, {
          sourceId: data,
          enabled: true,
          licenseVerified: true,
          message: 'Fuente autorizada y registrada. La sincronización central se ejecutará automáticamente cada seis horas.',
        })
      }

      case 'source.verify': {
        if (!validUuid(payload.sourceId)) return respond(400, { error: 'invalid_source_id' })
        const licenseReference = readText(payload.licenseReference)
        if (licenseReference.length < 3 || licenseReference.length > 300) return respond(400, { error: 'license_reference_required' })
        if (payload.confirmDistributionRights !== true) return respond(400, { error: 'distribution_rights_confirmation_required' })

        const { data, error } = await adminClient.rpc('admin_verify_content_source', {
          p_source_id: payload.sourceId,
          p_license_reference: licenseReference,
          p_actor_user_id: user.id,
          p_confirm_distribution_rights: true,
        })
        if (error) return rpcError(error)
        return respond(200, { verified: data === true, enabled: data === true })
      }

      case 'content.list': {
        const { data, error } = await adminClient.rpc('admin_list_content_items')
        if (error) return rpcError(error)
        return respond(200, { items: data ?? [] })
      }

      case 'content.register': {
        const categorySlug = payload.categorySlug
        const title = readText(payload.title)
        const description = readText(payload.description)
        const artworkUrl = readText(payload.artworkUrl)
        const relativePath = readText(payload.relativePath)
        const streamType = payload.streamType

        if (typeof categorySlug !== 'string' || !['live_tv', 'radio', 'music'].includes(categorySlug)) {
          return respond(400, { error: 'invalid_content_category' })
        }
        if (title.length < 1 || title.length > 140) return respond(400, { error: 'invalid_content_title' })
        if (description.length > 2000) return respond(400, { error: 'invalid_content_description' })
        if (artworkUrl.length > 1000) return respond(400, { error: 'invalid_artwork_url' })
        if (!validUuid(payload.sourceId)) return respond(400, { error: 'invalid_source_id' })
        if (!relativePath || relativePath.length > 1000) return respond(400, { error: 'relative_stream_path_required' })
        if (typeof streamType !== 'string' || !['hls', 'dash', 'mp3', 'aac', 'direct'].includes(streamType)) {
          return respond(400, { error: 'invalid_stream_type' })
        }

        const displayNumber = payload.displayNumber === null || payload.displayNumber === undefined
          ? null
          : payload.displayNumber
        if (displayNumber !== null && (typeof displayNumber !== 'number' || !Number.isInteger(displayNumber))) {
          return respond(400, { error: 'invalid_display_number' })
        }
        const sortOrder = payload.sortOrder === undefined ? 0 : payload.sortOrder
        if (typeof sortOrder !== 'number' || !Number.isInteger(sortOrder)) return respond(400, { error: 'invalid_sort_order' })

        const { data, error } = await adminClient.rpc('admin_register_content_item', {
          p_actor_user_id: user.id,
          p_category_slug: categorySlug,
          p_title: title,
          p_source_id: payload.sourceId,
          p_relative_path: relativePath,
          p_stream_type: streamType,
          p_description: description || null,
          p_artwork_url: artworkUrl || null,
          p_display_number: displayNumber,
          p_is_featured: payload.isFeatured === true,
          p_sort_order: sortOrder,
        })
        if (error) return rpcError(error)
        return respond(201, {
          contentItemId: data,
          published: false,
          message: 'Contenido registrado como borrador. Revisalo antes de publicarlo.',
        })
      }

      case 'content.publish': {
        if (!validUuid(payload.contentItemId)) return respond(400, { error: 'invalid_content_item_id' })
        if (payload.confirmPublication !== true) return respond(400, { error: 'publication_confirmation_required' })
        const { data, error } = await adminClient.rpc('admin_publish_content_item', {
          p_content_item_id: payload.contentItemId,
          p_actor_user_id: user.id,
        })
        if (error) return rpcError(error)
        return respond(200, { published: data === true })
      }

      case 'content.unpublish': {
        if (!validUuid(payload.contentItemId)) return respond(400, { error: 'invalid_content_item_id' })
        if (payload.confirmUnpublish !== true) return respond(400, { error: 'unpublish_confirmation_required' })
        const { data, error } = await adminClient.rpc('admin_unpublish_content_item', {
          p_content_item_id: payload.contentItemId,
          p_actor_user_id: user.id,
        })
        if (error) return rpcError(error)
        return respond(200, { published: !(data === true) })
      }
    }
    return respond(400, { error: 'unsupported_action' })
  } catch {
    return respond(500, { error: 'admin_backend_unexpected_error' })
  }
})
