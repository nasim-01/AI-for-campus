self.addEventListener('push', (event) => {
  if (!event.data) return
  const {title, body, id, user} = event.data.json()
  event.waitUntil(self.registration.showNotification(title, { body, tag: id, data: {user} }))
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(clients.openWindow('/notifications?profile=' + encodeURIComponent(event.notification.data.user)))
})
