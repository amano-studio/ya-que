// Imita GitHub Pages: 10 minutos de caché y, a ratos, archivos de la versión anterior.
const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), assert = require('assert');
const setVersion = require('../tools/version.js');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'yaque-'));
fs.cpSync(path.join(__dirname, '../docs'), dir, {recursive: true});
const type = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
const stale = {};
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0], f = u === '/' ? 'index.html' : u.slice(1);
  try { const d = stale[f] || fs.readFileSync(path.join(dir, f)); r.writeHead(200, {'content-type': type[path.extname(f)], 'cache-control': 'max-age=600'}).end(d); } catch { r.writeHead(404).end(); }
});
const release = v => { const f = path.join(dir, 'app.css'); fs.writeFileSync(f, fs.readFileSync(f, 'utf8') + `\n:root{--v:"${v}"}`); setVersion(dir, v); };
(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), c = await b.newContext();
  let p = await c.newPage(); p.setDefaultTimeout(8000);
  const seen = () => p.evaluate(() => [document.getElementById('ver').textContent.slice(8), getComputedStyle(document.documentElement).getPropertyValue('--v').replace(/"/g, '')]);
  await p.goto(url); await p.waitForFunction(() => navigator.serviceWorker.controller);
  await p.click('#add'); await p.fill('#t', 'Dato que no se pierde'); await p.click('#f .main'); await p.click('#sn');
  // Versión a medias en el servidor: se queda la anterior, entera.
  const old = fs.readFileSync(path.join(dir, 'app.css')); release('9.0'); stale['app.css'] = old;
  const base = await seen(); await p.reload(); await p.waitForTimeout(1500);
  assert.deepEqual(await seen(), base);
  // El servidor ya está al día: al abrirla de nuevo se actualiza sola y entera.
  delete stale['app.css']; await p.close(); p = await c.newPage(); p.setDefaultTimeout(8000); await p.goto(url);
  await p.waitForFunction(() => document.getElementById('ver')?.textContent.endsWith('9.0'));
  assert.deepEqual(await seen(), ['9.0', '9.0']);
  assert.match(await p.innerText('main'), /Dato que no se pierde/);
  // A medias de escribir: no recarga hasta cerrar y volver.
  await p.click('#add'); await p.fill('#t', 'Sin guardar'); release('9.1');
  await p.evaluate(() => navigator.serviceWorker.getRegistration().then(r => r.update())); await p.waitForTimeout(1500);
  assert.equal(await p.inputValue('#t'), 'Sin guardar');
  await p.close(); p = await c.newPage(); await p.goto(url); assert.deepEqual(await seen(), ['9.1', '9.1']);
  console.log('actualizaciones correctas'); await b.close(); srv.close(); srv.closeAllConnections(); fs.rmSync(dir, {recursive: true});
})().catch(e => { console.error(e); process.exit(1); });
