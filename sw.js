/* FASECA-KB : fonctionnement hors connexion.
   Seuls la page, ses icônes et ses bibliothèques sont gardés ici. Aucune donnée de la base n'est mise en cache. */
const CACHE = "faseca-v1";
const COQUILLE = ["./", "manifest.webmanifest", "icone-192.png", "icone-512.png", "apple-touch-icon.png"];
const SUPABASE = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.js";
const EXCEL = "https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js";
const abs = u => new URL(u, self.registration.scope).href;

self.addEventListener("install", e => e.waitUntil((async () => {
  const c = await caches.open(CACHE);
  await c.addAll([...COQUILLE.map(u => new Request(u, { cache: "reload" })), new Request(SUPABASE, { mode: "cors" })]);
  await self.skipWaiting();
})()));

self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith("faseca-") && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const r = e.request;
  if (r.method !== "GET") return;
  const u = new URL(r.url), page = u.origin + u.pathname;

  // La page : version en ligne en priorité (les mises à jour arrivent), copie locale si le réseau manque
  if (r.mode === "navigate") {
    if (page !== abs("./") && page !== abs("index.html")) return;
    const reseau = fetch(r).then(async x => { if (x.ok) await (await caches.open(CACHE)).put(abs("./"), x.clone()); return x; });
    e.waitUntil(reseau.catch(() => {}));
    e.respondWith((async () => {
      const copie = await caches.match(abs("./"));
      if (!copie) return reseau;
      const lent = new Promise(ok => setTimeout(ok, 5000, copie));
      return Promise.race([reseau.then(x => x.ok ? x : copie), lent]).catch(() => copie);
    })());
    return;
  }

  // Bibliothèques (versions figées) et icônes : copie locale en priorité
  if (r.url === SUPABASE || r.url === EXCEL || COQUILLE.slice(1).some(f => page === abs(f))) {
    e.respondWith((async () => {
      const c = await caches.open(CACHE), copie = await c.match(r.url);
      if (copie) return copie;
      const x = await fetch(r);
      if (x.ok) await c.put(r.url, x.clone());
      return x;
    })());
  }
});
