import { createClient, SupabaseClient } from '@supabase/supabase-js';
import {
  AccountState,
  AppearanceState,
  AppTheme,
  Channel,
  ControlsRegionState,
  FontSizeMode,
  PrivacyState,
  ScreenMode,
  UserProfile,
  WatchHistoryEntry,
} from '../types/tv';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export async function verifyParentalPinSupabase(
  pin: string
): Promise<{ valid: boolean; error?: string }> {
  if (!/^\d{4}$/.test(pin)) return { valid: false, error: 'Ingresá los 4 dígitos del PIN.' };
  if (!supabase) return { valid: false, error: 'El control parental requiere una cuenta conectada.' };
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return { valid: false, error: 'Iniciá sesión para verificar tu PIN parental.' };
  }
  const { data: hasPin, error: hasPinError } = await supabase.rpc('has_parental_pin');
  if (hasPinError) {
    return { valid: false, error: 'El control parental requiere aplicar la actualización de seguridad del servidor.' };
  }
  if (hasPin !== true) {
    return { valid: false, error: 'Primero configurá tu PIN en Configuración > Privacidad.' };
  }
  const { data, error } = await supabase.rpc('verify_parental_pin', { p_pin: pin });
  if (error) return { valid: false, error: 'No se pudo verificar el PIN con el servidor.' };
  return { valid: data === true };
}

export async function setParentalLockEnabledSupabase(
  enabled: boolean,
  pin = ''
): Promise<{ error?: string }> {
  if (!supabase) return { error: 'No se pudo conectar con el servidor de protección parental.' };
  if (!enabled && !/^\d{4}$/.test(pin)) {
    return { error: 'Ingresá tu PIN actual de 4 dígitos para desactivar la protección.' };
  }
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return { error: 'Iniciá sesión para modificar el control parental.' };
  }
  const { data, error } = await supabase.rpc('set_parental_lock_enabled', {
    p_enabled: enabled,
    p_pin: enabled ? null : pin,
  });
  if (error) return { error: 'No se pudo actualizar el control parental. Verificá que la migración de seguridad esté aplicada.' };
  return data === true ? {} : { error: 'El PIN es incorrecto, no está configurado o el acceso está temporalmente bloqueado.' };
}

export async function setParentalPinSupabase(pin: string, currentPin = ''): Promise<{ error?: string }> {
  if (!/^\d{4}$/.test(pin)) return { error: 'El PIN debe tener exactamente 4 dígitos numéricos.' };
  if (!supabase) return { error: 'Conectá tu cuenta para guardar un PIN parental seguro.' };
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError || !sessionData.session) {
    return { error: 'Iniciá sesión para configurar tu PIN parental.' };
  }
  const { data, error } = await supabase.rpc('set_parental_pin', {
    p_pin: pin,
    p_current_pin: currentPin || null,
  });
  if (error) return { error: 'No se pudo guardar el PIN de forma segura. Verificá que la migración de seguridad esté aplicada.' };
  return data === true ? {} : { error: 'El PIN actual es incorrecto o el acceso está temporalmente bloqueado.' };
}

export interface PersistedAppState {
  account: AccountState;
  privacy: PrivacyState;
  appearance: AppearanceState;
  controls: ControlsRegionState;
  favorites: Channel[];
  history: WatchHistoryEntry[];
  customChannels: Channel[];
}

const LOCAL_STORAGE_KEY = 'miltvplus_app_state_v3';

function reportSupabaseSyncError(operation: string, error: { message?: string } | null | undefined): void {
  if (error) console.error(`[MILTVPLUS] ${operation}:`, error.message || 'Error desconocido de Supabase');
}

export async function signInWithSupabase(
  email: string,
  password: string
): Promise<{ userId?: string; email?: string; error?: string }> {
  if (!supabase) {
    return {
      error: 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env para iniciar sesión en la nube.',
    };
  }
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: error.message };
  return { userId: data.user?.id, email: data.user?.email };
}

export async function signUpWithSupabase(
  email: string,
  password: string,
  username: string
): Promise<{ userId?: string; email?: string; error?: string; needsConfirmation?: boolean }> {
  if (!supabase) {
    return {
      error: 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env para registrar usuarios.',
    };
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username } },
  });
  if (error) return { error: error.message };

  // Database trigger on_auth_user_created_miltv creates the user row,
  // profile and default settings atomically. Do not duplicate those writes
  // from the client (the users table is intentionally read-only to clients).

  return {
    userId: data.user?.id,
    email: data.user?.email,
    needsConfirmation: !data.session,
  };
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  const { error } = await supabase.auth.signOut();
  if (error) throw error;
  // Do not leave the previous account's cached profile, favorites or settings
  // available on this device after a successful sign-out.
  try {
    window.localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // Storage may be unavailable; the Supabase session is still signed out.
  }
}

export async function updatePasswordSupabase(
  newPassword: string
): Promise<{ error?: string }> {
  if (!supabase) return {};
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) return { error: 'No se pudo comprobar la sesión actual.' };
  if (!sessionData.session) return { error: 'Iniciá sesión para cambiar la contraseña.' };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return error ? { error: error.message } : {};
}

export async function loadPersistedState(
  defaults: PersistedAppState
): Promise<PersistedAppState> {
  let merged = defaults;

  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      const safePrivacy = { ...(parsed.privacy || {}) } as Partial<PrivacyState> & { parentalPin?: string };
      delete safePrivacy.parentalPin;
      merged = {
        account: { ...defaults.account, ...parsed.account },
        privacy: { ...defaults.privacy, ...safePrivacy },
        appearance: { ...defaults.appearance, ...parsed.appearance },
        controls: { ...defaults.controls, ...parsed.controls },
        favorites: Array.isArray(parsed.favorites) ? parsed.favorites : defaults.favorites,
        history: Array.isArray(parsed.history) ? parsed.history : defaults.history,
        customChannels: Array.isArray(parsed.customChannels)
          ? parsed.customChannels
          : defaults.customChannels,
      };
    }
  } catch {
    // Fallback cleanly to defaults
  }

  let hasAuthenticatedSession = false;
  let hasVerifiedServerPreferences = false;

  if (supabase) {
    try {
      const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
      if (sessionError) throw sessionError;
      const user = sessionData.session?.user;
      if (user) {
        hasAuthenticatedSession = true;
        const [profileRes, prefsRes, favRes, histRes, customRes] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
          supabase.from('app_settings').select('user_id,theme,screen_mode,font_size,visual_effects,two_factor_enabled,data_analytics_enabled,parental_lock_enabled,cookies_accepted,remote_navigation_hints,auto_play_on_select,language,country,timezone,updated_at').eq('user_id', user.id).maybeSingle(),
          supabase
            .from('favorites')
            .select('*')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false }),
          supabase
            .from('watch_history')
            .select('*')
            .eq('user_id', user.id)
            .order('watched_at', { ascending: false })
            .limit(30),
          supabase.from('custom_channels').select('*').eq('user_id', user.id),
        ]);

        const queryError = [profileRes.error, prefsRes.error, favRes.error, histRes.error, customRes.error].find(Boolean);
        if (queryError) throw queryError;

        const prof = profileRes.data;
        const prefs = prefsRes.data;
        hasVerifiedServerPreferences = Boolean(prefs);

        merged = {
          account: {
            authUserId: user.id,
            username: prof?.username || user.user_metadata?.username || merged.account.username,
            email: prof?.email || user.email || merged.account.email,
            profiles: Array.isArray(prof?.profiles_json) && prof.profiles_json.length > 0
              ? (prof.profiles_json as UserProfile[])
              : [{ id: 'main', name: prof?.username || 'MILTVPLUS', email: user.email || '' }],
            activeProfileId: prof?.active_profile_id || 'main',
            signedIn: true,
          },
          privacy: prefs
            ? {
                twoFactorEnabled: Boolean(prefs.two_factor_enabled),
                dataAnalyticsEnabled: Boolean(prefs.data_analytics_enabled),
                parentalLockEnabled: Boolean(prefs.parental_lock_enabled),
                cookiesAccepted: Boolean(prefs.cookies_accepted),
              }
            : { ...merged.privacy, parentalLockEnabled: true },
          appearance: prefs
            ? {
                theme: (prefs.theme as AppTheme) || 'azul-neon',
                screenMode: (prefs.screen_mode as ScreenMode) || 'dark',
                fontSize: (prefs.font_size as FontSizeMode) || 'normal',
                visualEffects: Boolean(prefs.visual_effects),
              }
            : merged.appearance,
          controls: prefs
            ? {
                remoteNavigationHints: Boolean(prefs.remote_navigation_hints),
                autoPlayOnSelect: Boolean(prefs.auto_play_on_select),
                language: String(prefs.language || 'Español'),
                country: String(prefs.country || 'Argentina'),
                timezone: String(prefs.timezone || 'America/Argentina/Buenos_Aires'),
              }
            : merged.controls,
          favorites: Array.isArray(favRes.data)
            ? favRes.data.map((row) => ({
                id: String(row.channel_id),
                name: String(row.channel_name),
                streamUrl: String(row.stream_url),
                group: String(row.channel_group || 'En Vivo'),
                country: row.country ? String(row.country) : undefined,
                logoText: row.logo_text ? String(row.logo_text) : undefined,
                logoUrl: row.logo_url ? String(row.logo_url) : undefined,
                logoBg: row.logo_bg ? String(row.logo_bg) : undefined,
                isAdult: Boolean(row.is_adult),
              }))
            : merged.favorites,
          history: Array.isArray(histRes.data)
            ? histRes.data.map((row) => ({
                channelId: String(row.channel_id),
                channelName: String(row.channel_name),
                streamUrl: row.stream_url ? String(row.stream_url) : undefined,
                watchedAt: String(row.watched_at),
              }))
            : merged.history,
          customChannels: Array.isArray(customRes.data)
            ? customRes.data.map((row) => ({
                id: String(row.id),
                name: String(row.name),
                streamUrl: String(row.stream_url),
                group: String(row.channel_group || 'Entretenimiento'),
                country: row.country ? String(row.country) : 'Global',
                isAdult: Boolean(row.is_adult),
                isCustom: true,
              }))
            : merged.customChannels,
        };
      }
    } catch (error) {
      hasVerifiedServerPreferences = false;
      reportSupabaseSyncError('No se pudo cargar el estado de la cuenta', error as { message?: string });
    }
  }

  // Never trust a cached "parental lock disabled" value unless the server
  // returned the authenticated user's current preference successfully.
  if (!hasAuthenticatedSession) {
    merged = {
      ...merged,
      account: { ...defaults.account, signedIn: false },
    };
  }
  if (!hasAuthenticatedSession || !hasVerifiedServerPreferences) {
    merged = {
      ...merged,
      privacy: { ...merged.privacy, parentalLockEnabled: true },
    };
  }

  return merged;
}

export async function savePersistedState(state: PersistedAppState): Promise<void> {
  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }

  if (!supabase) return;

  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;

    const results = await Promise.all([
      supabase.from('profiles').upsert({
        id: userId,
        username: state.account.username,
        email: state.account.email,
        profiles_json: state.account.profiles,
        active_profile_id: state.account.activeProfileId,
        updated_at: new Date().toISOString(),
      }),
      supabase.from('app_settings').upsert({
        user_id: userId,
        theme: state.appearance.theme,
        screen_mode: state.appearance.screenMode,
        font_size: state.appearance.fontSize,
        visual_effects: state.appearance.visualEffects,
        two_factor_enabled: state.privacy.twoFactorEnabled,
        data_analytics_enabled: state.privacy.dataAnalyticsEnabled,
        cookies_accepted: state.privacy.cookiesAccepted,
        remote_navigation_hints: state.controls.remoteNavigationHints,
        auto_play_on_select: state.controls.autoPlayOnSelect,
        language: state.controls.language,
        country: state.controls.country,
        timezone: state.controls.timezone,
        updated_at: new Date().toISOString(),
      }),
    ]);
    results.forEach((result, index) => reportSupabaseSyncError(index === 0 ? 'Sincronización de perfil' : 'Sincronización de preferencias', result.error));
  } catch (error) {
    reportSupabaseSyncError('Sincronización de cuenta', error as { message?: string });
  }
}

export async function syncFavoriteSupabase(
  channel: Channel,
  shouldAdd: boolean
): Promise<void> {
  if (!supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;

    if (shouldAdd) {
      const { error } = await supabase.from('favorites').upsert(
        {
          user_id: userId,
          channel_id: channel.id,
          channel_name: channel.name,
          stream_url: channel.streamUrl,
          channel_group: channel.group,
          country: channel.country ?? null,
          logo_text: channel.logoText ?? null,
          logo_url: channel.logoUrl ?? null,
          logo_bg: channel.logoBg ?? null,
          is_adult: Boolean(channel.isAdult),
        },
        { onConflict: 'user_id,channel_id' }
      );
      reportSupabaseSyncError('Guardar favorito', error);
    } else {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', userId)
        .eq('channel_id', channel.id);
      reportSupabaseSyncError('Quitar favorito', error);
    }
  } catch (error) {
    reportSupabaseSyncError('Sincronización de favoritos', error as { message?: string });
  }
}

export async function recordWatchHistorySupabase(entry: WatchHistoryEntry): Promise<void> {
  if (!supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;

    const { error } = await supabase.from('watch_history').insert({
      user_id: userId,
      channel_id: entry.channelId,
      channel_name: entry.channelName,
      stream_url: entry.streamUrl || '',
      watched_at: entry.watchedAt,
    });
    reportSupabaseSyncError('Guardar historial', error);
  } catch (error) {
    reportSupabaseSyncError('Guardar historial', error as { message?: string });
  }
}

export async function clearHistorySupabase(): Promise<void> {
  if (!supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;
    const { error } = await supabase.from('watch_history').delete().eq('user_id', userId);
    reportSupabaseSyncError('Limpiar historial', error);
  } catch (error) {
    reportSupabaseSyncError('Limpiar historial', error as { message?: string });
  }
}

export async function saveCustomChannelsSupabase(channels: Channel[]): Promise<void> {
  if (!supabase || channels.length === 0) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;
    const { error } = await supabase.from('custom_channels').upsert(
      channels.map((ch) => ({
        id: ch.id,
        user_id: userId,
        name: ch.name,
        stream_url: ch.streamUrl,
        channel_group: ch.group,
        country: ch.country || 'Global',
        is_adult: Boolean(ch.isAdult),
      }))
    );
    reportSupabaseSyncError('Guardar canales personalizados', error);
  } catch (error) {
    reportSupabaseSyncError('Guardar canales personalizados', error as { message?: string });
  }
}

export async function deleteCustomChannelSupabase(channelId: string): Promise<void> {
  if (!supabase) return;
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const userId = sessionData.session?.user?.id;
    if (!userId) return;
    const { error } = await supabase
      .from('custom_channels')
      .delete()
      .eq('user_id', userId)
      .eq('id', channelId);
    reportSupabaseSyncError('Eliminar canal personalizado', error);
  } catch (error) {
    reportSupabaseSyncError('Eliminar canal personalizado', error as { message?: string });
  }
}

