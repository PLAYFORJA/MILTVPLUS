import { Channel, CineItem, PlaylistSource } from '../types/tv';
import { COUNTRIES } from './countries';

// Fuentes públicas configuradas. La disponibilidad, CORS y geobloqueos pueden variar.
export const FEATURED_PUBLIC_CHANNELS: Channel[] = [
  {
    id: 'featured-dw-es',
    name: 'DW Español',
    logoText: 'DW',
    logoUrl: 'https://i.imgur.com/8MRNFb9.png',
    logoBg: 'linear-gradient(135deg, #08233d 0%, #03111f 100%)',
    group: 'Noticias',
    country: 'Alemania',
    countryCode: 'DE',
    tier: 'public',
    streamUrl: 'https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/index.m3u8',
    description: 'Alemania · Noticias internacionales',
  },
  {
    id: 'featured-cna',
    name: 'CNA Noticias',
    logoText: 'CNA',
    logoUrl: 'https://i.imgur.com/awIDugE.png',
    logoBg: 'linear-gradient(135deg, #082246 0%, #030e21 100%)',
    group: 'Noticias',
    country: 'Singapur',
    countryCode: 'SG',
    tier: 'public',
    streamUrl: 'https://d2e1asnsl7br7b.cloudfront.net/7782e205e72f43aeb4a48ec97f66ebbe/index.m3u8',
    description: 'Singapur · Noticias internacionales',
  },
  {
    id: 'featured-canal-26',
    name: 'Canal 26',
    logoText: '26',
    logoUrl: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c5/Canal_26_logo_%282022%29.svg/500px-Canal_26_logo_%282022%29.svg.png',
    logoBg: 'linear-gradient(135deg, #0b2447 0%, #051126 100%)',
    group: 'Noticias',
    country: 'Argentina',
    countryCode: 'AR',
    tier: 'public',
    streamUrl: 'https://stream-gtlc.telecentro.net.ar/hls/canal26hls/main.m3u8',
    description: 'Argentina · Noticias en directo',
  },
  {
    id: 'featured-canal-50-morteros',
    name: 'Canal 50 Morteros',
    logoText: 'C50',
    logoUrl: 'https://i.imgur.com/IDhgBav.png',
    logoBg: 'linear-gradient(135deg, #251347 0%, #0f0721 100%)',
    group: 'General',
    country: 'Argentina',
    countryCode: 'AR',
    tier: 'public',
    streamUrl: 'https://online.coopmorteros.coop/canal50/vivo.m3u8',
    description: 'Argentina · Señal local de Morteros',
  },
];

export const CINE_CATALOG: CineItem[] = [];

export const GLOBAL_PLAYLISTS: PlaylistSource[] = [
  { id: 'free-tv', label: 'Free-TV (Alta Calidad)', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlist.m3u8', scope: 'global' },
  { id: 'world-all', label: 'Todos los canales mundiales', url: 'https://iptv-org.github.io/iptv/index.m3u', scope: 'global' },
  { id: 'world-country', label: 'Agrupadas por país', url: 'https://iptv-org.github.io/iptv/index.country.m3u', scope: 'global' },
  { id: 'world-category', label: 'Agrupadas por categoría', url: 'https://iptv-org.github.io/iptv/index.category.m3u', scope: 'global' },
  { id: 'world-language', label: 'Agrupadas por idioma', url: 'https://iptv-org.github.io/iptv/index.language.m3u', scope: 'global' },
];

export const COUNTRY_PLAYLISTS: PlaylistSource[] = COUNTRIES.map((country) => ({
  id: country.code,
  label: country.name,
  url: `https://iptv-org.github.io/iptv/countries/${country.code}.m3u`,
  scope: 'country',
}));

export const CATEGORY_PLAYLISTS: PlaylistSource[] = [
  { id: 'news', label: 'Noticias', url: 'https://iptv-org.github.io/iptv/categories/news.m3u', scope: 'category' },
  { id: 'sports', label: 'Deportes', url: 'https://iptv-org.github.io/iptv/categories/sports.m3u', scope: 'category' },
  { id: 'movies', label: 'Películas', url: 'https://iptv-org.github.io/iptv/categories/movies.m3u', scope: 'category' },
  { id: 'series', label: 'Series', url: 'https://iptv-org.github.io/iptv/categories/series.m3u', scope: 'category' },
  { id: 'entertainment', label: 'Entretenimiento', url: 'https://iptv-org.github.io/iptv/categories/entertainment.m3u', scope: 'category' },
  { id: 'culture', label: 'Cultura', url: 'https://iptv-org.github.io/iptv/categories/culture.m3u', scope: 'category' },
  { id: 'documentary', label: 'Documentales', url: 'https://iptv-org.github.io/iptv/categories/documentary.m3u', scope: 'category' },
  { id: 'kids', label: 'Niños', url: 'https://iptv-org.github.io/iptv/categories/kids.m3u', scope: 'category' },
  { id: 'animation', label: 'Animación', url: 'https://iptv-org.github.io/iptv/categories/animation.m3u', scope: 'category' },
  { id: 'comedy', label: 'Comedia', url: 'https://iptv-org.github.io/iptv/categories/comedy.m3u', scope: 'category' },
  { id: 'music', label: 'Música', url: 'https://iptv-org.github.io/iptv/categories/music.m3u', scope: 'category' },
  { id: 'cooking', label: 'Cocina', url: 'https://iptv-org.github.io/iptv/categories/cooking.m3u', scope: 'category' },
  { id: 'travel', label: 'Viajes', url: 'https://iptv-org.github.io/iptv/categories/travel.m3u', scope: 'category' },
  { id: 'science', label: 'Ciencia', url: 'https://iptv-org.github.io/iptv/categories/science.m3u', scope: 'category' },
  { id: 'education', label: 'Educación', url: 'https://iptv-org.github.io/iptv/categories/education.m3u', scope: 'category' },
  { id: 'business', label: 'Negocios', url: 'https://iptv-org.github.io/iptv/categories/business.m3u', scope: 'category' },
  { id: 'weather', label: 'Clima', url: 'https://iptv-org.github.io/iptv/categories/weather.m3u', scope: 'category' },
  { id: 'classic', label: 'TV clásica', url: 'https://iptv-org.github.io/iptv/categories/classic.m3u', scope: 'category' },
  { id: 'auto', label: 'Autos y motorización', url: 'https://iptv-org.github.io/iptv/categories/auto.m3u', scope: 'category' },
];

/** Empty duplicate retained in the upstream directory; the populated Hong Kong file is used above. */
export const FREE_TV_EMPTY_OR_ALIAS_PLAYLISTS = [
  { id: 'free-tv-empty-hongkong-alias', label: 'Hongkong (alias duplicado, sin canales)', url: 'https://raw.githubusercontent.com/Free-TV/IPTV/master/playlists/playlist_hongkong.m3u8' },
] as const;
