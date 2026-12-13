export type ScreenModePreference = 'auto' | 'light' | 'dark';
export type ResolvedScreenMode = 'light' | 'dark';

export function resolveScreenModePreference(
  preference: ScreenModePreference,
  systemPrefersLight: boolean,
): ResolvedScreenMode {
  if (preference === 'auto') return systemPrefersLight ? 'light' : 'dark';
  return preference;
}
