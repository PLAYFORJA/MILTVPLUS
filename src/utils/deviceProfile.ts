export type DeviceKind = 'smart-tv' | 'android-tv-box' | 'mobile' | 'tablet' | 'desktop' | 'unknown';
export type PerformanceMode = 'balanced' | 'lite';


export interface PerformanceModeInput {
  cores: number | null;
  memoryGb: number | null;
  isTv: boolean;
  kind: DeviceKind;
  saveData: boolean;
}

export function resolvePerformanceMode(input: PerformanceModeInput): PerformanceMode {
  const limitedCpu = input.cores !== null && input.cores <= 2;
  const limitedMemory = input.memoryGb !== null && input.memoryGb <= 4;
  const tvUnverifiedMemory = (input.isTv || input.kind === 'android-tv-box')
    && (input.memoryGb === null || input.memoryGb <= 4);
  return limitedCpu || limitedMemory || tvUnverifiedMemory || input.saveData ? 'lite' : 'balanced';
}

export interface DeviceProfile {
  kind: DeviceKind;
  label: string;
  platform: string;
  isTv: boolean;
  supportsRemote: boolean;
  performanceMode: PerformanceMode;
  cores: number | null;
  memoryGb: number | null;
  touch: boolean;
  connection: string;
  storageAvailable: boolean;
}

export interface PlaybackEngineProfile {
  isLowPower: boolean;
  preferNativeHls: boolean;
  enableWorker: boolean;
  maxBufferLength: number;
  maxMaxBufferLength: number;
  backBufferLength: number;
  maxBufferSize: number;
  maxHeight: number;
  abrDefaultEstimate: number;
  manifestTimeoutMs: number;
  fragTimeoutMs: number;
  stallTimeoutMs: number;
}

export function classifyDeviceKind(userAgent: string, platform: string, touch: boolean, maxTouchPoints = 0): DeviceKind {
  const isAndroid = /android/i.test(userAgent);
  const isFireTv = /fire ?tv|aft[a-z0-9]+/i.test(userAgent);
  const isTv = isFireTv || /android tv|google.?tv|googletv|bravia|smart[- ]?tv|tizen|web0s|webos|hbbtv|appletv/i.test(userAgent);
  const isTablet = /ipad|tablet|playbook|silk/i.test(userAgent)
    || (platform === 'MacIntel' && maxTouchPoints > 1)
    || (isAndroid && !/mobile/i.test(userAgent) && touch);
  const isMobile = !isTablet && (/mobile|iphone|ipod|windows phone/i.test(userAgent) || (isAndroid && /mobile/i.test(userAgent)));

  if (isFireTv || (isAndroid && !isMobile && !isTablet)) return 'android-tv-box';
  if (isTv) return 'smart-tv';
  if (isTablet) return 'tablet';
  if (isMobile) return 'mobile';
  return userAgent ? 'desktop' : 'unknown';
}

export function detectDeviceProfile(): DeviceProfile {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const platform = typeof navigator !== 'undefined' ? navigator.platform || 'Desconocida' : 'Desconocida';
  const cores = typeof navigator !== 'undefined' && Number.isFinite(navigator.hardwareConcurrency)
    ? navigator.hardwareConcurrency
    : null;
  const memoryGb = typeof navigator !== 'undefined'
    ? (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null
    : null;
  const touch = typeof navigator !== 'undefined'
    && (navigator.maxTouchPoints > 0 || (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches));
  const isFireTv = /fire ?tv|aft[a-z0-9]+/i.test(ua);
  const isTv = isFireTv || /android tv|google.?tv|googletv|bravia|smart[- ]?tv|tizen|web0s|webos|hbbtv|appletv/i.test(ua);
  const maxTouchPoints = typeof navigator !== 'undefined' ? navigator.maxTouchPoints : 0;
  const kind = classifyDeviceKind(ua, platform, touch, maxTouchPoints);

  let storageAvailable = false;
  if (typeof window !== 'undefined') {
    try {
      const key = '__miltvplus_startup_check__';
      window.localStorage.setItem(key, '1');
      window.localStorage.removeItem(key);
      storageAvailable = true;
    } catch {
      storageAvailable = false;
    }
  }

  const connectionInfo = typeof navigator !== 'undefined'
    ? (navigator as Navigator & {
        connection?: { effectiveType?: string; saveData?: boolean };
      }).connection
    : undefined;
  const connection = connectionInfo?.saveData
    ? 'Ahorro de datos'
    : connectionInfo?.effectiveType?.toUpperCase() ?? 'No disponible';

  const saveData = Boolean(connectionInfo?.saveData);
  const performanceMode = resolvePerformanceMode({ cores, memoryGb, isTv, kind, saveData });

  const labels: Record<DeviceKind, string> = {
    'smart-tv': 'Smart TV',
    'android-tv-box': 'Android TV Box / dispositivo Android',
    mobile: 'Teléfono móvil',
    tablet: 'Tablet',
    desktop: 'PC / Notebook',
    unknown: 'Dispositivo no identificado',
  };

  return {
    kind,
    label: isFireTv ? 'Amazon Fire TV' : labels[kind],
    platform,
    isTv,
    supportsRemote: isTv || kind === 'android-tv-box' || kind === 'desktop',
    performanceMode,
    cores,
    memoryGb,
    touch,
    connection,
    storageAvailable,
  };
}

export function getPlaybackEngineProfile(profile: DeviceProfile): PlaybackEngineProfile {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isIosWebkit = /iphone|ipad|ipod/i.test(ua) && !/crios|fxios/i.test(ua);
  const isLowPower = profile.performanceMode === 'lite';
  const enableWorker = profile.cores === null ? !isLowPower : profile.cores > 2;

  if (profile.kind === 'smart-tv' || profile.kind === 'android-tv-box') {
    return {
      isLowPower,
      preferNativeHls: false,
      enableWorker,
      maxBufferLength: 12,
      maxMaxBufferLength: 18,
      backBufferLength: 8,
      maxBufferSize: 14 * 1000 * 1000,
      maxHeight: isLowPower ? 720 : 1080,
      abrDefaultEstimate: 900_000,
      manifestTimeoutMs: 12_000,
      fragTimeoutMs: 16_000,
      stallTimeoutMs: 10_000,
    };
  }

  if (profile.kind === 'mobile' || profile.kind === 'tablet') {
    return {
      isLowPower,
      preferNativeHls: isIosWebkit,
      enableWorker,
      maxBufferLength: isLowPower ? 12 : 16,
      maxMaxBufferLength: isLowPower ? 18 : 24,
      backBufferLength: isLowPower ? 8 : 14,
      maxBufferSize: (isLowPower ? 16 : 22) * 1000 * 1000,
      maxHeight: isLowPower ? 720 : 1080,
      abrDefaultEstimate: isLowPower ? 900_000 : 1_400_000,
      manifestTimeoutMs: 12_000,
      fragTimeoutMs: 16_000,
      stallTimeoutMs: 9_000,
    };
  }

  return {
    isLowPower,
    preferNativeHls: false,
    enableWorker,
    maxBufferLength: isLowPower ? 14 : 20,
    maxMaxBufferLength: isLowPower ? 22 : 32,
    backBufferLength: isLowPower ? 10 : 18,
    maxBufferSize: (isLowPower ? 18 : 28) * 1000 * 1000,
    maxHeight: isLowPower ? 720 : 1080,
    abrDefaultEstimate: isLowPower ? 1_100_000 : 2_000_000,
    manifestTimeoutMs: 12_000,
    fragTimeoutMs: 16_000,
    stallTimeoutMs: 9_000,
  };
}
