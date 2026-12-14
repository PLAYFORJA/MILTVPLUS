export type IptvPlaybackFailureStatus = 'blocked' | 'inconclusive' | 'failed';

export function classifyIptvPlaybackFailure(stderr: string, message = ''): IptvPlaybackFailureStatus {
  const detail = `${stderr}\n${message}`.toLowerCase();

  if (/\\b(?:401|403|407|451)\\b|forbidden|unauthorized|access denied|geo.?blocked/.test(detail)) {
    return 'blocked';
  }

  if (/\\b(?:404|410)\\b|not found|gone|invalid data found|moov atom not found|invalid m3u8|invalid playlist/.test(detail)) {
    return 'failed';
  }

  if (/timed? out|timeout|could not resolve|temporary failure|name or service not known|tls fatal alert|end of file|input\\/output error|connection reset|connection refused|network is unreachable|server returned 5\\d\\d/.test(detail)) {
    return 'inconclusive';
  }

  return 'failed';
}
