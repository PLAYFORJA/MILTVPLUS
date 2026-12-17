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
  ['adult', 'swim', 'robot', 'chicken'],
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
