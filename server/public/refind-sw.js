self.addEventListener('push', (event) => {
  if (!event.data) return
  const {title, body, id} = event.data.json()
  event.waitUntil(self.registration.showNotification(title, { body, tag: id }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(clients.openWindow('/notifications'))
})
