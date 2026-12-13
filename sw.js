/*
 * Flute Phone service worker: shows push notifications (missed calls, voicemails, texts) when Flute Phone
 * isn't open. Sent by the server (serverless/functions/lib/push.private.js).
 *
 * Served from two places:
 *   https://<app>.twil.io/sw.js     this file, registered when the app is opened directly
 *   https://<WEB_DOMAIN>/sw.js      a copy published by `bun run deploy` (scripts/pages.ts), registered by
 *                                   wrapper/index.html. The copy has the line below set to the app's address.
 */
const APP_ORIGIN = "https://ttphone-3605.twil.io";
const ICON = `${APP_ORIGIN}/logo192.png`;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

// Safari cancels the subscription of a site whose pushes don't show anything, so there it always shows.
const mustShow = /AppleWebKit/.test(navigator.userAgent) && !/Chrome|Chromium|Edg|Android/.test(navigator.userAgent);

self.addEventListener('push', (event) => {
  let d = {};
  try {
    d = event.data ? event.data.json() : {};
  } catch (err) {
    d = { body: event.data ? event.data.text() : '' };
  }
  event.waitUntil(
    (async () => {
      // Flute Phone is in front: it shows its own alert, so don't pop up a second one.
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      if (!mustShow && windows.some((w) => w.focused && w.visibilityState === 'visible')) return;
      const tag = d.tag ? String(d.tag).slice(0, 100) : undefined;
      await self.registration.showNotification(String(d.title || 'Flute Phone').slice(0, 200), {
        body: d.body ? String(d.body).slice(0, 500) : undefined,
        tag,
        renotify: !!(tag && d.renotify),
        silent: !!d.silent,
        icon: ICON,
        badge: ICON,
        timestamp: d.at ? Date.parse(d.at) : Date.now(),
        data: { view: d.view || null },
      });
    })(),
  );
});

// Clicking one brings Flute Phone to the front, or opens it.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      const open = windows.find((w) => new URL(w.url).origin === self.location.origin);
      if (open) return open.focus();
      return self.clients.openWindow(self.registration.scope);
    })(),
  );
});
