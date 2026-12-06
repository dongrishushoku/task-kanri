// バックグラウンド通知を受け取るためのサービスワーカー
importScripts(
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js',
  'https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js',
  './firebase-config.js'
);
firebase.initializeApp(self.FIREBASE_CONFIG);
firebase.messaging();
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL('./', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then(ws => {
    for (const w of ws) if (w.url.startsWith(url) && 'focus' in w) return w.focus();
    return clients.openWindow(url);
  }));
});
