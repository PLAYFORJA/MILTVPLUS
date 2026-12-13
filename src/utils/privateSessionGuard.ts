/** A private +18 session is invalid as soon as navigation leaves its isolated section. */
export function shouldLockPrivateSessionOnNavigation(activeTab: string, nextTab: string): boolean {
  return activeTab === 'zona-privada' && nextTab !== 'zona-privada';
}

/** The private adult section is never accessible until this session has passed its PIN gate. */
export function canEnterPrivateZone(isAdultUnlocked: boolean): boolean {
  return isAdultUnlocked === true;
}
