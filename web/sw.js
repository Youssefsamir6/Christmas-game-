self.addEventListener('push', (e) => {
  const d = e.data ? e.data.json() : { title: 'Noelverse', body: '' };
  const tasks = [
    self.registration.showNotification(d.title, { body: d.body, icon: 'icon-192.png', badge: 'icon-192.png' })
  ];
  if (self.navigator && 'setAppBadge' in self.navigator) {
    tasks.push(self.navigator.setAppBadge().catch(() => { }));
  }
  e.waitUntil(Promise.all(tasks));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil(clients.matchAll({ type: 'window' }).then((w) => (w[0] ? w[0].focus() : clients.openWindow('./'))));
});
