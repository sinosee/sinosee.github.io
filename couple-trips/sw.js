const CACHE = "couple-trips-v2";
const ASSETS = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./db.js",
  "./art.js",
  "./manifest.webmanifest",
  "./assets/cover.webp",
  "./assets/cover.jpg",
  "./assets/bunny.webp",
  "./assets/bunny.png",
  "./assets/kitten.webp",
  "./assets/kitten.png",
  "./assets/puppy.webp",
  "./assets/puppy.png",
  "./icons/apple-touch-icon.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/favicon-32.png",
  "./fonts/fonts.css",
  "./fonts/ZenMaruGothic-Medium.woff2",
  "./fonts/ZenMaruGothic-Bold.woff2",
  "./fonts/Huninn-Regular.woff2",
  "./fonts/Quicksand.woff2",
  "./fonts/nunito-600-1.woff2",
  "./fonts/nunito-700-3.woff2",
  "./fonts/nunito-800-5.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE && key.startsWith("couple-trips-")).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.includes("/couple-trips/")) return;
  event.respondWith(
    caches.match(req).then((cached) => {
      const fetched = fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((cache) => cache.put(req, copy));
          }
          return res;
        })
        .catch(() => cached);
      return cached || fetched;
    })
  );
});
