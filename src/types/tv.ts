export type NavTab =
  | 'inicio'
  | 'tv'
  | 'cine'
  | 'deportes'
  | 'infantil'
  | 'musica'
  | 'radios'
  | 'informacion'
  | 'favoritos'
  | 'cuenta'
  | 'config'
  | 'zona-privada';

export type SettingsSubView =
  | 'menu'
  | 'privacidad'
  | 'apariencia'
  | 'controles'
  | 'idioma'
  | 'acerca'
  | 'actualizaciones'
  | 'reproduccion'
  | 'almacenamiento'
  | 'diagnostico';

export type AppTheme = 'azul-neon' | 'morado' | 'oscuro';
export type ScreenMode = 'auto' | 'light' | 'dark';
export type FontSizeMode = 'normal' | 'large' | 'xlarge';

export interface PrivacyState {
  dataAnalyticsEnabled: boolean;
  parentalLockEnabled: boolean;
  cookiesAccepted: boolean;
}

export interface AppearanceState {
  theme: AppTheme;
  screenMode: ScreenMode;
  fontSize: FontSizeMode;
  visualEffects: boolean;
}

export interface ControlsRegionState {
  remoteNavigationHints: boolean;
  autoPlayOnSelect: boolean;
  language: string;
  country: string;
  timezone: string;
}

export interface Channel {
  id: string;
  name: string;
  streamUrl: string;
  fallbackUrls?: string[];
  group: string;
  country?: string;
  countryCode?: string;
  /** Original EPG identifier from the upstream M3U metadata. */
  tvgId?: string;
  /** Original display name used by EPG providers. */
  tvgName?: string;
  /** HTTPS XMLTV feed declared by the imported M3U playlist or channel. */
  epgUrl?: string;
  tier?: 'public' | 'premium';
  logoText?: string;
  logoUrl?: string;
  logoBg?: string;
  isAdult?: boolean;
  isCustom?: boolean;
  description?: string;
  /** Original catalog item used to reopen the correct Modo Cine detail view. */
  cineItem?: CineItem;
}

export interface PlaylistSource {
  id: string;
  label: string;
  url: string;
  scope: 'global' | 'country' | 'category';
  /** Infer country from flag-prefixed group-title values used by curated sources. */
  countryFromGroupTitle?: boolean;
  /** Keep only direct HLS playlist URLs ending in .m3u8. */
  requireM3u8Extension?: boolean;
}

export interface WatchHistoryEntry {
  channelId: string;
  channelName: string;
  streamUrl?: string;
  watchedAt: string;
  countryCode?: string;
  category?: string;
  posterUrl?: string;
}

export type CineArtTheme =
  | 'future'
  | 'action'
  | 'space'
  | 'cyber'
  | 'kingdom'
  | 'eclipse'
  | 'comedy'
  | 'doc';

export interface CineWatchProvider {
  name: string;
  type: string;
  logoUrl?: string;
  url?: string;
}

export interface CineItem {
  id: string;
  tmdbId?: number;
  externalId?: string;
  provider?: 'tmdb' | 'itunes' | 'tvmaze';
  mediaType?: 'movie' | 'tv';
  title: string;
  kind: 'Película' | 'Serie';
  year: string;
  genre: string;
  categories: string[];
  duration: string;
  ageRating: string;
  qualityBadge: '4K' | 'HD' | 'TMDB' | 'APPLE TV' | 'TVMAZE';
  techTags: string[];
  rating?: number;
  cast: string[];
  synopsis: string;
  posterUrl?: string;
  backdropUrl?: string;
  youtubeKey?: string | null;
  previewStreamUrl?: string;
  storefrontUrl?: string;
  streamUrl: string;
  trailerUrl: string;
  gradient: string;
  artTheme: CineArtTheme;
  originCountry?: string;
  originCountryCode?: string;
  availableCountryCode?: string;
  availableCountryName?: string;
  isAvailableInCountry?: boolean;
  watchProviders?: CineWatchProvider[];
  audioInfo?: string;
  subtitleInfo?: string;
  isFeatured?: boolean;
  isAdult?: boolean;
}

