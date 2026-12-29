import { createClient } from '@supabase/supabase-js'
import type { Database } from '../types/database.types'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()

const validProjectUrl = Boolean(url && /^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(url))
const validPublishableKey = Boolean(
  publishableKey?.startsWith('sb_publishable_') &&
  publishableKey.length > 30 &&
  publishableKey !== 'sb_publishable_REPLACE_ME',
)

export const isSupabaseConfigured = validProjectUrl && validPublishableKey

export const supabase = isSupabaseConfigured
  ? createClient<Database>(url!, publishableKey!, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
