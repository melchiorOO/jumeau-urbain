// Service worker minimal : le site s'ouvre même sans réseau (page de secours), l'API n'est jamais mise en cache.
const CACHE = "miciud-v3";
const ESSENTIEL = ["/", "/signaler", "/hors-ligne", "/icone.svg", "/accueil/plan-aix.svg", "/accueil/plan-aix-nuit.svg", "/manifest.webmanifest"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ESSENTIEL)).catch(() => undefined));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || url.pathname.startsWith("/api/")) return;
  if (e.request.mode === "navigate") {
    // Réseau d'abord ; sans réseau, la version gardée ou la page hors ligne.
    e.respondWith(
      fetch(e.request)
        .then((r) => {
          const copie = r.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copie));
          return r;
        })
        .catch(() => caches.match(e.request).then((r) => r || caches.match("/hors-ligne"))),
    );
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/accueil/") || url.pathname.startsWith("/exemples/") || url.pathname.startsWith("/vendor/")) {
    e.respondWith(
      caches.match(e.request).then(
        (r) =>
          r ||
          fetch(e.request).then((rep) => {
            const copie = rep.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copie));
            return rep;
          }),
      ),
    );
  }
});
