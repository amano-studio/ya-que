// Red primero (con 3 s de margen) y copia local si no hay conexión.
const CACHE = 'yaque-v1';
const FILES = ['./', 'app.css', 'parse.js', 'app.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png', 'fonts/gabarito.woff2', 'fonts/figtree.woff2'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('yaque-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const key = r.mode === 'navigate' ? './' : r;
  const net = fetch(r).then(async res => {
    if (res.ok) await (await caches.open(CACHE)).put(key, res.clone());
    return res;
  });
  e.waitUntil(net.catch(() => {}));
  const saved = () => caches.match(key);
  e.respondWith(Promise.race([net, new Promise(ok => setTimeout(ok, 3000))])
    .then(async res => res || await saved() || net)
    .catch(async () => await saved() || Response.error()));
});
