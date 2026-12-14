const prefix = "gryphon:" + self.registration.scope;
const version = prefix + "v9.2";
const assets = [
  "./",
  "index.html",
  "events/2026new.json",
  "events/2026chcmp.json",
  "style.css",
  "vendor/encode.js",
  "vendor/jsQR.js",
  "season.js",
  "field.js",
  "api.js",
  "event.js",
  "model.js",
  "matches.js",
  "board.js",
  "transfer.js",
  "insights.js",
  "app.js",
  "storage.js","live.js",
  "install.js",
  "manifest.webmanifest",
  "logo.png",
  "icon-192.png",
  "icon-512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((c) => c.addAll(assets))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith(prefix) && k !== version)
            .map((k) => caches.delete(k)),
        ),
      ),
  ),
);
self.addEventListener("fetch", (e) => {
  if (
    e.request.method !== "GET" ||
    !assets.some(
      (path) => new URL(path, self.registration.scope).href === e.request.url,
    )
  )
    return;
  e.respondWith(
    caches
      .open(version)
      .then(async (c) => (await c.match(e.request)) || fetch(e.request)),
  );
});
