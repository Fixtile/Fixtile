
const CACHE_NAME = "fixtile-v2";
const IMAGE_CACHE_NAME = "fixtile-images-v1";

const APP_FILES = [
  "/Fixtile/",
  "/Fixtile/index.html",
  "/Fixtile/manifest.json"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_FILES);
    })
  );

  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter(
            (key) =>
              key !== CACHE_NAME &&
              key !== IMAGE_CACHE_NAME
          )
          .map((key) => caches.delete(key))
      )
    )
  );

  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const url = new URL(event.request.url);

  if (event.request.method !== "GET") {
    return;
  }

  // Supabase uploaded image caching
  if (
    url.origin === "https://gdslnkrtdjaecrjthljo.supabase.co" &&
    url.pathname.startsWith(
      "/storage/v1/object/public/fixtile/"
    )
  ) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(IMAGE_CACHE_NAME);

        try {
          const response = await fetch(event.request);

          if (response.ok) {
            await cache.put(event.request, response.clone());
          }

          return response;
        } catch (error) {
          const cached = await cache.match(event.request);

          if (cached) {
            return cached;
          }

          return new Response("", {
            status: 504,
            statusText: "Offline image unavailable"
          });
        }
      })()
    );

    return;
  }

  // Existing app caching
  if (
    url.origin !== self.location.origin ||
    url.pathname.startsWith("/Fixtile/admin/")
  ) {
    return;
  }

  event.respondWith(
    fetch(event.request).catch(() =>
      caches.match(event.request).then((cached) => {
        return cached || caches.match("/Fixtile/");
      })
    )
  );
});
