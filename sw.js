// Bei Änderungen an App-Dateien die Version erhöhen.
const CACHE = "clean-streak-v7";
const CORE = [
  "./index.html", "./style.css", "./storage.js", "./app.js", "./manifest.webmanifest",
  "./icon-192.png", "./icon-512.png", "./apple-touch-icon.png", "./icon.svg",
  "./font-atkinson-400.woff2", "./font-atkinson-700.woff2", "./font-bricolage-500.woff2",
  "./font-bricolage-700.woff2", "./font-jetbrains-500.woff2"
];

self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE.map(path => new Request(path, {cache:"reload"})))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => /^clean-streak-v\d+$/.test(key) && key !== CACHE)
    .map(key => caches.delete(key))
  )).then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const key = request.mode === "navigate" ? "./index.html" : request;
  event.respondWith(caches.open(CACHE).then(cache => cache.match(key))
    .then(hit => hit || fetch(request)));
});
