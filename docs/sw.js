// Cada versión se descarga entera y se comprueba archivo a archivo antes de usarse:
// si algo no coincide, se sigue con la anterior. La línea siguiente la escribe tools/version.js.
const VERSION = '1.6.1-7fa05452', FILES = {"./":"2a9bccd749827699f86c0b4c37e8fbedd1a1ab3506ad2d65ee9fff5f1ba779ca","app.css":"64ba9990b0cc19e31186475fa11eccf76437feb1ca4929c3bbf6e27ea2104821","parse.js":"b05d9befb1c89e88dcf384c6b3c1e776c555a8f61078723dfd0fdf7f1724acf9","app.js":"6e2ff0a481b5297deef9560e13d6f5e1f594d125ce96291161823a8d237634b2","manifest.webmanifest":"8836879943b125543d77f5114d9d6b63d41e5a6231bb18221c9776564dc2516d","icon-180.png":"06b6ac72761941e2d6af845c05c60d55b61cd1fe857fa290cdc74e8e7fea2f9d","icon-192.png":"fe7afd2c51a4c478ba592a985b8a8ef6bd02357fe1d93205c0808436974791ba","icon-512.png":"93ad69b21affa5f6f8014158478e08c73abe465802ee730223761a7fbd6239bb","fonts/gabarito.woff2":"1efc5d2cf09e94c43d9597559d1c6b9eb0def0ab31732c1e0eec83dfaa648978","fonts/figtree.woff2":"4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd"};
const CACHE = 'yaque-' + VERSION;

async function get(file) {
  const tag = FILES[file].slice(0, 12);
  const res = await fetch(file + '?v=' + tag, {cache: 'reload'});
  if (!res.ok) throw new Error(file + ' ' + res.status);
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', await res.clone().arrayBuffer()));
  if ([...sum].map(b => b.toString(16).padStart(2, '0')).join('') !== FILES[file]) throw new Error(file + ' no es de esta versión');
  return [file, res];
}
self.addEventListener('install', e => e.waitUntil((async () => {
  const all = await Promise.all(Object.keys(FILES).map(get));
  const c = await caches.open(CACHE);
  await Promise.all(all.map(([f, r]) => c.put(f, r)));
  await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('yaque-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(r.mode === 'navigate' ? './' : r)).then(x => x || fetch(r)));
});
