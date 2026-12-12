function getSafeNotificationTarget(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//')) return '/';
  try {
    const parsed = new URL(value, self.location.origin);
    if (parsed.origin !== self.location.origin) return '/';
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return '/';
  }
}

self.addEventListener('push', (event) => {
  let payload = {};
  try {
    payload = event.data ? event.data.json() : {};
  } catch {
    payload = { body: event.data ? event.data.text() : '' };
  }
  const title = typeof payload.title === 'string' && payload.title.trim()
    ? payload.title.slice(0, 100)
    : 'MILTVPLUS';
  const body = typeof payload.body === 'string' ? payload.body.slice(0, 240) : 'Tenés una novedad disponible.';
  const target = getSafeNotificationTarget(payload.url);
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    data: { target },
    tag: typeof payload.tag === 'string' ? payload.tag.slice(0, 80) : 'miltvplus-notification',
    renotify: false,
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const target = event.notification.data && typeof event.notification.data.target === 'string'
    ? event.notification.data.target
    : '/';
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client) await client.navigate(new URL(target, self.location.origin).toString());
        return;
      }
    }
    await self.clients.openWindow(new URL(target, self.location.origin).toString());
  })());
});
