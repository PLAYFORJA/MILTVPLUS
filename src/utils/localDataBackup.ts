import type {
  AppearanceState,
  Channel,
  CineItem,
  CineWatchProvider,
  ControlsRegionState,
  PrivacyState,
  WatchHistoryEntry,
} from '../types/tv';
import {
  normalizePlaybackPreferences,
  type PlaybackPreferences,
} from './playbackPreferences';

export interface LocalDataBackupPayload {
  preferences: {
    privacy: PrivacyState;
    appearance: AppearanceState;
    controls: ControlsRegionState;
    playback: PlaybackPreferences;
  };
  favorites: Channel[];
  customChannels: Channel[];
  watchHistory: WatchHistoryEntry[];
}

export const MAX_LOCAL_DATA_BACKUP_FILE_BYTES = 25 * 1024 * 1024;
const MAX_BACKUP_ENTRIES = 10000;
const MAX_CHANNEL_FALLBACKS = 16;

const CINE_ART_THEMES = new Set<CineItem['artTheme']>([
  'future', 'action', 'space', 'cyber', 'kingdom', 'eclipse', 'comedy', 'doc',
]);
const CINE_QUALITY_BADGES = new Set<CineItem['qualityBadge']>([
  '4K', 'HD', 'TMDB', 'APPLE TV', 'TVMAZE',
]);

function isCineQualityBadge(value: unknown): value is CineItem['qualityBadge'] {
  return typeof value === 'string'
    && CINE_QUALITY_BADGES.has(value as CineItem['qualityBadge']);
}

function isCineArtTheme(value: unknown): value is CineItem['artTheme'] {
  return typeof value === 'string'
    && CINE_ART_THEMES.has(value as CineItem['artTheme']);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isHttpUrl(value: unknown): value is string {
  if (!isString(value) || value.length === 0 || value.length > 8192) return false;
  try {
    const url = new URL(value);
    return (url.protocol === 'https:' || url.protocol === 'http:')
      && Boolean(url.hostname)
      && !url.username
      && !url.password;
  } catch {
    return false;
  }
}

function requiredText(
  record: Record<string, unknown>,
  key: string,
  maxLength: number,
  allowEmpty = false,
): string {
  const value = record[key];
  if (
    !isString(value)
    || value.length > maxLength
    || (!allowEmpty && value.trim().length === 0)
  ) {
    throw new Error('Campo de texto inválido: ' + key + '.');
  }
  return value;
}

function optionalText(
  record: Record<string, unknown>,
  key: string,
  maxLength: number,
): string | undefined {
  const value = record[key];
  if (value === undefined || value === null) return undefined;
  if (!isString(value) || value.length > maxLength) {
    throw new Error('Campo opcional inválido: ' + key + '.');
  }
  return value;
}

function optionalBoolean(
  record: Record<string, unknown>,
  key: string,
): boolean | undefined {
  const value = record[key];
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'boolean') throw new Error('Campo booleano inválido: ' + key + '.');
  return value;
}

function optionalHttpUrl(
  record: Record<string, unknown>,
  key: string,
): string | undefined {
  const value = record[key];
  if (value === undefined || value === null || value === '') return undefined;
  if (!isHttpUrl(value)) throw new Error('URL no segura en el campo ' + key + '.');
  return value;
}

function readStringArray(
  value: unknown,
  label: string,
  maxItems: number,
  maxLength: number,
): string[] {
  if (!Array.isArray(value) || value.length > maxItems) {
    throw new Error('Lista inválida: ' + label + '.');
  }
  return value.map((entry) => {
    if (!isString(entry) || entry.length > maxLength) {
      throw new Error('Elemento inválido en la lista ' + label + '.');
    }
    return entry;
  });
}

function requireRecord(value: unknown, label: string): Record<string, unknown> {
  if (!isRecord(value)) throw new Error('El respaldo no contiene una sección válida: ' + label + '.');
  return value;
}

function normalizeCineWatchProvider(value: unknown): CineWatchProvider {
  const record = requireRecord(value, 'proveedor de ficha');
  const provider: CineWatchProvider = {
    name: requiredText(record, 'name', 160),
    type: requiredText(record, 'type', 80),
  };
  const logoUrl = optionalHttpUrl(record, 'logoUrl');
  const url = optionalHttpUrl(record, 'url');
  if (logoUrl) provider.logoUrl = logoUrl;
  if (url) provider.url = url;
  return provider;
}

function normalizeCineItem(value: unknown): CineItem {
  const record = requireRecord(value, 'ficha de Cine');
  const kind = record.kind;
  const qualityBadge = record.qualityBadge;
  const artTheme = record.artTheme;
  const provider = record.provider;
  const mediaType = record.mediaType;
  const streamUrl = requiredText(record, 'streamUrl', 8192, true);
  const trailerUrl = requiredText(record, 'trailerUrl', 8192, true);
  const gradient = requiredText(record, 'gradient', 256);
  if (
    (kind !== 'Película' && kind !== 'Serie')
    || !isCineQualityBadge(qualityBadge)
    || !isCineArtTheme(artTheme)
    || (provider !== undefined && provider !== 'tmdb' && provider !== 'itunes' && provider !== 'tvmaze')
    || (mediaType !== undefined && mediaType !== 'movie' && mediaType !== 'tv')
    || (streamUrl !== '' && !isHttpUrl(streamUrl))
    || (trailerUrl !== '' && !isHttpUrl(trailerUrl))
    || !/^(linear|radial)-gradient\([#a-z0-9\s.,%()+\/-]+\)$/i.test(gradient)
  ) {
    throw new Error('La ficha de Cine del respaldo no es válida.');
  }

  const item: CineItem = {
    id: requiredText(record, 'id', 256),
    title: requiredText(record, 'title', 240),
    kind,
    year: requiredText(record, 'year', 48, true),
    genre: requiredText(record, 'genre', 160, true),
    categories: readStringArray(record.categories, 'categorías de Cine', 60, 100),
    duration: requiredText(record, 'duration', 100, true),
    ageRating: requiredText(record, 'ageRating', 100, true),
    qualityBadge,
    techTags: readStringArray(record.techTags, 'etiquetas técnicas', 60, 80),
    cast: readStringArray(record.cast, 'reparto', 100, 160),
    synopsis: requiredText(record, 'synopsis', 6000, true),
    streamUrl,
    trailerUrl,
    gradient,
    artTheme,
  };

  const tmdbId = record.tmdbId;
  if (tmdbId !== undefined && tmdbId !== null) {
    if (typeof tmdbId !== 'number' || !Number.isSafeInteger(tmdbId) || tmdbId < 0) {
      throw new Error('Identificador TMDB inválido.');
    }
    item.tmdbId = tmdbId;
  }

  const rating = record.rating;
  if (rating !== undefined && rating !== null) {
    if (typeof rating !== 'number' || !Number.isFinite(rating) || rating < 0 || rating > 10) {
      throw new Error('Calificación de Cine inválida.');
    }
    item.rating = rating;
  }

  const externalId = optionalText(record, 'externalId', 256);
  const posterUrl = optionalHttpUrl(record, 'posterUrl');
  const backdropUrl = optionalHttpUrl(record, 'backdropUrl');
  const previewStreamUrl = optionalHttpUrl(record, 'previewStreamUrl');
  const storefrontUrl = optionalHttpUrl(record, 'storefrontUrl');
  const originCountry = optionalText(record, 'originCountry', 100);
  const originCountryCode = optionalText(record, 'originCountryCode', 16);
  const availableCountryCode = optionalText(record, 'availableCountryCode', 16);
  const availableCountryName = optionalText(record, 'availableCountryName', 100);
  const audioInfo = optionalText(record, 'audioInfo', 240);
  const subtitleInfo = optionalText(record, 'subtitleInfo', 240);
  const isAvailableInCountry = optionalBoolean(record, 'isAvailableInCountry');
  const isFeatured = optionalBoolean(record, 'isFeatured');
  const isAdult = optionalBoolean(record, 'isAdult');

  if (externalId !== undefined) item.externalId = externalId;
  if (posterUrl) item.posterUrl = posterUrl;
  if (backdropUrl) item.backdropUrl = backdropUrl;
  if (previewStreamUrl) item.previewStreamUrl = previewStreamUrl;
  if (storefrontUrl) item.storefrontUrl = storefrontUrl;
  if (originCountry !== undefined) item.originCountry = originCountry;
  if (originCountryCode !== undefined) item.originCountryCode = originCountryCode;
  if (availableCountryCode !== undefined) item.availableCountryCode = availableCountryCode;
  if (availableCountryName !== undefined) item.availableCountryName = availableCountryName;
  if (audioInfo !== undefined) item.audioInfo = audioInfo;
  if (subtitleInfo !== undefined) item.subtitleInfo = subtitleInfo;
  if (isAvailableInCountry !== undefined) item.isAvailableInCountry = isAvailableInCountry;
  if (isFeatured !== undefined) item.isFeatured = isFeatured;
  if (isAdult !== undefined) item.isAdult = isAdult;
  if (provider !== undefined) item.provider = provider;
  if (mediaType !== undefined) item.mediaType = mediaType;

  const youtubeKey = record.youtubeKey;
  if (youtubeKey === null) {
    item.youtubeKey = null;
  } else if (youtubeKey !== undefined) {
    if (!isString(youtubeKey) || !/^[a-z0-9_-]{1,128}$/i.test(youtubeKey)) {
      throw new Error('Identificador de tráiler inválido.');
    }
    item.youtubeKey = youtubeKey;
  }

  if (record.watchProviders !== undefined && record.watchProviders !== null) {
    if (!Array.isArray(record.watchProviders) || record.watchProviders.length > 80) {
      throw new Error('La lista de proveedores de Cine no es válida.');
    }
    item.watchProviders = record.watchProviders.map(normalizeCineWatchProvider);
  }

  return item;
}

function normalizeChannel(value: unknown): Channel {
  const record = requireRecord(value, 'canal');
  const cineItem = record.cineItem === undefined || record.cineItem === null
    ? undefined
    : normalizeCineItem(record.cineItem);
  const streamUrl = requiredText(record, 'streamUrl', 8192, true);
  if (!isHttpUrl(streamUrl) && !(streamUrl === '' && cineItem)) {
    throw new Error('El canal no tiene una URL de reproducción válida.');
  }

  const channel: Channel = {
    id: requiredText(record, 'id', 256),
    name: requiredText(record, 'name', 240),
    streamUrl,
    group: requiredText(record, 'group', 256, true),
  };

  if (record.fallbackUrls !== undefined && record.fallbackUrls !== null) {
    if (!Array.isArray(record.fallbackUrls) || record.fallbackUrls.length > MAX_CHANNEL_FALLBACKS
      || !record.fallbackUrls.every(isHttpUrl)) {
      throw new Error('Las URL alternativas del canal no son válidas.');
    }
    channel.fallbackUrls = [...record.fallbackUrls];
  }

  const country = optionalText(record, 'country', 100);
  const countryCode = optionalText(record, 'countryCode', 16);
  const tvgId = optionalText(record, 'tvgId', 240);
  const tvgName = optionalText(record, 'tvgName', 240);
  const epgUrl = optionalHttpUrl(record, 'epgUrl');
  const logoUrl = optionalHttpUrl(record, 'logoUrl');
  const logoText = optionalText(record, 'logoText', 48);
  const logoBg = optionalText(record, 'logoBg', 120);
  const description = optionalText(record, 'description', 2000);
  const tier = record.tier;
  const isAdult = optionalBoolean(record, 'isAdult');
  const isCustom = optionalBoolean(record, 'isCustom');

  if (logoBg !== undefined && !/^[#a-z0-9\s.,%()+\/-]+$/i.test(logoBg)) {
    throw new Error('El color de fondo del canal no es válido.');
  }
  if (tier !== undefined && tier !== null && tier !== 'public' && tier !== 'premium') {
    throw new Error('El nivel de acceso del canal no es válido.');
  }

  if (country !== undefined) channel.country = country;
  if (countryCode !== undefined) channel.countryCode = countryCode;
  if (tvgId !== undefined) channel.tvgId = tvgId;
  if (tvgName !== undefined) channel.tvgName = tvgName;
  if (epgUrl) channel.epgUrl = epgUrl;
  if (logoUrl) channel.logoUrl = logoUrl;
  if (logoText !== undefined) channel.logoText = logoText;
  if (logoBg !== undefined) channel.logoBg = logoBg;
  if (description !== undefined) channel.description = description;
  if (tier !== undefined && tier !== null) channel.tier = tier;
  if (isAdult !== undefined) channel.isAdult = isAdult;
  if (isCustom !== undefined) channel.isCustom = isCustom;
  if (cineItem) channel.cineItem = cineItem;

  return channel;
}

function normalizeHistoryEntry(value: unknown): WatchHistoryEntry {
  const record = requireRecord(value, 'historial');
  const watchedAt = requiredText(record, 'watchedAt', 64);
  if (!Number.isFinite(Date.parse(watchedAt))) {
    throw new Error('La fecha del historial no es válida.');
  }
  const entry: WatchHistoryEntry = {
    channelId: requiredText(record, 'channelId', 256),
    channelName: requiredText(record, 'channelName', 240),
    watchedAt,
  };
  const streamUrl = optionalHttpUrl(record, 'streamUrl');
  const countryCode = optionalText(record, 'countryCode', 16);
  const category = optionalText(record, 'category', 120);
  const posterUrl = optionalHttpUrl(record, 'posterUrl');
  if (streamUrl) entry.streamUrl = streamUrl;
  if (countryCode !== undefined) entry.countryCode = countryCode;
  if (category !== undefined) entry.category = category;
  if (posterUrl) entry.posterUrl = posterUrl;
  return entry;
}

/**
 * Validate a local-device export before any application state is replaced.
 * Unknown fields are discarded and the parental PIN is never read or returned.
 * Cine favorites may have an empty streamUrl because their playable/catalog
 * metadata is carried by a validated CineItem instead.
 */
export function parseLocalDataBackup(value: unknown): LocalDataBackupPayload {
  const root = requireRecord(value, 'archivo');
  if (root.product !== 'MILTVPLUS' || root.schemaVersion !== 1 || root.exportType !== 'local-device-data') {
    throw new Error('El archivo no es un respaldo MILTVPLUS compatible (versión 1).');
  }

  const preferences = requireRecord(root.preferences, 'preferencias');
  const privacy = requireRecord(preferences.privacy, 'privacidad');
  const appearance = requireRecord(preferences.appearance, 'apariencia');
  const controls = requireRecord(preferences.controls, 'controles');
  const playback = requireRecord(preferences.playback, 'reproducción');

  if (
    typeof privacy.dataAnalyticsEnabled !== 'boolean'
    || typeof privacy.cookiesAccepted !== 'boolean'
  ) throw new Error('Las preferencias de privacidad del respaldo están incompletas.');

  const themes = new Set(['azul-neon', 'morado', 'oscuro']);
  const screenModes = new Set(['auto', 'light', 'dark']);
  const fontSizes = new Set(['normal', 'large', 'xlarge']);
  if (
    !themes.has(String(appearance.theme))
    || !screenModes.has(String(appearance.screenMode))
    || !fontSizes.has(String(appearance.fontSize))
    || typeof appearance.visualEffects !== 'boolean'
  ) throw new Error('Las preferencias de apariencia del respaldo no son válidas.');

  if (
    typeof controls.remoteNavigationHints !== 'boolean'
    || typeof controls.autoPlayOnSelect !== 'boolean'
    || !isString(controls.language) || controls.language.trim().length === 0 || controls.language.length > 64
    || !isString(controls.country) || controls.country.trim().length === 0 || controls.country.length > 100
    || !isString(controls.timezone) || controls.timezone.trim().length === 0 || controls.timezone.length > 100
  ) throw new Error('Las preferencias de controles y región del respaldo no son válidas.');

  try {
    new Intl.DateTimeFormat('es', { timeZone: controls.timezone }).format(0);
  } catch {
    throw new Error('La zona horaria del respaldo no está reconocida.');
  }

  const favorites = root.favorites;
  const customChannels = root.customChannels;
  const watchHistory = root.watchHistory;
  let normalizedFavorites: Channel[];
  let normalizedCustomChannels: Channel[];
  let normalizedWatchHistory: WatchHistoryEntry[];
  try {
    if (
      !Array.isArray(favorites) || favorites.length > MAX_BACKUP_ENTRIES
      || !Array.isArray(customChannels) || customChannels.length > MAX_BACKUP_ENTRIES
      || !Array.isArray(watchHistory) || watchHistory.length > MAX_BACKUP_ENTRIES
    ) throw new Error('Límite de colecciones excedido.');
    normalizedFavorites = favorites.map(normalizeChannel);
    normalizedCustomChannels = customChannels.map(normalizeChannel);
    normalizedWatchHistory = watchHistory.map(normalizeHistoryEntry);
  } catch {
    throw new Error('El respaldo contiene canales o historial incompletos, inseguros o excede el límite de 10.000 elementos por sección.');
  }

  return {
    preferences: {
      privacy: {
        dataAnalyticsEnabled: privacy.dataAnalyticsEnabled,
        parentalLockEnabled: true,
        cookiesAccepted: privacy.cookiesAccepted,
      },
      appearance: {
        theme: appearance.theme as AppearanceState['theme'],
        screenMode: appearance.screenMode as AppearanceState['screenMode'],
        fontSize: appearance.fontSize as AppearanceState['fontSize'],
        visualEffects: appearance.visualEffects,
      },
      controls: {
        remoteNavigationHints: controls.remoteNavigationHints,
        autoPlayOnSelect: controls.autoPlayOnSelect,
        language: controls.language,
        country: controls.country,
        timezone: controls.timezone,
      },
      playback: normalizePlaybackPreferences(playback),
    },
    favorites: normalizedFavorites,
    customChannels: normalizedCustomChannels,
    watchHistory: normalizedWatchHistory,
  };
}

/** Parse a bounded JSON file before validating its application schema. */
export function parseLocalDataBackupText(text: string): LocalDataBackupPayload {
  if (new TextEncoder().encode(text).byteLength > MAX_LOCAL_DATA_BACKUP_FILE_BYTES) {
    throw new Error('El archivo supera el límite de 25 MB.');
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text) as unknown;
  } catch {
    throw new Error('El archivo seleccionado no contiene un JSON válido.');
  }
  return parseLocalDataBackup(parsed);
}
