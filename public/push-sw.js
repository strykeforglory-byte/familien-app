// Part of the service worker: shows reminders and opens the app when one is tapped.
self.addEventListener('push', (event) => {
  const { title, body, tag } = event.data.json()
  event.waitUntil(self.registration.showNotification(title, { body, tag, renotify: true, icon: 'icon-192.png', badge: 'badge-96.png', lang: 'de' }))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil((async () => {
    const [open] = await self.clients.matchAll({ type: 'window' })
    if (open) return open.focus()
    return self.clients.openWindow(self.registration.scope)
  })())
})
