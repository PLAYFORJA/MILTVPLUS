import { getCountryName, resolveCountryCode } from '../data/countries';
import { Channel } from '../types/tv';

export type LiveTvPillId =
  | 'Todos'
  | 'Mundo'
  | 'Noticias'
  | 'Cultura'
  | 'Entretenimiento'
  | 'Documentales'
  | 'Comedia'
  | 'Cocina'
  | 'Viajes'
  | 'Ciencia'
  | 'Educación'
  | 'Negocios'
  | 'Clima'
  | 'TV clásica'
  | 'Autos'
  | 'Cargar listas M3U';

export interface LiveTvPillOption {
  id: LiveTvPillId;
  label: string;
  playlistId?: string;
}

export type ChannelAccessFilter = 'all' | 'public' | 'premium';

// Strict Live TV categories: all pills filter within the globally selected country.
export const LIVE_TV_PILL_FILTERS: LiveTvPillOption[] = [
  { id: 'Todos', label: 'Todos' },
  { id: 'Mundo', label: 'Free-TV', playlistId: 'free-tv' },
  { id: 'Noticias', label: 'Noticias', playlistId: 'news' },
  { id: 'Cultura', label: 'Cultura', playlistId: 'culture' },
  { id: 'Entretenimiento', label: 'Entretenimiento', playlistId: 'entertainment' },
  { id: 'Documentales', label: 'Documentales', playlistId: 'documentary' },
  { id: 'Comedia', label: 'Comedia', playlistId: 'comedy' },
  { id: 'Cocina', label: 'Cocina', playlistId: 'cooking' },
  { id: 'Viajes', label: 'Viajes', playlistId: 'travel' },
  { id: 'Ciencia', label: 'Ciencia', playlistId: 'science' },
  { id: 'Educación', label: 'Educación', playlistId: 'education' },
  { id: 'Negocios', label: 'Negocios', playlistId: 'business' },
  { id: 'Clima', label: 'Clima', playlistId: 'weather' },
  { id: 'TV clásica', label: 'TV clásica', playlistId: 'classic' },
  { id: 'Autos', label: 'Autos', playlistId: 'auto' },
  { id: 'Cargar listas M3U', label: 'Cargar listas M3U' },
];

export type CategorySectionKey = 'deportes' | 'infantil' | 'musica';

export interface CategorySectionConfig {
  key: CategorySectionKey;
  title: string;
  subtitle: string;
  searchPlaceholder: string;
  emptyMessage: string;
  subcategories: {
    id: string;
    label: string;
    playlistId: string;
  }[];
  groupMatcher: (group: string) => boolean;
}

export const CATEGORY_SECTION_CONFIGS: Record<CategorySectionKey, CategorySectionConfig> = {
  deportes: {
    key: 'deportes',
    title: 'Deportes',
    subtitle: 'Canales deportivos en directo, motorización y señales especializadas',
    searchPlaceholder: 'Buscar canal o disciplina deportiva...',
    emptyMessage: 'No hay señales deportivas disponibles para esta búsqueda.',
    subcategories: [
      { id: 'sports', label: 'Todo Deportes', playlistId: 'sports' },
      { id: 'auto', label: 'Autos y motorización', playlistId: 'auto' },
    ],
    groupMatcher: (group: string) => {
      const normalized = group.toLowerCase();
      return normalized.includes('deport') || normalized.includes('sport') || normalized.includes('auto') || normalized.includes('motor');
    },
  },
  infantil: {
    key: 'infantil',
    title: 'Infantil',
    subtitle: 'Programación infantil, familia y animación para los más chicos',
    searchPlaceholder: 'Buscar canal infantil o animación...',
    emptyMessage: 'No hay señales infantiles disponibles para esta búsqueda.',
    subcategories: [
      { id: 'kids', label: 'Niños y Familia', playlistId: 'kids' },
      { id: 'animation', label: 'Animación', playlistId: 'animation' },
    ],
    groupMatcher: (group: string) => {
      const normalized = group.toLowerCase();
      return normalized.includes('infantil') || normalized.includes('niñ') || normalized.includes('kid') || normalized.includes('anim');
    },
  },
  musica: {
    key: 'musica',
    title: 'Música',
    subtitle: 'Videoclips, radios televisadas y canales musicales en vivo',
    searchPlaceholder: 'Buscar canal musical o género...',
    emptyMessage: 'No hay señales musicales disponibles para esta búsqueda.',
    subcategories: [
      { id: 'music', label: 'Canales musicales', playlistId: 'music' },
    ],
    groupMatcher: (group: string) => {
      const normalized = group.toLowerCase();
      return normalized.includes('músic') || normalized.includes('music');
    },
  },
};

export function getCanonicalChannelCountryCode(channel: Channel): string | undefined {
  return resolveCountryCode(channel.countryCode) || resolveCountryCode(channel.country);
}

export function getCanonicalChannelCountryName(channel: Channel): string {
  const code = getCanonicalChannelCountryCode(channel);
  return code ? getCountryName(code, 'País sin identificar') : 'País sin identificar';
}

export function matchesSelectedCountry(
  channel: Channel,
  countryCode: string,
  countryName?: string
): boolean {
  if (channel.isAdult) return false;
  const targetCode = resolveCountryCode(countryCode) || resolveCountryCode(countryName);
  if (!targetCode) return false;
  const channelCode = getCanonicalChannelCountryCode(channel);
  if (!channelCode) return false;
  return channelCode === targetCode;
}

export function matchesCountryScope(
  channel: Channel,
  countryCode: string,
  countryName?: string
): boolean {
  if (channel.isAdult) return false;
  if (countryCode.toUpperCase() === 'ALL') {
    return Boolean(getCanonicalChannelCountryCode(channel));
  }
  return matchesSelectedCountry(channel, countryCode, countryName);
}

export function filterChannelsStrictlyByCountry(
  channels: Channel[],
  countryCode: string,
  countryName?: string
): Channel[] {
  return dedupeChannelsByStreamUrl(
    channels.filter((channel) => matchesSelectedCountry(channel, countryCode, countryName))
  );
}

/**
 * Applies the app-wide country scope to a channel collection.
 * ALL means every channel with a verifiable country, never untagged signals.
 */
export function filterChannelsForCountryScope(
  channels: Channel[],
  countryCode: string,
  countryName?: string
): Channel[] {
  if (countryCode.toUpperCase() !== 'ALL') {
    return filterChannelsStrictlyByCountry(channels, countryCode, countryName);
  }

  return dedupeChannelsByStreamUrl(
    channels.filter((channel) => matchesCountryScope(channel, 'ALL'))
  );
}

export function getCanonicalChannelCategory(group: string): string {
  const value = group.normalize('NFD').replace(/[\\u0300-\\u036f]/g, '').toLowerCase();
  if (/news|notic/.test(value)) return 'Noticias';
  if (/sport|deport|football|soccer|basket|tennis|racing/.test(value)) return 'Deportes';
  if (/kid|child|infantil|family|cartoon|animation/.test(value)) return 'Infantil';
  if (/music|musica|radio/.test(value)) return 'Música';
  if (/document/.test(value)) return 'Documentales';
  if (/comedy|comedia|humor/.test(value)) return 'Comedia';
  if (/cook|cocin|food|gastronom/.test(value)) return 'Cocina';
  if (/travel|viaje|tourism/.test(value)) return 'Viajes';
  if (/science|ciencia|technology|tecnolog/.test(value)) return 'Ciencia y tecnología';
  if (/education|educa|culture|cultur|arte/.test(value)) return 'Cultura y educación';
  if (/business|negocio|econom|finance/.test(value)) return 'Negocios';
  if (/weather|clima|meteorolog/.test(value)) return 'Clima';
  if (/classic|clasico|retro|vintage/.test(value)) return 'TV clásica';
  if (/auto|motor|automovil/.test(value)) return 'Autos';
  if (/movie|movies|cinema|cine|series|film/.test(value)) return 'Cine y series';
  if (/entertain|general|variety/.test(value)) return 'Entretenimiento';
  return 'General y otros';
}

export function dedupeChannelsForDisplay(channels: Channel[]): Channel[] {
  const streamSeen = new Set<string>();
  const stationSeen = new Set<string>();
  return channels.filter((channel) => {
    const streamKey = channel.streamUrl.trim().toLowerCase();
    if (streamKey && streamSeen.has(streamKey)) return false;
    if (streamKey) streamSeen.add(streamKey);

    const normalizedName = channel.name
      .normalize('NFD')
      .replace(/[\\u0300-\\u036f]/g, '')
      .toLowerCase()
      .replace(/\\b(4k|uhd|fhd|hd|sd|hevc|1080p|720p)\\b/g, '')
      .replace(/[^a-z0-9]/g, '');
    const country = getCanonicalChannelCountryCode(channel);
    if (normalizedName.length >= 3 && country) {
      const stationKey = `${country}:${normalizedName}`;
      if (stationSeen.has(stationKey)) return false;
      stationSeen.add(stationKey);
    }
    return true;
  });
}

export function dedupeChannelsByStreamUrl(channels: Channel[]): Channel[] {
  const seen = new Set<string>();
  return channels.filter((channel) => {
    const key = channel.streamUrl.trim() || `id:${channel.id}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function getChannelAccessTier(channel: Channel): 'public' | 'premium' {
  if (channel.tier === 'premium') return 'premium';
  const groupLower = channel.group.toLowerCase();
  if (/\b(premium|vip|ppv|pay-tv)\b/.test(groupLower)) return 'premium';
  return 'public';
}

export function matchesChannelAccessFilter(channel: Channel, accessFilter: ChannelAccessFilter): boolean {
  if (accessFilter === 'all') return true;
  return getChannelAccessTier(channel) === accessFilter;
}

export function matchesLiveTvCategory(channel: Channel, pillId: LiveTvPillId): boolean {
  const group = channel.group.toLowerCase();
  if (pillId === 'Noticias') return group.includes('notic') || group.includes('news');
  if (pillId === 'Cultura') return group.includes('cultur') || group.includes('educa') || group.includes('arte');
  if (pillId === 'Entretenimiento') return group.includes('entreten') || group.includes('entertain') || group.includes('general');
  if (pillId === 'Documentales') return group.includes('document');
  if (pillId === 'Comedia') return group.includes('comedy') || group.includes('comedia') || group.includes('humor');
  if (pillId === 'Cocina') return group.includes('cooking') || group.includes('cocina') || group.includes('food');
  if (pillId === 'Viajes') return group.includes('travel') || group.includes('viaje') || group.includes('tourism');
  if (pillId === 'Ciencia') return group.includes('science') || group.includes('ciencia') || group.includes('technology') || group.includes('tecnolog');
  if (pillId === 'Educación') return group.includes('education') || group.includes('educa') || group.includes('formación');
  if (pillId === 'Negocios') return group.includes('business') || group.includes('negocio') || group.includes('econom');
  if (pillId === 'Clima') return group.includes('weather') || group.includes('clima') || group.includes('meteorolog');
  if (pillId === 'TV clásica') return group.includes('classic') || group.includes('clásic') || group.includes('retro') || group.includes('vintage');
  if (pillId === 'Autos') return group.includes('auto') || group.includes('motor') || group.includes('automóvil');
  return true;
}

