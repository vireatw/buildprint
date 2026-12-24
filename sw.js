/* 築跡 — notifications only. No fetch handler on purpose: pages must always come fresh from the site. */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('push', e => {
  let m = {}; try { m = e.data.json(); } catch (x) { /* an unreadable message still has to show something */ }
  e.waitUntil(self.registration.showNotification(m.title || '築跡', { body: m.body || '有新的提醒，打開看看。', tag: m.tag || 'bp', icon: '/icon-512.png?v=6', badge: '/favicon-192.png', lang: 'zh-Hant-TW', data: { to: m.to === 'report' ? 'report' : 'today' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close(); const to = (e.notification.data || {}).to || 'today';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => {
    const w = L.find(c => new URL(c.url).pathname.endsWith('/app.html'));
    if (w) { w.postMessage({ bpGo: to }); return w.focus(); }
    return self.clients.openWindow('/app.html#' + to);
  }));
});
