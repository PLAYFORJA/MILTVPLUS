import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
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
import { isValidEmail, isValidFourDigitPin } from '../utils/validation';
import { getNewPasswordPolicyError } from '../utils/passwordPolicy';
import { resolveAuthRedirectUrl } from '../utils/authRedirect';
import { hasVerifiedTotpFactor, shouldDeferPrivateAccountData } from '../utils/mfaSessionGuard';
import { canReuseCachedUserData, getUserScopedStorageKey } from '../utils/userScopedStorage';
import { DEFAULT_PLAYBACK_PREFERENCES, normalizePlaybackPreferences, type PlaybackPreferences } from '../utils/playbackPreferences';
export { DEFAULT_PLAYBACK_PREFERENCES } from '../utils/playbackPreferences';
export type { PlaybackPreferences } from '../utils/playbackPreferences';

function getAuthRedirectUrl(): string {
  const configuredRedirect = import.meta.env.VITE_AUTH_REDIRECT_URL as string | undefined;
  return resolveAuthRedirectUrl(configuredRedirect, window.location.origin);
}

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export const supabase: SupabaseClient | null = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : null;

export async function hasParentalPinSupabase(): Promise<{ configured: boolean; error?: string }> {
  if (!supabase) {
    return { configured: false, error: 'La protección +18 requiere una cuenta conectada.' };
  }
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return {
      configured: false,
      error: error instanceof Error ? error.message : 'No se pudo verificar la seguridad de la sesión.',
    };
  }
  if (!user) return { configured: false, error: 'Iniciá sesión para crear tu PIN personal de acceso +18.' };
  const { data, error } = await supabase.rpc('has_parental_pin');
  if (error) {
    return { configured: false, error: 'No se pudo comprobar el PIN con el servidor. La Zona Privada permanece bloqueada.' };
  }
  return { configured: data === true };
}

export async function verifyParentalPinSupabase(
  pin: string
): Promise<{ valid: boolean; error?: string }> {
  if (!isValidFourDigitPin(pin)) return { valid: false, error: 'Ingresá los 4 dígitos del PIN.' };
  if (!supabase) return { valid: false, error: 'El control parental requiere una cuenta conectada.' };
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { valid: false, error: error instanceof Error ? error.message : 'No se pudo verificar el nivel MFA.' };
  }
  if (!user) return { valid: false, error: 'Iniciá sesión para verificar tu PIN parental.' };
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

export async function setParentalLockEnabledSupabase(enabled: boolean): Promise<{ error?: string }> {
  if (!supabase) return {};
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo verificar la seguridad de la sesión.' };
  }
  if (!user) return { error: 'Iniciá sesión para sincronizar el bloqueo de contenido.' };
  const { data, error } = await supabase.rpc('set_parental_lock_enabled', {
    p_enabled: enabled,
    p_pin: null,
  });
  if (error) return { error: 'No se pudo guardar el bloqueo de contenido en la cuenta.' };
  return data === true ? {} : { error: 'La sesión necesita una verificación de seguridad válida para cambiar esta opción.' };
}

export async function resetParentalPinAfterRecoverySupabase(pin: string): Promise<{ error?: string }> {
  if (!isValidFourDigitPin(pin)) return { error: 'El PIN debe tener exactamente cuatro dígitos.' };
  if (!supabase) return { error: 'La recuperación del PIN requiere una cuenta conectada.' };
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo verificar la seguridad de la sesión.' };
  }
  if (!user) return { error: 'Iniciá sesión para recuperar el PIN.' };
  const { data, error } = await supabase.rpc('reset_parental_pin_after_recovery', { p_pin: pin });
  if (error) return { error: 'No se pudo restablecer el PIN. Verificá la conexión y la migración de seguridad.' };
  return data === true ? {} : { error: 'La sesión no alcanzó el nivel de seguridad necesario para recuperar el PIN.' };
}

export async function setParentalPinSupabase(pin: string, currentPin = ''): Promise<{ error?: string }> {
  if (!isValidFourDigitPin(pin)) return { error: 'El PIN debe tener exactamente 4 dígitos numéricos.' };
  if (!supabase) return { error: 'Conectá tu cuenta para guardar un PIN parental seguro.' };
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo verificar el nivel MFA.' };
  }
  if (!user) return { error: 'Iniciá sesión para configurar tu PIN parental.' };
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
/** Clears app and per-account playback/notification caches; keeps the Supabase Auth session and device identity intact. */
export function resetLocalPersistedState(): void {
  try {
    const prefixes = [LOCAL_STORAGE_KEY, PLAYBACK_STORAGE_KEY, NOTIFICATION_STORAGE_KEY];
    for (let index = window.localStorage.length - 1; index >= 0; index -= 1) {
      const key = window.localStorage.key(index);
      if (key && prefixes.some((prefix) => key === prefix || key.startsWith(`${prefix}:`))) {
        window.localStorage.removeItem(key);
      }
    }
  } catch {
    // Storage may be unavailable; the caller can still reload state from Supabase.
  }
  playbackPrefsCache = null;
  playbackPrefsInFlight = null;
}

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
  const passwordError = getNewPasswordPolicyError(password);
  if (passwordError) return { error: passwordError };
  if (!supabase) {
    return {
      error: 'Configura VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY en .env para registrar usuarios.',
    };
  }
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { username }, emailRedirectTo: getAuthRedirectUrl() },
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

export async function checkSessionAssuranceSupabase(): Promise<{
  signedIn: boolean;
  requiresMfaChallenge: boolean;
  assuranceCheckFailed: boolean;
  userId?: string;
  email?: string;
}> {
  if (!supabase) return { signedIn: false, requiresMfaChallenge: false, assuranceCheckFailed: false };
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) {
    return { signedIn: false, requiresMfaChallenge: false, assuranceCheckFailed: true };
  }
  if (!sessionData.session?.user) {
    return { signedIn: false, requiresMfaChallenge: false, assuranceCheckFailed: false };
  }
  const user = sessionData.session.user;
  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || !assurance) {
    return {
      signedIn: true,
      requiresMfaChallenge: false,
      assuranceCheckFailed: true,
      userId: user.id,
      email: user.email || undefined,
    };
  }
  const requiresMfaChallenge = assurance.currentLevel === 'aal1' && assurance.nextLevel === 'aal2';
  return {
    signedIn: true,
    requiresMfaChallenge,
    assuranceCheckFailed: false,
    userId: user.id,
    email: user.email || undefined,
  };
}

/** Resolve the current account only after Supabase confirms its required assurance level. */
async function getPrivateSessionUserOrThrow(): Promise<User | null> {
  if (!supabase) return null;
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const user = sessionData.session?.user ?? null;
  if (!user) return null;

  const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (assuranceError || !assurance) {
    throw assuranceError || new Error('No se pudo confirmar el nivel MFA de la sesión.');
  }
  if (shouldDeferPrivateAccountData({
    requiresMfaChallenge: assurance.currentLevel === 'aal1' && assurance.nextLevel === 'aal2',
    assuranceCheckFailed: false,
  })) {
    throw new Error('MFA_REQUIRED: verificá el segundo factor antes de acceder a los datos privados de la cuenta.');
  }
  return user;
}

export async function signOutSupabase(): Promise<void> {
  if (!supabase) return;
  try {
    await removeWebPushSubscriptionSupabase();
  } catch {
    // Best-effort cleanup of current browser push endpoint before ending the session.
  }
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

export async function sendPasswordRecoverySupabase(email: string): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase no está configurado.' };
  const normalizedEmail = email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    return { error: 'Ingresá un correo electrónico válido para recuperar la contraseña.' };
  }
  const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, {
    redirectTo: getAuthRedirectUrl(),
  });
  return error ? { error: error.message } : {};
}

export async function updateAccountEmailSupabase(email: string): Promise<{ error?: string; confirmationSent?: boolean }> {
  if (!supabase) return { error: 'Supabase no está configurado.' };
  const normalizedEmail = email.trim().toLowerCase();
  if (!isValidEmail(normalizedEmail)) {
    return { error: 'Ingresá un correo electrónico válido.' };
  }
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo verificar el nivel MFA.' };
  }
  if (!user) return { error: 'Iniciá sesión para cambiar el correo de tu cuenta.' };
  let emailRedirectTo: string;
  try {
    emailRedirectTo = getAuthRedirectUrl();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'Conectá un dominio público para confirmar el cambio de correo.' };
  }
  const { data, error } = await supabase.auth.updateUser(
    { email: normalizedEmail },
    { emailRedirectTo },
  );
  if (error) return { error: error.message };
  return { confirmationSent: data.user?.email !== normalizedEmail };
}

export async function updatePasswordSupabase(
  newPassword: string
): Promise<{ error?: string }> {
  const passwordError = getNewPasswordPolicyError(newPassword);
  if (passwordError) return { error: passwordError };
  if (!supabase) return { error: 'Supabase no está configurado en esta instancia.' };
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo verificar el nivel MFA de la sesión.' };
  }
  if (!user) return { error: 'Iniciá sesión para cambiar la contraseña.' };
  const { error } = await supabase.auth.updateUser({ password: newPassword });
  return error ? { error: error.message } : {};
}

export async function loadPersistedState(
  defaults: PersistedAppState,
  options: { includeCloud?: boolean; strictCloud?: boolean } = {}
): Promise<PersistedAppState> {
  let currentSessionUser: User | null = null;
  let sessionReadError: unknown = null;
  if (supabase) {
    try {
      currentSessionUser = await getPrivateSessionUserOrThrow();
    } catch (error) {
      // A session or assurance read failure means the account identity is not safe to trust.
      currentSessionUser = null;
      sessionReadError = error;
      reportSupabaseSyncError('Comprobar la identidad antes de restaurar datos locales', error as { message?: string });
      if (options.includeCloud !== false && options.strictCloud) throw error;
    }
  }

  let merged = defaults;

  try {
    const raw = window.localStorage.getItem(LOCAL_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PersistedAppState>;
      const safePrivacy = { ...(parsed.privacy || {}) } as Partial<PrivacyState> & { parentalPin?: string };
      delete safePrivacy.parentalPin;
      const canReuse = canReuseCachedUserData(parsed.account?.authUserId, currentSessionUser?.id ?? null, parsed.account?.signedIn === true);
      merged = canReuse
        ? {
            account: { ...defaults.account, ...parsed.account },
            privacy: { ...defaults.privacy, ...safePrivacy },
            appearance: { ...defaults.appearance, ...parsed.appearance },
            controls: { ...defaults.controls, ...parsed.controls },
            favorites: Array.isArray(parsed.favorites) ? parsed.favorites : defaults.favorites,
            history: Array.isArray(parsed.history) ? parsed.history : defaults.history,
            customChannels: Array.isArray(parsed.customChannels)
              ? parsed.customChannels
              : defaults.customChannels,
          }
        : {
            // Keep non-sensitive device presentation controls, but never show
            // another account's profile, favorites, history or private channels.
            account: defaults.account,
            privacy: defaults.privacy,
            appearance: { ...defaults.appearance, ...parsed.appearance },
            controls: { ...defaults.controls, ...parsed.controls },
            favorites: defaults.favorites,
            history: defaults.history,
            customChannels: defaults.customChannels,
          };
    }
  } catch {
    // Fallback cleanly to defaults
  }

  let hasAuthenticatedSession = false;
  let hasVerifiedServerPreferences = false;

  if (supabase && options.includeCloud !== false && !sessionReadError) {
    try {
      const user = currentSessionUser;
      if (user) {
        const { data: assurance, error: assuranceError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
        if (assuranceError || !assurance) {
          throw assuranceError || new Error('No se pudo confirmar el nivel de seguridad MFA de la sesión.');
        }
        if (assurance.currentLevel === 'aal1' && assurance.nextLevel === 'aal2') {
          throw new Error('MFA_REQUIRED: verificá el segundo factor antes de sincronizar los datos de la cuenta.');
        }
        const { data: factorData, error: factorError } = await supabase.auth.mfa.listFactors();
        if (factorError || !factorData) {
          throw factorError || new Error('No se pudo consultar el estado de los factores MFA.');
        }
        const hasVerifiedMfaFactor = hasVerifiedTotpFactor(factorData.totp || []);
        hasAuthenticatedSession = true;
        merged = {
          ...merged,
          account: {
            ...merged.account,
            authUserId: user.id,
            email: user.email || merged.account.email,
            signedIn: true,
          },
        };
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
                twoFactorEnabled: hasVerifiedMfaFactor,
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
      if (options.strictCloud) throw error;
    }
  }

  // Never trust a cached "parental lock disabled" value unless the server
  // returned the authenticated user's current preference successfully.
  if (options.includeCloud !== false && !hasAuthenticatedSession) {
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

export async function savePersistedState(state: PersistedAppState, syncCloud = true): Promise<void> {
  let user: User | null = null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    // Do not overwrite the last verified account cache while MFA is pending or unknown.
    reportSupabaseSyncError('Comprobar MFA antes de guardar datos privados', error as { message?: string });
    return;
  }

  try {
    window.localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }

  if (!supabase || !syncCloud || !user) return;
  const userId = user.id;

  try {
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
    const user = await getPrivateSessionUserOrThrow();
    if (!user) return;
    const userId = user.id;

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
    const user = await getPrivateSessionUserOrThrow();
    if (!user) return;

    const { error } = await supabase.from('watch_history').insert({
      user_id: user.id,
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
    const user = await getPrivateSessionUserOrThrow();
    if (!user) return;
    const { error } = await supabase.from('watch_history').delete().eq('user_id', user.id);
    reportSupabaseSyncError('Limpiar historial', error);
  } catch (error) {
    reportSupabaseSyncError('Limpiar historial', error as { message?: string });
  }
}

export async function saveCustomChannelsSupabase(channels: Channel[]): Promise<void> {
  if (!supabase || channels.length === 0) return;
  try {
    const user = await getPrivateSessionUserOrThrow();
    if (!user) return;
    const { error } = await supabase.from('custom_channels').upsert(
      channels.map((ch) => ({
        id: ch.id,
        user_id: user.id,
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
    const user = await getPrivateSessionUserOrThrow();
    if (!user) return;
    const { error } = await supabase
      .from('custom_channels')
      .delete()
      .eq('user_id', user.id)
      .eq('id', channelId);
    reportSupabaseSyncError('Eliminar canal personalizado', error);
  } catch (error) {
    reportSupabaseSyncError('Eliminar canal personalizado', error as { message?: string });
  }
}

export async function deleteWatchHistoryForChannelSupabase(channelId: string): Promise<void> {
  if (!supabase || !channelId.trim()) return;
  try {
    const user = await getPrivateSessionUserOrThrow();
    if (!user) return;
    const { error } = await supabase
      .from('watch_history')
      .delete()
      .eq('user_id', user.id)
      .eq('channel_id', channelId);
    reportSupabaseSyncError('Eliminar historial del canal', error);
  } catch (error) {
    reportSupabaseSyncError('Eliminar historial del canal', error as { message?: string });
  }
}

export interface NotificationPreferences {
  newReleases: boolean;
  newMovies: boolean;
  newSeries: boolean;
  reminders: boolean;
  appUpdates: boolean;
  accountActivity: boolean;
}

export const DEFAULT_NOTIFICATION_PREFERENCES: NotificationPreferences = {
  newReleases: true,
  newMovies: true,
  newSeries: true,
  reminders: true,
  appUpdates: false,
  accountActivity: true,
};

export interface RegisteredDevice {
  id: string;
  deviceKey: string;
  deviceName: string;
  deviceType: 'desktop' | 'mobile' | 'tablet' | 'tv' | 'unknown';
  platform: string;
  lastSeenAt: string;
  createdAt: string;
  isCurrentDevice: boolean;
}

const PLAYBACK_STORAGE_KEY = 'miltvplus_playback_preferences_v1';
const NOTIFICATION_STORAGE_KEY = 'miltvplus_notification_preferences_v1';
const DEVICE_STORAGE_KEY = 'miltvplus_device_key_v1';

function readLocalPreferences<T>(key: string, defaults: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? { ...defaults, ...(JSON.parse(raw) as Partial<T>) } : defaults;
  } catch {
    return defaults;
  }
}

function writeLocalPreferences<T>(key: string, value: T): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Local storage may be unavailable or full; cloud persistence is still attempted.
  }
}

let playbackPrefsCache: { userId: string | null; expiresAt: number; data: PlaybackPreferences } | null = null;
let playbackPrefsInFlight: { userId: string | null; promise: Promise<PlaybackPreferences> } | null = null;
const PREFS_CACHE_TTL_MS = 60 * 1000;

export async function loadPlaybackPreferencesSupabase(): Promise<PlaybackPreferences> {
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id ?? null;
  const storageKey = getUserScopedStorageKey(PLAYBACK_STORAGE_KEY, userId);
  const local = normalizePlaybackPreferences(
    readLocalPreferences(storageKey, DEFAULT_PLAYBACK_PREFERENCES),
  );

  if (playbackPrefsCache && playbackPrefsCache.userId === userId && playbackPrefsCache.expiresAt > Date.now()) {
    return playbackPrefsCache.data;
  }
  if (playbackPrefsInFlight?.userId === userId) {
    return playbackPrefsInFlight.promise;
  }

  const promise = (async () => {
    if (!supabase || !userId) {
      playbackPrefsCache = { userId, expiresAt: Date.now() + PREFS_CACHE_TTL_MS, data: local };
      return local;
    }

    const { data, error } = await supabase
      .from('app_settings')
      .select('playback_quality,subtitles_enabled,audio_language,playback_speed,subtitle_language')
      .eq('user_id', userId)
      .maybeSingle();
    if (error) {
      reportSupabaseSyncError('Cargar preferencias de reproducción', error);
      playbackPrefsCache = { userId, expiresAt: Date.now() + PREFS_CACHE_TTL_MS, data: local };
      return local;
    }

    const preferences = data
      ? normalizePlaybackPreferences({
          playbackQuality: data.playback_quality,
          subtitlesEnabled: data.subtitles_enabled,
          audioLanguage: data.audio_language,
          subtitleLanguage: data.subtitle_language,
          playbackSpeed: data.playback_speed,
        }, DEFAULT_PLAYBACK_PREFERENCES)
      : local;
    writeLocalPreferences(storageKey, preferences);
    playbackPrefsCache = { userId, expiresAt: Date.now() + PREFS_CACHE_TTL_MS, data: preferences };
    return preferences;
  })();

  playbackPrefsInFlight = { userId, promise };
  try {
    return await promise;
  } finally {
    if (playbackPrefsInFlight?.promise === promise) playbackPrefsInFlight = null;
  }
}

export async function savePlaybackPreferencesSupabase(
  preferences: PlaybackPreferences
): Promise<{ synced: boolean }> {
  const normalized = normalizePlaybackPreferences(preferences);
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id ?? null;
  const storageKey = getUserScopedStorageKey(PLAYBACK_STORAGE_KEY, userId);
  writeLocalPreferences(storageKey, normalized);
  playbackPrefsCache = { userId, expiresAt: Date.now() + PREFS_CACHE_TTL_MS, data: normalized };
  if (!supabase || !userId) return { synced: false };

  const { error } = await supabase.from('app_settings').upsert({
    user_id: userId,
    playback_quality: normalized.playbackQuality,
    subtitles_enabled: normalized.subtitlesEnabled,
    audio_language: normalized.audioLanguage,
    subtitle_language: normalized.subtitleLanguage,
    playback_speed: normalized.playbackSpeed,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
  return { synced: true };
}

export async function loadNotificationPreferencesSupabase(): Promise<NotificationPreferences> {
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id ?? null;
  const storageKey = getUserScopedStorageKey(NOTIFICATION_STORAGE_KEY, userId);
  const local = readLocalPreferences(storageKey, DEFAULT_NOTIFICATION_PREFERENCES);
  if (!supabase || !userId) return local;

  const { data, error } = await supabase
    .from('notification_preferences')
    .select('new_releases,new_movies,new_series,reminders,app_updates,account_activity')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) {
    reportSupabaseSyncError('Cargar preferencias de notificación', error);
    return local;
  }
  // Keep this account's local settings when its cloud row has not been created
  // yet; user-scoped keys prevent another account's settings from leaking in.
  if (!data) return local;

  const preferences: NotificationPreferences = {
    newReleases: Boolean(data.new_releases),
    newMovies: Boolean(data.new_movies),
    newSeries: Boolean(data.new_series),
    reminders: Boolean(data.reminders),
    appUpdates: Boolean(data.app_updates),
    accountActivity: Boolean(data.account_activity),
  };
  writeLocalPreferences(storageKey, preferences);
  return preferences;
}

export async function saveNotificationPreferencesSupabase(
  preferences: NotificationPreferences
): Promise<{ synced: boolean }> {
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id ?? null;
  const storageKey = getUserScopedStorageKey(NOTIFICATION_STORAGE_KEY, userId);
  writeLocalPreferences(storageKey, preferences);
  if (!supabase || !userId) return { synced: false };

  const { error } = await supabase.from('notification_preferences').upsert({
    user_id: userId,
    new_releases: preferences.newReleases,
    new_movies: preferences.newMovies,
    new_series: preferences.newSeries,
    reminders: preferences.reminders,
    app_updates: preferences.appUpdates,
    account_activity: preferences.accountActivity,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id' });
  if (error) throw error;
  return { synced: true };
}

function decodeVapidPublicKey(value: string): Uint8Array<ArrayBuffer> {
  const padding = '='.repeat((4 - (value.length % 4)) % 4);
  const base64 = (value + padding).replace(/-/g, '+').replace(/_/g, '/');
  const raw = window.atob(base64);
  const buffer = new ArrayBuffer(raw.length);
  const output = new Uint8Array(buffer);
  for (let index = 0; index < raw.length; index += 1) output[index] = raw.charCodeAt(index);
  return output;
}

export async function registerWebPushSubscriptionSupabase(vapidPublicKey: string): Promise<void> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  if (!window.isSecureContext || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) {
    throw new Error('Este navegador o dispositivo no admite notificaciones web push seguras.');
  }
  if (!vapidPublicKey.trim()) throw new Error('Falta configurar la clave pública VAPID de MILTVPLUS.');
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id;
  if (!userId) throw new Error('Iniciá sesión para registrar las notificaciones en tu cuenta.');

  const registration = await navigator.serviceWorker.ready;
  let subscription = await registration.pushManager.getSubscription();
  if (!subscription) {
    subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeVapidPublicKey(vapidPublicKey),
    });
  }
  const payload = subscription.toJSON();
  const endpoint = payload.endpoint || subscription.endpoint;
  const p256dh = payload.keys?.p256dh;
  const auth = payload.keys?.auth;
  if (!endpoint || !p256dh || !auth) {
    await subscription.unsubscribe();
    throw new Error('El navegador devolvió una suscripción push incompleta.');
  }

  const { error } = await supabase.from('push_subscriptions').upsert({
    user_id: userId,
    endpoint,
    p256dh,
    auth,
    expiration_time: subscription.expirationTime ? new Date(subscription.expirationTime).toISOString() : null,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,endpoint' });
  if (error) throw error;
}

export async function isCurrentWebPushSubscriptionRegisteredSupabase(): Promise<boolean> {
  if (!supabase || !('serviceWorker' in navigator)) return false;
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id;
  if (!userId) return false;

  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return false;

  const { data, error } = await supabase
    .from('push_subscriptions')
    .select('id')
    .eq('user_id', userId)
    .eq('endpoint', subscription.endpoint)
    .maybeSingle();
  if (error) throw error;
  return Boolean(data?.id);
}

export async function removeWebPushSubscriptionSupabase(): Promise<void> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession();
  if (sessionError) throw sessionError;
  const userId = sessionData.session?.user?.id ?? null;
  if (!('serviceWorker' in navigator)) return;
  const registration = await navigator.serviceWorker.getRegistration();
  const subscription = await registration?.pushManager.getSubscription();
  if (!subscription) return;

  // Attempt both cleanup paths: a browser API failure must not prevent the
  // server-side endpoint from being removed, and an AAL2 RLS failure must not
  // leave this browser subscribed after sign-out.
  let unsubscribeResult = false;
  let unsubscribeError: unknown = null;
  try {
    unsubscribeResult = await subscription.unsubscribe();
  } catch (error) {
    unsubscribeError = error;
  }

  if (!userId) {
    if (unsubscribeError || !unsubscribeResult) {
      throw new Error('No hay una sesión activa y el navegador no confirmó la cancelación de la suscripción.');
    }
    return;
  }

  const { error: deleteError } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('endpoint', subscription.endpoint);
  if (deleteError) {
    throw new Error(unsubscribeResult
      ? 'La suscripción local se canceló, pero no se pudo eliminar el registro remoto. Volvé a iniciar sesión con MFA para completar la limpieza.'
      : 'No se pudo cancelar la suscripción local ni eliminar su registro remoto.');
  }
  if (unsubscribeError || !unsubscribeResult) {
    throw new Error('El registro remoto se eliminó, pero el navegador no confirmó la cancelación local.');
  }
}

function getCurrentDeviceIdentity(): {
  deviceKey: string;
  deviceName: string;
  deviceType: RegisteredDevice['deviceType'];
  platform: string;
} {
  let deviceKey = '';
  try {
    deviceKey = window.localStorage.getItem(DEVICE_STORAGE_KEY) || '';
    if (!deviceKey) {
      deviceKey = typeof window.crypto?.randomUUID === 'function'
        ? window.crypto.randomUUID()
        : Array.from(window.crypto.getRandomValues(new Uint8Array(16)))
            .map((value) => value.toString(16).padStart(2, '0')).join('');
      window.localStorage.setItem(DEVICE_STORAGE_KEY, deviceKey);
    }
  } catch {
    deviceKey = Array.from(window.crypto.getRandomValues(new Uint8Array(16)))
      .map((value) => value.toString(16).padStart(2, '0')).join('');
  }

  const userAgent = window.navigator.userAgent || 'Navegador web';
  const isTv = /Android TV|GoogleTV|SmartTV|SMART-TV|Tizen|webOS|BRAVIA|AFT[A-Z0-9]*/i.test(userAgent);
  const isTablet = /iPad|Tablet/i.test(userAgent);
  const isMobile = !isTablet && /Android|iPhone|iPod|Mobile/i.test(userAgent);
  const deviceType: RegisteredDevice['deviceType'] = isTv
    ? 'tv'
    : isTablet
      ? 'tablet'
      : isMobile
        ? 'mobile'
        : /Windows|Macintosh|Linux|X11/i.test(userAgent)
          ? 'desktop'
          : 'unknown';
  const deviceName = deviceType === 'tv'
    ? 'Smart TV / TV Box'
    : deviceType === 'tablet'
      ? 'Tablet'
      : deviceType === 'mobile'
        ? 'Móvil'
        : deviceType === 'desktop'
          ? 'Computadora'
          : 'Dispositivo';
  return {
    deviceKey,
    deviceName,
    deviceType,
    platform: userAgent.slice(0, 120),
  };
}

export async function loadAndRegisterCurrentDeviceSupabase(): Promise<RegisteredDevice[]> {
  if (!supabase) return [];
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id;
  if (!userId) return [];

  const identity = getCurrentDeviceIdentity();
  const { error: upsertError } = await supabase.from('user_devices').upsert({
    user_id: userId,
    device_key: identity.deviceKey,
    device_name: identity.deviceName,
    device_type: identity.deviceType,
    platform: identity.platform,
    last_seen_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  }, { onConflict: 'user_id,device_key' });
  if (upsertError) throw upsertError;

  const { data, error } = await supabase
    .from('user_devices')
    .select('id,device_key,device_name,device_type,platform,last_seen_at,created_at')
    .eq('user_id', userId)
    .order('last_seen_at', { ascending: false });
  if (error) throw error;
  return (data || []).map((device) => ({
    id: String(device.id),
    deviceKey: String(device.device_key),
    deviceName: String(device.device_name),
    deviceType: device.device_type as RegisteredDevice['deviceType'],
    platform: String(device.platform),
    lastSeenAt: String(device.last_seen_at),
    createdAt: String(device.created_at),
    isCurrentDevice: String(device.device_key) === identity.deviceKey,
  }));
}

export async function removeRegisteredDeviceSupabase(deviceId: string): Promise<void> {
  if (!supabase) throw new Error('Supabase no está configurado.');
  const user = await getPrivateSessionUserOrThrow();
  const userId = user?.id;
  if (!userId) throw new Error('Iniciá sesión para administrar tus dispositivos.');
  const { error } = await supabase
    .from('user_devices')
    .delete()
    .eq('id', deviceId)
    .eq('user_id', userId);
  if (error) throw error;
}

export async function revokeOtherSessionsSupabase(): Promise<{ error?: string }> {
  if (!supabase) return { error: 'Supabase no está configurado.' };
  let user: User | null;
  try {
    user = await getPrivateSessionUserOrThrow();
  } catch (error) {
    return { error: error instanceof Error ? error.message : 'No se pudo verificar el nivel MFA.' };
  }
  const userId = user?.id;
  if (!userId) return { error: 'Iniciá sesión para cerrar sesiones activas en otros equipos.' };

  const { error: signOutOthersError } = await supabase.auth.signOut({ scope: 'others' });
  if (signOutOthersError) {
    return { error: signOutOthersError.message || 'No se pudieron cerrar las otras sesiones.' };
  }

  const currentIdentity = getCurrentDeviceIdentity();
  const { error: cleanupError } = await supabase
    .from('user_devices')
    .delete()
    .eq('user_id', userId)
    .neq('device_key', currentIdentity.deviceKey);
  if (cleanupError) {
    reportSupabaseSyncError('Limpiar registros de otros dispositivos tras revocación', cleanupError);
  }

  return {};
}
