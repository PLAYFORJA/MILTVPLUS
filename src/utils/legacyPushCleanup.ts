/**
 * Removes legacy Web Push subscriptions after notifications are retired.
 * The PWA service worker remains registered for offline application support.
 */
export async function cleanupLegacyPushSubscription(): Promise<void> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  try {
    const registration = await navigator.serviceWorker.ready;
    const subscription = await registration.pushManager.getSubscription();
    if (subscription) await subscription.unsubscribe();
  } catch {
    // Best-effort cleanup; MILTVPLUS no longer registers or sends push.
  }
}
