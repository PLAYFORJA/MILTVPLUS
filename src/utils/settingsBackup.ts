import type { AccountState, AppearanceState, ControlsRegionState, PrivacyState } from '../types/tv';
import { resolveCountryCode } from '../data/countries';

export interface SettingsBackupData {
  account: Pick<AccountState, 'username' | 'email' | 'profiles' | 'activeProfileId'>;
  privacy: PrivacyState;
  appearance: AppearanceState;
  controls: ControlsRegionState;
}

interface SettingsBackupEnvelope {
  product: 'MILTVPLUS';
  schemaVersion: 1;
  exportedAt: string;
  settings: unknown;
}

const ALLOWED_LANGUAGES = new Set(['Español', 'English', 'Português']);
const ALLOWED_THEMES = new Set(['azul-neon', 'morado', 'oscuro']);
const ALLOWED_SCREEN_MODES = new Set(['auto', 'light', 'dark']);
const ALLOWED_FONT_SIZES = new Set(['normal', 'large', 'xlarge']);

function asRecord(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error(`La sección ${label} de la copia no es válida.`);
  }
  return value as Record<string, unknown>;
}

function requiredString(value: unknown, label: string, maxLength: number): string {
  if (typeof value !== 'string' || !value.trim() || value.length > maxLength) {
    throw new Error(`El campo ${label} no es válido.`);
  }
  return value.trim();
}

function requiredBoolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') throw new Error(`El campo ${label} no es válido.`);
  return value;
}

function parseProfiles(value: unknown): AccountState['profiles'] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 20) {
    throw new Error('La copia debe contener entre 1 y 20 perfiles.');
  }
  const ids = new Set<string>();
  return value.map((profile, index) => {
    const item = asRecord(profile, `perfil ${index + 1}`);
    const id = requiredString(item.id, 'identificador de perfil', 80);
    const name = requiredString(item.name, 'nombre de perfil', 60);
    if (typeof item.email !== 'string' || item.email.length > 254) {
      throw new Error('El correo de un perfil no es válido.');
    }
    if (item.isKids !== undefined && typeof item.isKids !== 'boolean') {
      throw new Error('El control infantil de un perfil no es válido.');
    }
    if (ids.has(id)) throw new Error('La copia contiene identificadores de perfil duplicados.');
    ids.add(id);
    return { id, name, email: item.email.trim(), isKids: item.isKids === true };
  });
}

function isValidTimeZone(value: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: value }).format(0);
    return true;
  } catch {
    return false;
  }
}

/** Parse a portable settings backup while discarding every field outside the allow-list. */
export function parseSettingsBackup(value: unknown): SettingsBackupData {
  const envelope = asRecord(value, 'principal') as unknown as Partial<SettingsBackupEnvelope>;
  if (
    envelope.product !== 'MILTVPLUS' ||
    envelope.schemaVersion !== 1 ||
    typeof envelope.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(envelope.exportedAt))
  ) {
    throw new Error('El archivo no es una copia compatible de MILTVPLUS.');
  }

  const settings = asRecord(envelope.settings, 'ajustes');
  const account = asRecord(settings.account, 'cuenta');
  const privacy = asRecord(settings.privacy, 'privacidad');
  const appearance = asRecord(settings.appearance, 'apariencia');
  const controls = asRecord(settings.controls, 'región y controles');

  const profiles = parseProfiles(account.profiles);
  const activeProfileId = requiredString(account.activeProfileId, 'perfil activo', 80);
  if (!profiles.some((profile) => profile.id === activeProfileId)) {
    throw new Error('El perfil activo no existe dentro de la copia.');
  }
  const username = requiredString(account.username, 'nombre de usuario', 60);
  if (typeof account.email !== 'string' || account.email.length > 254) {
    throw new Error('El correo de la cuenta no es válido.');
  }

  const theme = requiredString(appearance.theme, 'tema', 32);
  const screenMode = requiredString(appearance.screenMode, 'modo de pantalla', 16);
  const fontSize = requiredString(appearance.fontSize, 'tamaño de letra', 16);
  if (!ALLOWED_THEMES.has(theme) || !ALLOWED_SCREEN_MODES.has(screenMode) || !ALLOWED_FONT_SIZES.has(fontSize)) {
    throw new Error('La configuración visual contiene valores no permitidos.');
  }

  const language = requiredString(controls.language, 'idioma', 24);
  const country = requiredString(controls.country, 'país', 80);
  const timezone = requiredString(controls.timezone, 'zona horaria', 80);
  if (!ALLOWED_LANGUAGES.has(language)) throw new Error('El idioma de la copia no está admitido.');
  if (country !== 'Todos los países' && !resolveCountryCode(country)) {
    throw new Error('El país de la copia no es válido.');
  }
  if (!isValidTimeZone(timezone)) throw new Error('La zona horaria de la copia no está admitida.');

  return {
    account: { username, email: account.email.trim(), profiles, activeProfileId },
    privacy: {
      twoFactorEnabled: requiredBoolean(privacy.twoFactorEnabled, 'MFA'),
      dataAnalyticsEnabled: requiredBoolean(privacy.dataAnalyticsEnabled, 'analítica'),
      parentalLockEnabled: requiredBoolean(privacy.parentalLockEnabled, 'control parental'),
      cookiesAccepted: requiredBoolean(privacy.cookiesAccepted, 'cookies'),
    },
    appearance: {
      theme: theme as AppearanceState['theme'],
      screenMode: screenMode as AppearanceState['screenMode'],
      fontSize: fontSize as AppearanceState['fontSize'],
      visualEffects: requiredBoolean(appearance.visualEffects, 'efectos visuales'),
    },
    controls: {
      remoteNavigationHints: requiredBoolean(controls.remoteNavigationHints, 'ayudas de navegación'),
      autoPlayOnSelect: requiredBoolean(controls.autoPlayOnSelect, 'reproducción automática'),
      language,
      country,
      timezone,
    },
  };
}
