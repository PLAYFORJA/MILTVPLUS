export type RemoteInputCategory = 'direction' | 'confirm' | 'back' | 'channel' | 'media' | 'volume' | 'other';

export interface RemoteInputEvent {
  key: string;
  code: string;
  label: string;
  category: RemoteInputCategory;
  repeat: boolean;
  keyCode: number | null;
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

const LEGACY_ANDROID_KEYS: Record<number, string> = {
  4: 'Back', 19: 'ArrowUp', 20: 'ArrowDown', 21: 'ArrowLeft', 22: 'ArrowRight', 23: 'Enter',
  24: 'AudioVolumeUp', 25: 'AudioVolumeDown', 85: 'MediaPlayPause', 86: 'MediaStop',
  87: 'MediaTrackNext', 88: 'MediaTrackPrevious', 126: 'MediaPlay', 127: 'MediaPause',
  164: 'AudioVolumeMute', 166: 'ChannelUp', 167: 'ChannelDown',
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

/**
 * Resolve key names consumed by application navigation and the player.
 * Some Android TV WebViews expose only the legacy Android keyCode.
 */
export function resolveRemoteInputKey(key: string, code = '', keyCode?: number): string {
  const explicitKey = key.trim();
  if (explicitKey && explicitKey !== 'Unidentified') return explicitKey;
  const explicitCode = code.trim();
  if (explicitCode && explicitCode !== 'Unidentified' && !/^(?:Key|Digit|Numpad)/.test(explicitCode)) return explicitCode;
  const legacyKey = keyCode === undefined ? '' : LEGACY_ANDROID_KEYS[keyCode] || '';
  return legacyKey || explicitCode || explicitKey || 'Unidentified';
}

export function classifyRemoteInputKey(key: string, code = '', keyCode?: number): RemoteInputCategory {
  const legacyKey = keyCode === undefined ? '' : LEGACY_ANDROID_KEYS[keyCode] || '';
  const candidates = [...normalizedKeys(key, code), ...normalizedKeys(legacyKey)];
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
  keyCode?: number;
  capturedAt?: number;
}): RemoteInputEvent {
  const code = input.code || '';
  const key = input.key || 'Unidentified';
  const keyCode = Number.isInteger(input.keyCode) && (input.keyCode as number) >= 0 ? input.keyCode as number : null;
  const legacyKey = keyCode === null ? '' : LEGACY_ANDROID_KEYS[keyCode] || '';
  return {
    key,
    code,
    label: KEY_LABELS[key] || KEY_LABELS[code] || KEY_LABELS[legacyKey] || (key === 'Unidentified' ? code || 'Tecla no identificada' : key),
    category: classifyRemoteInputKey(key, code, keyCode ?? undefined),
    repeat: Boolean(input.repeat),
    keyCode,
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
