import { Channel, ChannelCategory } from '../types/tv';

const VALID_CATEGORIES = new Set<Exclude<ChannelCategory, 'Todas'>>([
  'Noticias',
  'Entretenimiento',
  'Cine',
  'Deportes',
  'Documentales',
  'Música',
  'Infantil',
  '+18',
]);

function normalizeCategory(raw?: string): Exclude<ChannelCategory, 'Todas'> {
  if (!raw) return 'Entretenimiento';
  const cleaned = raw.trim();
  if (VALID_CATEGORIES.has(cleaned as Exclude<ChannelCategory, 'Todas'>)) {
    return cleaned as Exclude<ChannelCategory, 'Todas'>;
  }
  const lower = cleaned.toLowerCase();
  if (lower.includes('sport') || lower.includes('deport') || lower.includes('fut')) return 'Deportes';
  if (lower.includes('news') || lower.includes('notic')) return 'Noticias';
  if (lower.includes('mov') || lower.includes('cine') || lower.includes('pel')) return 'Cine';
  if (lower.includes('doc')) return 'Documentales';
  if (lower.includes('mus')) return 'Música';
  if (lower.includes('kid') || lower.includes('infan')) return 'Infantil';
  if (lower.includes('18') || lower.includes('adult')) return '+18';
  return 'Entretenimiento';
}

export function parseM3uPlaylist(content: string): Channel[] {
  const lines = content.split(/\r?\n/).map((line) => line.trim());
  const channels: Channel[] = [];

  let pendingMeta: {
    name: string;
    group: string;
    country: string;
  } | null = null;

  let index = 1;
  for (const line of lines) {
    if (!line) continue;

    if (line.startsWith('#EXTINF:')) {
      const commaIndex = line.lastIndexOf(',');
      const name = commaIndex !== -1 ? line.slice(commaIndex + 1).trim() : `Canal ${index}`;
      const groupMatch = line.match(/group-title="([^"]*)"/i);
      const countryMatch = line.match(/tvg-country="([^"]*)"/i);
      pendingMeta = {
        name: name || `Canal ${index}`,
        group: groupMatch?.[1] || 'Entretenimiento',
        country: (countryMatch?.[1] || 'INT').toUpperCase(),
      };
    } else if (!line.startsWith('#') && (line.startsWith('http://') || line.startsWith('https://'))) {
      const category = normalizeCategory(pendingMeta?.group);
      const isAdult = category === '+18';
      channels.push({
        id: `custom-${Date.now()}-${index}`,
        number: String(900 + index),
        name: pendingMeta?.name || `Canal Personalizado ${index}`,
        countryCode: pendingMeta?.country || 'INT',
        countryName: pendingMeta?.country === 'ES' ? 'España' : pendingMeta?.country === 'MX' ? 'México' : 'Personalizado',
        category,
        resolution: '1080p',
        language: 'Multi',
        streamUrl: line,
        isAdult,
        isCustom: true,
        currentProgram: {
          title: 'Transmisión en directo M3U',
          startTime: '00:00',
          endTime: '23:59',
          description: 'Señal importada por el usuario desde lista M3U.',
          progressPercent: 50,
        },
        nextProgram: {
          title: 'Programación continua',
          startTime: '00:00',
        },
      });
      pendingMeta = null;
      index += 1;
    }
  }

  return channels;
}
