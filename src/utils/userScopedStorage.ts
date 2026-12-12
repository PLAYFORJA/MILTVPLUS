export function getUserScopedStorageKey(storageKey: string, userId: string | null | undefined): string {
  const normalizedUserId = typeof userId === 'string' ? userId.trim() : '';
  return normalizedUserId ? `${storageKey}:${normalizedUserId}` : storageKey;
}

/**
 * Guest data may be adopted by a newly signed-in account, but data already
 * associated with a different account must never be restored into this session.
 */
export function canReuseCachedUserData(
  cachedUserId: string | null | undefined,
  currentUserId: string | null | undefined,
): boolean {
  const cached = typeof cachedUserId === 'string' && cachedUserId.trim()
    ? cachedUserId.trim()
    : null;
  const current = typeof currentUserId === 'string' && currentUserId.trim()
    ? currentUserId.trim()
    : null;
  return cached === null || cached === current;
}
