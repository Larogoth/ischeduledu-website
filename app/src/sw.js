// Works offline by keeping the whole app on the device. VERSION and FILES are filled in at build
// time (see vite.shared.ts), so every deploy is a new worker and people get offered the update.
const VERSION = "__VERSION__";
const FILES = __FILES__;
const HOME = "__HOME__";
/** The app and the school schedule maker each keep their own copies: "app-…" and "school-…". */
const KIND = `${HOME.slice(1, -1)}-`;
const CACHE = KIND + VERSION;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith(KIND) && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (e) => {
  if (e.data === "update") self.skipWaiting();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || !url.pathname.startsWith(HOME)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(e.request.mode === "navigate" ? HOME : e.request, { ignoreSearch: true });
    return hit ?? fetch(e.request);
  })());
});

self.addEventListener("push", (e) => {
  e.waitUntil((async () => {
    const at = e.data ? e.data.json().at : 0;
    const saved = await (await caches.open("bell-words")).match("/app/bell-words.json");
    const words = (saved ? await saved.json() : {})[at] ?? { title: "Class bell", body: "Open iSchedulEDU to see what's next." };
    await self.registration.showNotification(words.title, {
      body: words.body, tag: `bell-${at}`, icon: "/app/icons/icon-192-v1.png", badge: "/app/icons/badge-v1.png", vibrate: [300, 150, 300, 150, 300],
    });
  })());
});

self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: "window" })).find((c) => new URL(c.url).pathname.startsWith(HOME));
    return open ? open.focus() : self.clients.openWindow(HOME);
  })());
});
