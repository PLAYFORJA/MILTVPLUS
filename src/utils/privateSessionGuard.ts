/** A private +18 session is invalid as soon as navigation leaves its isolated section. */
export function shouldLockPrivateSessionOnNavigation(activeTab: string, nextTab: string): boolean {
  return activeTab === 'zona-privada' && nextTab !== 'zona-privada';
}
