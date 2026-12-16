export type StreamKind = 'hls' | 'progressive' | 'unsupported';

export interface StreamClassification {
  kind: StreamKind;
  playable: boolean;
  reason?: string;
}

const UNSUPPORTED_PAGE_HOSTS = [
  'twitch.tv',
  'youtube.com',
  'youtu.be',
  'facebook.com',
  'tiktok.com',
];

const PROGRESSIVE_EXTENSIONS = /\.(?:mp4|webm|ogg|ogv)(?:[?#]|$)/i;
const HLS_EXTENSIONS = /\.(?:m3u8?)(?:[?#]|$)/i;
const UNSUPPORTED_EXTENSIONS = /\.(?:mpd|flv|mkv|avi|wmv|mov)(?:[?#]|$)/i;
const RAW_TS_EXTENSION = /\.(?:ts|m2ts)(?:[?#]|$)/i;

export function classifyStreamUrl(
  rawUrl: string,
  options: { requireHttps?: boolean } = {}
): StreamClassification {
  const { requireHttps = true } = options;
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { kind: 'unsupported', playable: false, reason: 'La URL de la señal no es válida.' };
  }

  if (requireHttps) {
    if (parsed.protocol !== 'https:') {
      return { kind: 'unsupported', playable: false, reason: 'La señal debe usar HTTPS seguro.' };
    }
  } else if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { kind: 'unsupported', playable: false, reason: 'Solo se admiten enlaces HTTP/HTTPS.' };
  }

  const host = parsed.hostname.toLowerCase();
  if (UNSUPPORTED_PAGE_HOSTS.some((domain) => host === domain || host.endsWith(`.${domain}`))) {
    return {
      kind: 'unsupported',
      playable: false,
      reason: 'Las páginas web de terceros (YouTube, Twitch, redes) no son flujos de video directos.',
    };
  }

  // File type comes from the resource path, never from signed query parameters.
  // Tokens frequently contain unrelated filenames such as .mp4 or .m3u8.
  const target = parsed.pathname;
  if (UNSUPPORTED_EXTENSIONS.test(target)) {
    return {
      kind: 'unsupported',
      playable: false,
      reason: 'Formato no compatible con este reproductor web (MPEG-DASH, FLV, MKV o AVI).',
    };
  }

  if (RAW_TS_EXTENSION.test(target) && !HLS_EXTENSIONS.test(target)) {
    return {
      kind: 'unsupported',
      playable: false,
      reason: 'Flujo MPEG-TS directo (.ts) sin manifiesto HLS (.m3u8) no compatible con navegadores.',
    };
  }

  if (PROGRESSIVE_EXTENSIONS.test(target)) {
    return { kind: 'progressive', playable: true };
  }

  return { kind: 'hls', playable: true };
}
