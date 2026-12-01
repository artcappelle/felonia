// Jeu jouable hors ligne : réseau d'abord, cache en secours.
const CACHE = "felonia-v5";
const CORE = ["./", "index.html", "css/style.css", "js/main.js", "js/data.js", "js/map-data.js", "js/state.js", "js/engine.js", "js/ai.js", "js/events.js", "js/map.js", "js/ui.js", "js/util.js", "js/config.js", "js/cloud.js", "js/account-ui.js", "assets/icon.svg", "manifest.webmanifest"];

self.addEventListener("install", e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  if (e.request.method !== "GET") return;
  e.respondWith(fetch(e.request).then(r => { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); return r; }).catch(() => caches.match(e.request)));
});
