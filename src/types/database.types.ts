export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      content_categories: {
        Row: {
          created_at: string
          id: string
          is_enabled: boolean
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          created_at?: string
          id?: string
          is_enabled?: boolean
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: []
      }
      content_genres: {
        Row: {
          category_id: string | null
          created_at: string
          id: string
          is_enabled: boolean
          slug: string
          sort_order: number
          title: string
        }
        ComputedFields: never
        Insert: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          slug: string
          sort_order?: number
          title: string
        }
        Update: {
          category_id?: string | null
          created_at?: string
          id?: string
          is_enabled?: boolean
          slug?: string
          sort_order?: number
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_genres_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "content_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      content_item_genres: {
        Row: {
          content_item_id: string
          created_at: string
          genre_id: string
        }
        ComputedFields: never
        Insert: {
          content_item_id: string
          created_at?: string
          genre_id: string
        }
        Update: {
          content_item_id?: string
          created_at?: string
          genre_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_item_genres_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "content_item_genres_genre_id_fkey"
            columns: ["genre_id"]
            isOneToOne: false
            referencedRelation: "content_genres"
            referencedColumns: ["id"]
          },
        ]
      }
      content_items: {
        Row: {
          artwork_url: string | null
          available_from: string | null
          available_until: string | null
          category_id: string
          content_rating: string | null
          country_code: string | null
          created_at: string
          description: string | null
          display_number: number | null
          id: string
          is_active: boolean
          is_featured: boolean
          is_premium: boolean
          language_code: string | null
          metadata: NonNullable<Json>
          sort_order: number
          timezone: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          artwork_url?: string | null
          available_from?: string | null
          available_until?: string | null
          category_id: string
          content_rating?: string | null
          country_code?: string | null
          created_at?: string
          description?: string | null
          display_number?: number | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          is_premium?: boolean
          language_code?: string | null
          metadata?: NonNullable<Json>
          sort_order?: number
          timezone?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          artwork_url?: string | null
          available_from?: string | null
          available_until?: string | null
          category_id?: string
          content_rating?: string | null
          country_code?: string | null
          created_at?: string
          description?: string | null
          display_number?: number | null
          id?: string
          is_active?: boolean
          is_featured?: boolean
          is_premium?: boolean
          language_code?: string | null
          metadata?: NonNullable<Json>
          sort_order?: number
          timezone?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "content_items_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "content_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      device_sessions: {
        Row: {
          app_version: string | null
          created_at: string
          device_label: string | null
          device_model: string | null
          id: string
          last_seen_at: string
          os_version: string | null
          platform: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          app_version?: string | null
          created_at?: string
          device_label?: string | null
          device_model?: string | null
          id?: string
          last_seen_at?: string
          os_version?: string | null
          platform: string
          user_id: string
        }
        Update: {
          app_version?: string | null
          created_at?: string
          device_label?: string | null
          device_model?: string | null
          id?: string
          last_seen_at?: string
          os_version?: string | null
          platform?: string
          user_id?: string
        }
        Relationships: []
      }
      epg_programs: {
        Row: {
          content_item_id: string
          content_rating: string | null
          created_at: string
          description: string | null
          ends_at: string
          id: string
          poster_url: string | null
          starts_at: string
          title: string
        }
        ComputedFields: never
        Insert: {
          content_item_id: string
          content_rating?: string | null
          created_at?: string
          description?: string | null
          ends_at: string
          id?: string
          poster_url?: string | null
          starts_at: string
          title: string
        }
        Update: {
          content_item_id?: string
          content_rating?: string | null
          created_at?: string
          description?: string | null
          ends_at?: string
          id?: string
          poster_url?: string | null
          starts_at?: string
          title?: string
        }
        Relationships: [
          {
            foreignKeyName: "epg_programs_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      playback_history: {
        Row: {
          content_item_id: string
          id: string
          last_position_seconds: number
          played_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_item_id: string
          id?: string
          last_position_seconds?: number
          played_at?: string
          user_id: string
        }
        Update: {
          content_item_id?: string
          id?: string
          last_position_seconds?: number
          played_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "playback_history_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_favorites: {
        Row: {
          content_item_id: string
          created_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          content_item_id: string
          created_at?: string
          user_id: string
        }
        Update: {
          content_item_id?: string
          created_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "user_favorites_content_item_id_fkey"
            columns: ["content_item_id"]
            isOneToOne: false
            referencedRelation: "content_items"
            referencedColumns: ["id"]
          },
        ]
      }
      user_preferences: {
        Row: {
          autoplay: boolean
          preferred_language: string
          preferred_quality: string
          startup_section: string
          startup_sound: boolean
          subtitles_enabled: boolean
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          autoplay?: boolean
          preferred_language?: string
          preferred_quality?: string
          startup_section?: string
          startup_sound?: boolean
          subtitles_enabled?: boolean
          updated_at?: string
          user_id: string
        }
        Update: {
          autoplay?: boolean
          preferred_language?: string
          preferred_quality?: string
          startup_section?: string
          startup_sound?: boolean
          subtitles_enabled?: boolean
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      user_profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          preferred_language: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          preferred_language?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          preferred_language?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_list_content_items: {
        Args: Record<PropertyKey, never>
        Returns: {
          artwork_url: string
          category_slug: string
          created_at: string
          description: string
          display_number: number
          is_active: boolean
          is_featured: boolean
          item_id: string
          source_id: string
          source_name: string
          stream_enabled: boolean
          stream_type: string
          title: string
        }[]
      }
      admin_list_content_sources: {
        Args: Record<PropertyKey, never>
        Returns: {
          auth_method: string
          base_url: string
          created_at: string
          id: string
          is_enabled: boolean
          license_reference: string
          license_verified_at: string
          provider_name: string
          updated_at: string
        }[]
      }
      admin_publish_content_item: {
        Args: { p_actor_user_id: string; p_content_item_id: string }
        Returns: boolean
      }
      admin_register_content_item: {
        Args: {
          p_actor_user_id: string
          p_artwork_url?: string
          p_category_slug: string
          p_description?: string
          p_display_number?: number
          p_is_featured?: boolean
          p_relative_path: string
          p_sort_order?: number
          p_source_id: string
          p_stream_type: string
          p_title: string
        }
        Returns: string
      }
      admin_register_content_source: {
        Args: {
          p_actor_user_id: string
          p_base_url: string
          p_license_reference: string
          p_provider_name: string
        }
        Returns: string
      }
      admin_unpublish_content_item: {
        Args: { p_actor_user_id: string; p_content_item_id: string }
        Returns: boolean
      }
      admin_verify_content_source: {
        Args: {
          p_actor_user_id: string
          p_confirm_distribution_rights: boolean
          p_license_reference: string
          p_source_id: string
        }
        Returns: boolean
      }
      resolve_public_content_stream: {
        Args: { p_content_item_id: string }
        Returns: {
          artwork_url: string
          auth_method: string
          base_url: string
          category_slug: string
          description: string
          item_id: string
          relative_path: string
          stream_type: string
          title: string
        }[]
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
