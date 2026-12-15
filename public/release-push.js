self.addEventListener('push', (event) => {
  let data;
  try {
    data = event.data?.json()?.data;
  } catch {
    return;
  }
  if (data?.kind === 'artengus-release')
    event.waitUntil(
      self.registration.showNotification('Artengus · Release radar', {
        body: 'A title on your radar is scheduled for release. Open My cinema to check.',
        icon: '/icon-192.png',
        tag: 'artengus-release',
      }),
    );
});
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/'));
});
