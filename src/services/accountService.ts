export interface AccountUser {
  id: string;
  email?: string;
  email_confirmed_at?: string | null;
  user_metadata?: Record<string, unknown>;
}

export interface AccountSession {
  access_token: string;
  refresh_token: string;
  expires_at: number;
  user: AccountUser;
}

export interface TotpFactor {
  id: string;
  factor_type: 'totp' | string;
  status: 'verified' | 'unverified' | string;
  friendly_name?: string;
}

export interface TotpEnrollment {
  id: string;
  totp: {
    qr_code: string;
    secret: string;
    uri: string;
  };
}

export interface AccountServiceConfig {
  url: string;
  publishableKey: string;
}

export interface AccountStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class AccountApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'AccountApiError';
  }
}

const SESSION_KEY = 'miltvplus.auth.session.v1';
const DEFAULT_CONFIG: AccountServiceConfig = {
  url: 'https://hmqaysxtnrtxcgqrbywo.supabase.co',
  publishableKey: 'sb_publishable_r5G7VLVs0zyCBIJaQmv_6g_t7bg-cHa',
};

function getRuntimeConfig(): AccountServiceConfig {
  const env = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env;
  return {
    url: (env?.VITE_SUPABASE_URL || DEFAULT_CONFIG.url).replace(/\/+$/, ''),
    publishableKey: env?.VITE_SUPABASE_PUBLISHABLE_KEY || DEFAULT_CONFIG.publishableKey,
  };
}

function createMemoryStorage(): AccountStorage {
  const values = new Map<string, string>();
  return {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => { values.set(key, value); },
    removeItem: (key) => { values.delete(key); },
  };
}

function getBrowserStorage(): AccountStorage {
  try {
    if (typeof window !== 'undefined' && window.localStorage) return window.localStorage;
  } catch {
    // A restricted WebView may deny localStorage access.
  }
  return createMemoryStorage();
}

function readMessage(payload: unknown, fallback: string): string {
  if (!payload || typeof payload !== 'object') return fallback;
  const row = payload as Record<string, unknown>;
  for (const key of ['message', 'msg', 'error_description', 'error']) {
    const value = row[key];
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return fallback;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  try {
    const part = token.split('.')[1];
    if (!part) return null;
    const normalized = part.replace(/-/g, '+').replace(/_/g, '/');
    const decoded = atob(normalized.padEnd(Math.ceil(normalized.length / 4) * 4, '='));
    return JSON.parse(decoded) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export function getSessionAssuranceLevel(session: Pick<AccountSession, 'access_token'>): 'aal1' | 'aal2' {
  return decodeJwtPayload(session.access_token)?.aal === 'aal2' ? 'aal2' : 'aal1';
}

export function createAccountService(
  config: AccountServiceConfig = getRuntimeConfig(),
  storage: AccountStorage = getBrowserStorage(),
  fetcher: typeof fetch = fetch,
) {
  let pendingMfaSession: AccountSession | null = null;

  function readStoredSession(): AccountSession | null {
    try {
      const raw = storage.getItem(SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<AccountSession>;
      if (
        typeof parsed.access_token !== 'string'
        || typeof parsed.refresh_token !== 'string'
        || typeof parsed.expires_at !== 'number'
        || !isRecord(parsed.user)
        || typeof parsed.user.id !== 'string'
      ) return null;
      return parsed as AccountSession;
    } catch {
      return null;
    }
  }

  function saveSession(session: AccountSession): AccountSession {
    storage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  }

  function clearSession(): void {
    pendingMfaSession = null;
    storage.removeItem(SESSION_KEY);
  }

  function buildSession(payload: unknown): AccountSession {
    if (!isRecord(payload) || typeof payload.access_token !== 'string' || typeof payload.refresh_token !== 'string') {
      throw new Error('El servicio de cuentas no devolvió una sesión válida.');
    }
    const user = isRecord(payload.user) ? payload.user : null;
    if (!user || typeof user.id !== 'string') {
      throw new Error('El servicio de cuentas no devolvió los datos de usuario esperados.');
    }
    const expiresIn = typeof payload.expires_in === 'number' ? payload.expires_in : 3600;
    const expiresAt = typeof payload.expires_at === 'number'
      ? payload.expires_at
      : Math.floor(Date.now() / 1000) + expiresIn;
    return {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
      expires_at: expiresAt,
      user: user as unknown as AccountUser,
    };
  }

  async function request<T>(
    path: string,
    options: {
      method?: string;
      body?: Record<string, unknown>;
      accessToken?: string;
    } = {},
  ): Promise<T> {
    const response = await fetcher(config.url + '/auth/v1' + path, {
      method: options.method || 'GET',
      headers: {
        apikey: config.publishableKey,
        Authorization: 'Bearer ' + (options.accessToken || config.publishableKey),
        'Content-Type': 'application/json',
      },
      ...(options.body ? { body: JSON.stringify(options.body) } : {}),
    });
    const payload = await response.json().catch(() => null) as unknown;
    if (!response.ok) {
      throw new AccountApiError(readMessage(payload, 'No se pudo completar la operación de cuenta.'), response.status);
    }
    return payload as T;
  }

  async function refreshWithToken(refreshToken: string): Promise<AccountSession> {
    const payload = await request<unknown>('/token?grant_type=refresh_token', {
      method: 'POST',
      body: { refresh_token: refreshToken },
    });
    return saveSession(buildSession(payload));
  }

  async function challengeFactor(accessToken: string, factorId: string): Promise<string> {
    const challenge = await request<{ id?: string }>('/factors/' + encodeURIComponent(factorId) + '/challenge', {
      method: 'POST',
      accessToken,
    });
    if (typeof challenge.id !== 'string' || !challenge.id) {
      throw new Error('No se pudo iniciar el desafío del segundo factor.');
    }
    return challenge.id;
  }

  async function verifyFactor(
    accessToken: string,
    factorId: string,
    challengeId: string,
    code: string,
  ): Promise<AccountSession> {
    const payload = await request<unknown>('/factors/' + encodeURIComponent(factorId) + '/verify', {
      method: 'POST',
      accessToken,
      body: { challenge_id: challengeId, code: code.replace(/\s/g, '') },
    });
    return saveSession(buildSession(payload));
  }

  async function listFactors(accessToken?: string): Promise<TotpFactor[]> {
    const session = accessToken ? null : readStoredSession();
    const token = accessToken || session?.access_token;
    if (!token) return [];
    const payload = await request<{ all?: TotpFactor[]; totp?: TotpFactor[] }>('/factors', {
      accessToken: token,
    });
    const factors = Array.isArray(payload.all) ? payload.all : Array.isArray(payload.totp) ? payload.totp : [];
    return factors.filter((factor) => factor.factor_type === 'totp');
  }

  async function signUp(email: string, password: string, displayName: string, redirectTo?: string): Promise<{
    session: AccountSession | null;
    confirmationRequired: boolean;
  }> {
    const callbackUrl = redirectTo || (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined);
    const path = '/signup' + (callbackUrl ? '?redirect_to=' + encodeURIComponent(callbackUrl) : '');
    const payload = await request<unknown>(path, {
      method: 'POST',
      body: {
        email: email.trim().toLowerCase(),
        password,
        data: { display_name: displayName.trim() },
      },
    });
    if (isRecord(payload) && typeof payload.access_token === 'string') {
      const session = saveSession(buildSession(payload));
      return { session, confirmationRequired: false };
    }
    return { session: null, confirmationRequired: true };
  }

  async function signIn(email: string, password: string): Promise<{
    session: AccountSession | null;
    pendingMfa: { factorId: string; challengeId: string } | null;
  }> {
    const payload = await request<unknown>('/token?grant_type=password', {
      method: 'POST',
      body: { email: email.trim().toLowerCase(), password },
    });
    const session = buildSession(payload);
    const factors = await listFactors(session.access_token);
    const verifiedFactor = factors.find((factor) => factor.status === 'verified');
    if (verifiedFactor && getSessionAssuranceLevel(session) !== 'aal2') {
      const challengeId = await challengeFactor(session.access_token, verifiedFactor.id);
      clearSession();
      pendingMfaSession = session;
      return {
        session: null,
        pendingMfa: { factorId: verifiedFactor.id, challengeId },
      };
    }
    pendingMfaSession = null;
    saveSession(session);
    return { session, pendingMfa: null };
  }

  async function verifySignInMfa(factorId: string, challengeId: string, code: string): Promise<AccountSession> {
    if (!pendingMfaSession) throw new Error('La verificación de inicio de sesión venció. Volvé a ingresar tu contraseña.');
    const session = await verifyFactor(pendingMfaSession.access_token, factorId, challengeId, code);
    pendingMfaSession = null;
    if (getSessionAssuranceLevel(session) !== 'aal2') {
      clearSession();
      throw new Error('El proveedor no confirmó el nivel de seguridad AAL2.');
    }
    return session;
  }

  async function requestPasswordRecovery(email: string, redirectTo?: string): Promise<void> {
    const callbackUrl = redirectTo || (typeof window !== 'undefined' ? window.location.origin + window.location.pathname : undefined);
    const path = '/recover' + (callbackUrl ? '?redirect_to=' + encodeURIComponent(callbackUrl) : '');
    await request<unknown>(path, {
      method: 'POST',
      body: { email: email.trim().toLowerCase() },
    });
  }

  async function handleAuthCallback(locationHref?: string): Promise<'recovery' | 'confirmed' | null> {
    if (typeof window === 'undefined' && !locationHref) return null;
    const url = new URL(locationHref || window.location.href);
    const fragment = new URLSearchParams(url.hash.replace(/^#/, ''));
    const type = fragment.get('type') || url.searchParams.get('type');
    const accessToken = fragment.get('access_token');
    const refreshToken = fragment.get('refresh_token');

    if (accessToken && refreshToken) {
      const user = await request<AccountUser>('/user', { accessToken });
      const expiresIn = Number(fragment.get('expires_in') || '3600');
      saveSession({
        access_token: accessToken,
        refresh_token: refreshToken,
        expires_at: Math.floor(Date.now() / 1000) + (Number.isFinite(expiresIn) ? expiresIn : 3600),
        user,
      });
      if (typeof window !== 'undefined') {
        window.history.replaceState({}, document.title, url.pathname + url.search);
      }
      return type === 'recovery' ? 'recovery' : 'confirmed';
    }

    const tokenHash = url.searchParams.get('token_hash');
    if (tokenHash && type) {
      const payload = await request<unknown>('/verify', {
        method: 'POST',
        body: { token_hash: tokenHash, type },
      });
      if (isRecord(payload) && typeof payload.access_token === 'string') {
        saveSession(buildSession(payload));
      }
      if (typeof window !== 'undefined') {
        url.searchParams.delete('token_hash');
        url.searchParams.delete('type');
        window.history.replaceState({}, document.title, url.pathname + url.search);
      }
      return type === 'recovery' ? 'recovery' : 'confirmed';
    }
    return null;
  }

  async function updatePassword(password: string): Promise<AccountSession> {
    const session = readStoredSession();
    if (!session) throw new Error('La sesión de recuperación venció. Solicitá un nuevo correo.');
    const user = await request<AccountUser>('/user', {
      method: 'PUT',
      accessToken: session.access_token,
      body: { password },
    });
    return saveSession({ ...session, user });
  }

  async function updateDisplayName(displayName: string): Promise<AccountSession> {
    const session = readStoredSession();
    if (!session) throw new Error('Iniciá sesión para editar tu perfil.');
    const user = await request<AccountUser>('/user', {
      method: 'PUT',
      accessToken: session.access_token,
      body: { data: { ...(session.user.user_metadata || {}), display_name: displayName.trim() } },
    });
    return saveSession({ ...session, user });
  }

  async function enrollTotp(): Promise<TotpEnrollment> {
    const session = readStoredSession();
    if (!session) throw new Error('Iniciá sesión para activar la verificación en dos pasos.');
    return request<TotpEnrollment>('/factors', {
      method: 'POST',
      accessToken: session.access_token,
      body: { factor_type: 'totp', friendly_name: 'MILTVPLUS' },
    });
  }

  async function verifyTotpEnrollment(factorId: string, code: string): Promise<AccountSession> {
    const session = readStoredSession();
    if (!session) throw new Error('La sesión venció. Volvé a iniciar sesión.');
    const challengeId = await challengeFactor(session.access_token, factorId);
    const verified = await verifyFactor(session.access_token, factorId, challengeId, code);
    if (getSessionAssuranceLevel(verified) !== 'aal2') {
      clearSession();
      throw new Error('El proveedor no confirmó la activación del segundo factor.');
    }
    return verified;
  }

  async function unenrollTotp(factorId: string, code: string): Promise<AccountSession> {
    const session = readStoredSession();
    if (!session) throw new Error('Iniciá sesión para administrar la seguridad de tu cuenta.');
    const challengeId = await challengeFactor(session.access_token, factorId);
    const elevatedSession = await verifyFactor(session.access_token, factorId, challengeId, code);
    if (getSessionAssuranceLevel(elevatedSession) !== 'aal2') {
      throw new Error('Se requiere una sesión AAL2 para quitar el segundo factor.');
    }
    await request<unknown>('/factors/' + encodeURIComponent(factorId), {
      method: 'DELETE',
      accessToken: elevatedSession.access_token,
    });
    return refreshWithToken(elevatedSession.refresh_token);
  }

  async function restoreSession(): Promise<AccountSession | null> {
    const session = readStoredSession();
    if (!session) return null;
    if (session.expires_at <= Math.floor(Date.now() / 1000) + 60) {
      try {
        return await refreshWithToken(session.refresh_token);
      } catch {
        clearSession();
        return null;
      }
    }
    try {
      const user = await request<AccountUser>('/user', { accessToken: session.access_token });
      return saveSession({ ...session, user });
    } catch (error) {
      if (error instanceof AccountApiError && error.status === 401) {
        try {
          return await refreshWithToken(session.refresh_token);
        } catch {
          clearSession();
          return null;
        }
      }
      return session;
    }
  }

  async function signOut(): Promise<void> {
    const session = readStoredSession();
    try {
      if (session) await request<unknown>('/logout', { method: 'POST', accessToken: session.access_token });
    } finally {
      clearSession();
    }
  }

  return {
    isConfigured: Boolean(config.url && config.publishableKey),
    getSession: readStoredSession,
    restoreSession,
    signUp,
    signIn,
    verifySignInMfa,
    requestPasswordRecovery,
    handleAuthCallback,
    updatePassword,
    updateDisplayName,
    listFactors,
    enrollTotp,
    verifyTotpEnrollment,
    unenrollTotp,
    signOut,
  };
}

export const accountService = createAccountService();
