const prefix = "offday:" + self.registration.scope + ":";
const name = prefix + version;
const paths = files.map((f) => new URL(f, self.registration.scope).href);
self.addEventListener("install", (event) =>
  event.waitUntil(
    (async () => {
      const cache = await caches.open(name);
      for (let i = 0; i < paths.length; i += 8)
        await cache.addAll(
          paths
            .slice(i, i + 8)
            .map((url) => new Request(url, { cache: "reload" })),
        );
    })(),
  ),
);
self.addEventListener("activate", (event) =>
  event.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith(prefix) && key !== name) await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (event) => {
  const r = event.request;
  if (r.method !== "GET" || !r.url.startsWith(self.registration.scope)) return;
  const url =
    r.mode === "navigate"
      ? new URL("index.html", self.registration.scope).href
      : r.url;
  if (!paths.includes(url)) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(name);
      const saved = await cache.match(url);
      if (saved) return saved;
      const response = await fetch(url);
      if (response.ok) await cache.put(url, response.clone());
      return response;
    })(),
  );
});
self.addEventListener("message", (e) => {
  if (!["audit", "repair"].includes(e.data)) return;
  e.waitUntil(
    (async () => {
      try {
        const cache = await caches.open(name);
        const keys = new Set((await cache.keys()).map((k) => k.url));
        const missing = paths.filter((url) => !keys.has(url));
        if (e.data === "repair") {
          for (let i = 0; i < missing.length; i += 6)
            await cache.addAll(missing.slice(i, i + 6));
        }
        e.ports[0].postMessage({
          total: files.length,
          missing: e.data === "repair" ? 0 : missing.length,
        });
      } catch {
        e.ports[0].postMessage(null);
      }
    })(),
  );
});
