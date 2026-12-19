export type HlsPlaybackEngine = 'native' | 'hls-js' | 'unsupported';

export interface HlsPlaybackCapabilities {
  preferNativeHls: boolean;
  nativeHlsSupported: boolean;
  hlsJsSupported: boolean;
}

/**
 * Select an HLS engine using actual device capabilities rather than preference alone.
 * A native preference is honored only when the media element reports native HLS support.
 * If native playback is unavailable, hls.js remains a valid fallback when Media Source Extensions are supported.
 */
export function resolveHlsPlaybackEngine(
  capabilities: HlsPlaybackCapabilities,
): HlsPlaybackEngine {
  if (capabilities.preferNativeHls && capabilities.nativeHlsSupported) {
    return 'native';
  }
  if (capabilities.hlsJsSupported) {
    return 'hls-js';
  }
  if (capabilities.nativeHlsSupported) {
    return 'native';
  }
  return 'unsupported';
}
