export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

type Table<Row, Insert> = {
  Row: Row
  Insert: Insert
  Update: Partial<Row>
  Relationships: []
}

type ContentCategory = {
  id: string; slug: string; title: string; sort_order: number
  is_enabled: boolean; created_at: string
}
type ContentItem = {
  id: string; category_id: string; title: string; description: string | null
  artwork_url: string | null; country_code: string | null; language_code: string | null
  is_featured: boolean; is_active: boolean; sort_order: number; metadata: Json
  created_at: string; updated_at: string; display_number: number | null
  content_rating: string | null; is_premium: boolean; available_from: string | null
  available_until: string | null; timezone: string | null
}
type UserProfile = {
  user_id: string; display_name: string | null; avatar_url: string | null
  preferred_language: string; created_at: string; updated_at: string
}
type UserPreference = {
  user_id: string; autoplay: boolean; startup_sound: boolean; preferred_quality: string
  updated_at: string; subtitles_enabled: boolean; preferred_language: string; startup_section: string
}
type UserFavorite = { user_id: string; content_item_id: string; created_at: string }
type PlaybackHistory = {
  id: string; user_id: string; content_item_id: string; last_position_seconds: number; played_at: string
}
type DeviceSession = {
  id: string; user_id: string; device_label: string | null; platform: string
  last_seen_at: string; created_at: string; app_version: string | null
  os_version: string | null; device_model: string | null
}
type ContentGenre = {
  id: string; slug: string; title: string; category_id: string | null
  is_enabled: boolean; sort_order: number; created_at: string
}
type ContentItemGenre = { content_item_id: string; genre_id: string; created_at: string }
type EpgProgram = {
  id: string; content_item_id: string; title: string; description: string | null
  starts_at: string; ends_at: string; poster_url: string | null
  content_rating: string | null; created_at: string
}

export type Database = {
  __InternalSupabase: { PostgrestVersion: '17.2' }
  public: {
    Tables: {
      content_categories: Table<ContentCategory, Pick<ContentCategory, 'slug' | 'title'> & Partial<Omit<ContentCategory, 'slug' | 'title'>>>
      content_items: Table<ContentItem, Pick<ContentItem, 'category_id' | 'title'> & Partial<Omit<ContentItem, 'category_id' | 'title'>>>
      user_profiles: Table<UserProfile, Pick<UserProfile, 'user_id'> & Partial<Omit<UserProfile, 'user_id'>>>
      user_preferences: Table<UserPreference, Pick<UserPreference, 'user_id'> & Partial<Omit<UserPreference, 'user_id'>>>
      user_favorites: Table<UserFavorite, Pick<UserFavorite, 'user_id' | 'content_item_id'> & Partial<Omit<UserFavorite, 'user_id' | 'content_item_id'>>>
      playback_history: Table<PlaybackHistory, Pick<PlaybackHistory, 'user_id' | 'content_item_id'> & Partial<Omit<PlaybackHistory, 'user_id' | 'content_item_id'>>>
      device_sessions: Table<DeviceSession, Pick<DeviceSession, 'user_id' | 'platform'> & Partial<Omit<DeviceSession, 'user_id' | 'platform'>>>
      content_genres: Table<ContentGenre, Pick<ContentGenre, 'slug' | 'title'> & Partial<Omit<ContentGenre, 'slug' | 'title'>>>
      content_item_genres: Table<ContentItemGenre, Pick<ContentItemGenre, 'content_item_id' | 'genre_id'> & Partial<Omit<ContentItemGenre, 'content_item_id' | 'genre_id'>>>
      epg_programs: Table<EpgProgram, Pick<EpgProgram, 'content_item_id' | 'title' | 'starts_at' | 'ends_at'> & Partial<Omit<EpgProgram, 'content_item_id' | 'title' | 'starts_at' | 'ends_at'>>>
    }
    Views: Record<never, never>
    Functions: Record<never, never>
    Enums: Record<never, never>
    CompositeTypes: Record<never, never>
  }
}
