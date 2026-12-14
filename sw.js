const prefix = "gryphon:" + self.registration.scope;
const version = prefix + "v9.4";
const assets = [
  "./",
  "index.html", "direct.html",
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
  "app.js?v=94", "charts.js?v=94",
  "storage.js","live.js?v=94",
  "install.js?v=93",
  "manifest.webmanifest",
  "logo.png",
  "icon-192.png",
  "icon-512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((c) => c.addAll(assets.map(path => new Request(new URL(path, self.registration.scope), {cache:"reload"})))).then(() => self.skipWaiting())),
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
  if (e.request.mode === "navigate" && assets.slice(0,3).some(path => new URL(path,self.registration.scope).pathname === new URL(e.request.url).pathname)) {
    e.respondWith(fetch(e.request,{cache:"no-cache"}).then(r=>{if(!r.ok)throw Error("Unavailable");return r}).catch(()=>caches.open(version).then(c=>c.match("index.html"))));
    return;
  }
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
