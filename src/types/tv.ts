export type NavTab =
  | 'inicio'
  | 'tv'
  | 'cine'
  | 'deportes'
  | 'infantil'
  | 'musica'
  | 'radios'
  | 'favoritos'
  | 'config'
  | 'zona-privada';

export type SettingsSubView =
  | 'menu'
  | 'cuentas'
  | 'privacidad'
  | 'apariencia'
  | 'controles'
  | 'idioma'
  | 'acerca'
  | 'actualizaciones'
  | 'reproduccion'
  | 'notificaciones'
  | 'dispositivos';

export type AppTheme = 'azul-neon' | 'morado' | 'oscuro';
export type ScreenMode = 'auto' | 'light' | 'dark';
export type FontSizeMode = 'normal' | 'large' | 'xlarge';

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  isKids?: boolean;
}

export interface AccountState {
  authUserId?: string | null;
  username: string;
  email: string;
  profiles: UserProfile[];
  activeProfileId: string;
  signedIn: boolean;
}

export interface PrivacyState {
  twoFactorEnabled: boolean;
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
  tier?: 'public' | 'premium';
  logoText?: string;
  logoUrl?: string;
  logoBg?: string;
  isAdult?: boolean;
  isCustom?: boolean;
  description?: string;
}

export interface PlaylistSource {
  id: string;
  label: string;
  url: string;
  scope: 'global' | 'country' | 'category';
  /** Additional independent upstream feeds merged with the primary playlist. */
  additionalUrls?: string[];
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

