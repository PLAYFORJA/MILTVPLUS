export type RemoteInputCategory = 'direction' | 'confirm' | 'back' | 'channel' | 'media' | 'volume' | 'other';

export interface RemoteInputEvent {
  key: string;
  code: string;
  label: string;
  category: RemoteInputCategory;
  repeat: boolean;
  capturedAt: number;
}

export interface RemoteInputSummary extends Record<RemoteInputCategory, number> {
  total: number;
}

export const MAX_REMOTE_INPUT_HISTORY = 12;

const KEY_LABELS: Record<string, string> = {
  ArrowUp: 'Flecha arriba',
  ArrowDown: 'Flecha abajo',
  ArrowLeft: 'Flecha izquierda',
  ArrowRight: 'Flecha derecha',
  Enter: 'Aceptar / OK',
  NumpadEnter: 'Aceptar / OK',
  Select: 'Aceptar / OK',
  OK: 'Aceptar / OK',
  Escape: 'Atrás / Escape',
  Backspace: 'Atrás / Retroceso',
  Back: 'Atrás',
  BrowserBack: 'Atrás',
  GoBack: 'Atrás',
  ChannelUp: 'Canal siguiente',
  PageUp: 'Canal siguiente / CH+',
  ChannelDown: 'Canal anterior',
  PageDown: 'Canal anterior / CH−',
  MediaPlayPause: 'Reproducir / Pausar',
  PlayPause: 'Reproducir / Pausar',
  MediaPlay: 'Reproducir',
  MediaPause: 'Pausar',
  MediaStop: 'Detener',
  MediaTrackNext: 'Pista siguiente',
  MediaTrackPrevious: 'Pista anterior',
  AudioVolumeUp: 'Subir volumen',
  VolumeUp: 'Subir volumen',
  AudioVolumeDown: 'Bajar volumen',
  VolumeDown: 'Bajar volumen',
  AudioVolumeMute: 'Silenciar',
  VolumeMute: 'Silenciar',
  Mute: 'Silenciar',
};

const BACK_KEYS = new Set(['escape', 'backspace', 'back', 'browserback', 'goback', 'xf86back']);
const CONFIRM_KEYS = new Set(['enter', 'numpadenter', 'select', 'ok', 'accept']);
const CHANNEL_KEYS = new Set(['channelup', 'channeldown', 'pageup', 'pagedown']);
const MEDIA_KEYS = new Set(['mediaplaypause', 'playpause', 'mediaplay', 'mediapause', 'mediastop', 'mediatracknext', 'mediatrackprevious']);
const VOLUME_KEYS = new Set(['audiovolumeup', 'volumeup', 'audiovolumedown', 'volumedown', 'audiovolumemute', 'volumemute', 'mute']);

function normalizedKeys(key: string, code = ''): string[] {
  return [key, code]
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean);
}

export function classifyRemoteInputKey(key: string, code = ''): RemoteInputCategory {
  const candidates = normalizedKeys(key, code);
  if (candidates.some((value) => value.startsWith('arrow'))) return 'direction';
  if (candidates.some((value) => BACK_KEYS.has(value))) return 'back';
  if (candidates.some((value) => CONFIRM_KEYS.has(value))) return 'confirm';
  if (candidates.some((value) => CHANNEL_KEYS.has(value))) return 'channel';
  if (candidates.some((value) => MEDIA_KEYS.has(value))) return 'media';
  if (candidates.some((value) => VOLUME_KEYS.has(value))) return 'volume';
  return 'other';
}

export function createRemoteInputEvent(input: {
  key: string;
  code?: string;
  repeat?: boolean;
  capturedAt?: number;
}): RemoteInputEvent {
  const code = input.code || '';
  const key = input.key || 'Unidentified';
  return {
    key,
    code,
    label: KEY_LABELS[key] || KEY_LABELS[code] || (key === 'Unidentified' ? code || 'Tecla no identificada' : key),
    category: classifyRemoteInputKey(key, code),
    repeat: Boolean(input.repeat),
    capturedAt: input.capturedAt ?? Date.now(),
  };
}

export function appendRemoteInputEvent(
  history: readonly RemoteInputEvent[],
  event: RemoteInputEvent,
): RemoteInputEvent[] {
  return [...history, event].slice(-MAX_REMOTE_INPUT_HISTORY);
}

export function summarizeRemoteInputEvents(events: readonly RemoteInputEvent[]): RemoteInputSummary {
  const summary: RemoteInputSummary = {
    total: events.length,
    direction: 0,
    confirm: 0,
    back: 0,
    channel: 0,
    media: 0,
    volume: 0,
    other: 0,
  };
  for (const event of events) summary[event.category] += 1;
  return summary;
}
