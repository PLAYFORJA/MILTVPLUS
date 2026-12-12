function resolveSameOriginNotificationTarget(value) {
  if (typeof value !== 'string' || !value.startsWith('/') || value.startsWith('//') || value.includes('\\\\')) {
    return self.location.origin + '/';
  }
  try {
    const resolved = new URL(value, self.location.origin);
    return resolved.origin === self.location.origin ? resolved.href : self.location.origin + '/';
  } catch {
    return self.location.origin + '/';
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
  const target = resolveSameOriginNotificationTarget(payload.url);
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
  const target = resolveSameOriginNotificationTarget(
    event.notification.data && event.notification.data.target
  );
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
