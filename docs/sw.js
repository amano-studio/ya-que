// Cada versión se descarga entera y se comprueba archivo a archivo antes de usarse:
// si algo no coincide, se sigue con la anterior. La línea siguiente la escribe tools/version.js.
const VERSION = '1.3.1-480f928d', FILES = {"./":"168f2af55cb26f5fff0c209868e69365c1d8dba4ad0122ebc1aaf04b68c737ff","app.css":"c2b5ae7e42cb0e9584f57223618ccc8e25d26e0f4e6407367935b2c870164508","parse.js":"f4900a7209515453337248e350cdb0c94b44a5b95d241f1e39eabfcd915728c1","app.js":"f3ea58a84eb895d44c6ed4e09a3d25cd7febf86f41e39b8652718e21222f5f66","manifest.webmanifest":"8836879943b125543d77f5114d9d6b63d41e5a6231bb18221c9776564dc2516d","icon-180.png":"06b6ac72761941e2d6af845c05c60d55b61cd1fe857fa290cdc74e8e7fea2f9d","icon-192.png":"fe7afd2c51a4c478ba592a985b8a8ef6bd02357fe1d93205c0808436974791ba","icon-512.png":"93ad69b21affa5f6f8014158478e08c73abe465802ee730223761a7fbd6239bb","fonts/gabarito.woff2":"1efc5d2cf09e94c43d9597559d1c6b9eb0def0ab31732c1e0eec83dfaa648978","fonts/figtree.woff2":"4ba7d3d096695818fe0686be4f1e82c6b05134e18a22260336130335027462dd"};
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
