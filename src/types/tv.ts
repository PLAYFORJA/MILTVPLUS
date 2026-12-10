export type NavTab = 'inicio' | 'tv' | 'cine' | 'favoritos' | 'config' | 'zona-privada';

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
}

export interface WatchHistoryEntry {
  channelId: string;
  channelName: string;
  streamUrl?: string;
  watchedAt: string;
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

export interface CineItem {
  id: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  title: string;
  kind: 'Película' | 'Serie';
  year: string;
  genre: string;
  categories: string[];
  duration: string;
  ageRating: string;
  qualityBadge: '4K' | 'HD' | 'TMDB';
  techTags: string[];
  rating?: number;
  cast: string[];
  synopsis: string;
  posterUrl?: string;
  backdropUrl?: string;
  youtubeKey?: string | null;
  streamUrl: string;
  trailerUrl: string;
  gradient: string;
  artTheme: CineArtTheme;
  isFeatured?: boolean;
  isAdult?: boolean;
}
