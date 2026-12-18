const TARGETED_RECHECK_TOKEN_SEQUENCES: readonly (readonly string[])[] = [
  ['6pr'],
  ['6', 'tv', 'telugu'],
  ['6tv', 'telugu'],
  ['7tv', 'jerez'],
  ['abai', 'tv'],
  ['abaitv'],
  ['7', 'news'],
  ['7news'],
  ['tv27', 'news'],
  ['atv', 'andorra'],
  ['atv', 'web', 'andorra'],
  ['antena', 'tv'],
  ['adult', 'swim', 'robot', 'chicken'],
  ['bravo', 'tv'],
  ['canal', '2', 'de', 'ushuaia'],
  ['canal', '3', 'las', 'heras'],
  ['canal', '4', 'jujuy'],
  ['canal', '4', 'villa', 'dolores'],
  ['canal', '5', 'santa', 'fe'],
  ['canal', '5', 'tv', 'chepes'],
  ['canal', '6', 'viento', 'recio'],
  ['canal', '9', 'litoral'],
  ['canal', '10', 'cordoba'],
  ['canal', '12', 'venado', 'tuerto'],
  ['mercurio', 'noticias'],
  ['radio', 'yguazu', 'tv'],
  ['sion', 'tv'],
  ['telecinco'],
  ['tiv', 'television'],
  ['tv', 'publica', 'marcos', 'paz'],
  ['el', 'trece'],
  ['aunar'],
  ['cine', 'ar'],
  ['tec', 'tv'],
  ['deportv'],
  ['tv', 'universidad'],
  ['villa', 'altagracia', 'tv'],
  ['bayres', 'tv'],
  ['bragado', 'tv'],
  ['canal', '2', 'misiones'],
  ['canal', '5', 'del', 'pueblo'],
  ['canal', '8', 'san', 'juan'],
  ['canal', '13', 'jujuy'],
  ['canal', '13', 'san', 'luis'],
  ['canal', '79', 'puan'],
  ['canal', 'pulpo', 'tv'],
  ['celta', 'tv'],
  ['ciudad', 'magica'],
  ['el', 'siete'],
  ['musictop'],
  ['panc', 'tv'],
  ['radio', 'maria', 'tv'],
  ['radio', 'sublime', 'gracia', 'tv'],
  ['san', 'luis'],
  ['san', 'pedro', 'tv'],
  ['senal', 'u'],
  ['somos', 'entre', 'rios'],
  ['space', 'brazil'],
  ['telefe', 'rosario'],
  ['telesol'],
  ['the', 'cabbin', 'fm'],
  ['tv', 'solidaria'],
];

function tokenizeChannelName(value: string): string[] {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter(Boolean);
}

function containsTokenSequence(tokens: string[], sequence: readonly string[]): boolean {
  for (let start = 0; start <= tokens.length - sequence.length; start += 1) {
    if (sequence.every((token, offset) => tokens[start + offset] === token)) return true;
  }
  return false;
}

/** Match whole channel-name tokens so "7 News" never catches "JK 24x7 News". */
export function isTargetedIptvRecheckChannel(name: string): boolean {
  const tokens = tokenizeChannelName(name);
  return TARGETED_RECHECK_TOKEN_SEQUENCES.some((sequence) => containsTokenSequence(tokens, sequence));
}
