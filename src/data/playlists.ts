import { Channel, CineItem, PlaylistSource } from '../types/tv';

// Fuentes públicas configuradas. La disponibilidad, CORS y geobloqueos pueden variar.
export const FEATURED_PUBLIC_CHANNELS: Channel[] = [
  {
    id: 'featured-dw-es',
    name: 'DW Español',
    logoText: 'DW',
    logoBg: 'linear-gradient(135deg, #08233d 0%, #03111f 100%)',
    group: 'Noticias',
    country: 'Alemania',
    streamUrl: 'https://dwamdstream104.akamaized.net/hls/live/2015530/dwstream104/index.m3u8',
    description: 'Señal informativa pública · disponibilidad sujeta al emisor',
  },
  {
    id: 'featured-cna',
    name: 'CNA Noticias',
    logoText: 'CNA',
    logoBg: 'linear-gradient(135deg, #082246 0%, #030e21 100%)',
    group: 'Noticias',
    country: 'Singapur',
    streamUrl: 'https://d2e1asnsl7br7b.cloudfront.net/7782e205e72f43aeb4a48ec97f66ebbe/index.m3u8',
    description: 'Noticias internacionales · disponibilidad sujeta al emisor',
  },
  {
    id: 'featured-america-tv',
    name: 'América TV',
    logoText: 'AMÉRICA',
    logoBg: 'linear-gradient(135deg, #123d78 0%, #07152f 100%)',
    group: 'Entretenimiento',
    country: 'Argentina',
    streamUrl: 'https://prepublish.f.qaotic.net/a07/americahls-100056/playlist_720p.m3u8',
    description: 'Señal argentina listada en el catálogo público · disponibilidad sujeta al emisor',
  },
  {
    id: 'featured-canal-26',
    name: 'Canal 26',
    logoText: '26',
    logoBg: 'linear-gradient(135deg, #0b2447 0%, #051126 100%)',
    group: 'Noticias',
    country: 'Argentina',
    streamUrl: 'https://stream-gtlc.telecentro.net.ar/hls/canal26hls/main.m3u8',
    description: 'Noticias de Argentina · disponibilidad sujeta al emisor',
  },
  {
    id: 'featured-canal-50-morteros',
    name: 'Canal 50 Morteros',
    logoText: 'C50',
    logoBg: 'linear-gradient(135deg, #251347 0%, #0f0721 100%)',
    group: 'General',
    country: 'Argentina',
    streamUrl: 'https://online.coopmorteros.coop/canal50/vivo.m3u8',
    description: 'Señal local de Morteros · disponibilidad sujeta al emisor',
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

export const COUNTRY_PLAYLISTS: PlaylistSource[] = [
  { id: 'es', label: 'España', url: 'https://iptv-org.github.io/iptv/countries/es.m3u', scope: 'country' },
  { id: 'mx', label: 'México', url: 'https://iptv-org.github.io/iptv/countries/mx.m3u', scope: 'country' },
  { id: 'us', label: 'Estados Unidos', url: 'https://iptv-org.github.io/iptv/countries/us.m3u', scope: 'country' },
  { id: 'uk', label: 'Reino Unido', url: 'https://iptv-org.github.io/iptv/countries/uk.m3u', scope: 'country' },
  { id: 'br', label: 'Brasil', url: 'https://iptv-org.github.io/iptv/countries/br.m3u', scope: 'country' },
  { id: 'fr', label: 'Francia', url: 'https://iptv-org.github.io/iptv/countries/fr.m3u', scope: 'country' },
  { id: 'de', label: 'Alemania', url: 'https://iptv-org.github.io/iptv/countries/de.m3u', scope: 'country' },
  { id: 'it', label: 'Italia', url: 'https://iptv-org.github.io/iptv/countries/it.m3u', scope: 'country' },
  { id: 'pt', label: 'Portugal', url: 'https://iptv-org.github.io/iptv/countries/pt.m3u', scope: 'country' },
  { id: 'ca', label: 'Canadá', url: 'https://iptv-org.github.io/iptv/countries/ca.m3u', scope: 'country' },
  { id: 'au', label: 'Australia', url: 'https://iptv-org.github.io/iptv/countries/au.m3u', scope: 'country' },
  { id: 'nz', label: 'Nueva Zelanda', url: 'https://iptv-org.github.io/iptv/countries/nz.m3u', scope: 'country' },
  { id: 'ie', label: 'Irlanda', url: 'https://iptv-org.github.io/iptv/countries/ie.m3u', scope: 'country' },
  { id: 'nl', label: 'Países Bajos', url: 'https://iptv-org.github.io/iptv/countries/nl.m3u', scope: 'country' },
  { id: 'za', label: 'Sudáfrica', url: 'https://iptv-org.github.io/iptv/countries/za.m3u', scope: 'country' },
  { id: 'in', label: 'India', url: 'https://iptv-org.github.io/iptv/countries/in.m3u', scope: 'country' },
  { id: 'jp', label: 'Japón', url: 'https://iptv-org.github.io/iptv/countries/jp.m3u', scope: 'country' },
  { id: 'kr', label: 'Corea del Sur', url: 'https://iptv-org.github.io/iptv/countries/kr.m3u', scope: 'country' },
  { id: 'ph', label: 'Filipinas', url: 'https://iptv-org.github.io/iptv/countries/ph.m3u', scope: 'country' },
];

export const CATEGORY_PLAYLISTS: PlaylistSource[] = [
  { id: 'news', label: 'Noticias', url: 'https://iptv-org.github.io/iptv/categories/news.m3u', scope: 'category' },
  { id: 'sports', label: 'Deportes', url: 'https://iptv-org.github.io/iptv/categories/sports.m3u', scope: 'category' },
  { id: 'movies', label: 'Películas', url: 'https://iptv-org.github.io/iptv/categories/movies.m3u', scope: 'category' },
  { id: 'series', label: 'Series', url: 'https://iptv-org.github.io/iptv/categories/series.m3u', scope: 'category' },
  { id: 'entertainment', label: 'Entretenimiento', url: 'https://iptv-org.github.io/iptv/categories/entertainment.m3u', scope: 'category' },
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
