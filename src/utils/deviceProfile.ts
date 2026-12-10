export type DeviceKind = 'smart-tv' | 'android-tv-box' | 'mobile' | 'tablet' | 'desktop' | 'unknown';
export type PerformanceMode = 'balanced' | 'lite';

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

export function detectDeviceProfile(): DeviceProfile {
  const ua = navigator.userAgent || '';
  const platform = navigator.platform || 'Desconocida';
  const cores = Number.isFinite(navigator.hardwareConcurrency) ? navigator.hardwareConcurrency : null;
  const memoryGb = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? null;
  const touch = navigator.maxTouchPoints > 0 || (typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  const isAndroid = /android/i.test(ua);
  const isFireTv = /fire ?tv|aft[a-z0-9]+/i.test(ua);
  const isTv = isFireTv || /android tv|google.?tv|googletv|bravia|smart[- ]?tv|tizen|web0s|webos|hbbtv|appletv/i.test(ua);
  const isTablet = /ipad|tablet|playbook|silk/i.test(ua) || (platform === 'MacIntel' && navigator.maxTouchPoints > 1) || (isAndroid && !/mobile/i.test(ua) && touch);
  const isMobile = !isTablet && (/mobile|iphone|ipod|windows phone/i.test(ua) || (isAndroid && /mobile/i.test(ua)));
  const kind: DeviceKind = isFireTv
    ? 'android-tv-box'
    : isTv
      ? 'smart-tv'
      : isAndroid && !isMobile && !isTablet
        ? 'android-tv-box'
        : isTablet
          ? 'tablet'
          : isMobile
            ? 'mobile'
            : ua
              ? 'desktop'
              : 'unknown';

  let storageAvailable = false;
  try {
    const key = '__miltvplus_startup_check__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    storageAvailable = true;
  } catch {
    storageAvailable = false;
  }

  const connectionInfo = (navigator as Navigator & {
    connection?: { effectiveType?: string; saveData?: boolean };
  }).connection;
  const connection = connectionInfo?.saveData
    ? 'Ahorro de datos'
    : connectionInfo?.effectiveType?.toUpperCase() ?? 'No disponible';

  const limitedCpu = cores !== null && cores <= 2;
  const limitedMemory = memoryGb !== null && memoryGb <= 4;
  const saveData = Boolean(connectionInfo?.saveData);
  const performanceMode: PerformanceMode = limitedCpu || limitedMemory || saveData ? 'lite' : 'balanced';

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
