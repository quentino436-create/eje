// Permite abrir la app sin conexión. Las piezas grandes salen de la caché; el resto, de la red si la hay.
const CACHE = "eje-3";
const FIJOS = /\/(vendor|modelo|fuentes|iconos)\//;
const BASE = ["./", "estilo.css", "app.js", "simetria.js", "detector.js", "datos.js", "ejercicios.js", "guia.js", "movimientos.js", "maniqui.js", "corte.js", "cara-base.json",
  "manifest.webmanifest", "iconos/icono-180.png", "fuentes/BarlowCondensed-700.woff2", "fuentes/geist-latin.woff2",
  "vendor/vision_bundle.mjs", "vendor/wasm/vision_wasm_internal.js", "vendor/wasm/vision_wasm_internal.wasm", "modelo/face_landmarker.task", 
  "modelo/muneco.bin", "modelo/grupos.png", "modelo/musculo-color.jpg", "modelo/musculo-relieve.jpg", "modelo/piel-color.jpg", "modelo/piel-relieve.jpg"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((n) => n !== CACHE).map((n) => caches.delete(n)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE), guardado = await c.match(e.request, { ignoreSearch: true });
    if (guardado && FIJOS.test(url.pathname)) return guardado;
    try { const r = await fetch(e.request); if (r.ok) await c.put(e.request, r.clone()); return r; }
    catch { return guardado ?? Response.error(); }
  })());
});
