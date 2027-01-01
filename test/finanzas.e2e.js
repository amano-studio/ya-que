const {chromium} = require('playwright'), path = require('path'), assert = require('assert'), http = require('http'), fs = require('fs');
const root = path.join(__dirname, '../finanzas'), shots = process.env.SHOTS, tipo = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2'};
const srv = http.createServer((q, r) => { const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : path.normalize(u)); fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, {'content-type': tipo[path.extname(f)] || ''}).end(d)); });
(async () => {
  await new Promise(ok => srv.listen(0, ok)); const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = [];
  const abre = async o => { const c = await b.newContext(o), p = await c.newPage(); p.setDefaultTimeout(5000); p.on('pageerror', e => errs.push(e.message)); return p; };
  const foto = async (p, n) => shots && p.screenshot({path: `${shots}/${n}.png`, fullPage: true});
  const cabe = async p => { for (const v of ['resumen', 'mes', 'proyeccion', 'datos']) { await p.goto(url + '#' + v); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), v); } };
  const g = await abre({viewport: {width: 1100, height: 800}}); await cabe(g);
  for (const v of ['resumen', 'proyeccion']) { await g.goto(url + '#' + v); await foto(g, 'g-' + v); }
  const o = await abre({viewport: {width: 360, height: 760}, colorScheme: 'dark'}); await cabe(o);
  for (const v of ['resumen', 'mes', 'proyeccion', 'datos']) { await o.goto(url + '#' + v); await foto(o, 'm-' + v); }
  // datos propios
  const p = await abre({viewport: {width: 800, height: 900}, timezoneId: 'Europe/Madrid'}); await p.goto(url);
  assert.match(await p.innerText('#titular'), /Coche pagado en/);
  await p.click('[data-do=mio]'); await p.fill('#k-sueldo', '1.400,50'); await p.fill('#faf0', '500'); await p.fill('#daf0,#dad0', '300');
  await p.fill('#k-coche-saldo', '5000'); await p.fill('#k-coche-cuota', '150'); await p.fill('#k-coche-tin', '6,5'); await p.fill('#k-colchon', '600');
  assert.match(await p.innerText('#libre'), /451/); await p.reload(); assert.equal(await p.inputValue('#k-sueldo'), '1400,5'); assert.equal(await p.isVisible('#aviso'), false);
  // apuntar, borrar, deshacer
  await p.click('nav a[href="#mes"]'); await p.fill('#fi', '12,30'); await p.fill('#fn', '<b>Pan'); await p.click('#fa .pri'); assert.match(await p.innerText('#movs'), /<b>Pan/);
  await p.click('#movs .x'); assert.match(await p.innerText('#movs'), /no hay apuntes/); await p.click('#toast button'); assert.match(await p.innerText('#movs'), /12,30/);
  // proyección
  await p.click('nav a[href="#proyeccion"]'); const t0 = await p.innerText('#pt'); await p.locator('#mej').fill('100'); assert.notEqual(await p.innerText('#pt'), t0); assert.match(await p.innerText('#mejh'), /antes/);
  await p.fill('#en', 'Avería'); await p.fill('#ea', '400'); await p.click('#fe button'); assert.match(await p.innerText('#evs'), /-400/);
  await p.hover('#gr'); assert.match(await p.innerText('#tip'), /Colchón/); await foto(p, 'p-proy'); await p.click('#evs .x');
  await p.fill('#k-extra', '350'); assert.match(await p.innerText('#qr'), /Te ahorras .* antes/); assert.ok(await p.locator('#qt tbody tr').count() > 10); await foto(p, 'p-quita');
  // cerrar el mes y deshacer
  await p.click('nav a[href="#resumen"]'); await p.click('[data-do=cerrar]'); assert.match(await p.inputValue('#cc'), /^2\d\d/); await foto(p, 'p-cierre'); await p.click('#cierre .pri');
  assert.match(await p.innerText('#plan'), /ya está cerrado/); assert.match(await p.innerText('#metas'), /Has quitado/); await foto(p, 'p-cerrado');
  await p.click('nav a[href="#proyeccion"]'); await p.click('nav a[href="#resumen"]'); await p.click('#toast button'); assert.equal(await p.isVisible('[data-do=cerrar]'), true);
  // nube simulada: otro dispositivo recibe los datos, y un cambio cruzado pregunta
  const falso = datos => { const D = datos; let next; window.escrito = []; window.manda = d => next({exists: !!d, data: () => d, metadata: {}});
    window.claude = {use: async n => n === 'user' ? {id: async () => 'u1'} : n === 'db' ? {doc: r => ({onSnapshot: f => { next = f; window.ruta = r; setTimeout(() => window.manda(D), 100); }, set: async d => { window.escrito.push(d); }})} : null}; };
  const n = await abre({viewport: {width: 800, height: 900}}); await n.addInitScript(falso, {v: 1, ts: 5, sueldo: 1777, coche: {saldo: 1000, cuota: 100}}); await n.goto(url + '#datos');
  await n.waitForFunction(() => document.getElementById('k-sueldo').value === '1777'); assert.equal(await n.evaluate(() => window.ruta), 'data/users/u1/plan'); assert.equal(await n.evaluate(() => window.escrito.length), 0);
  await n.fill('#k-sueldo', '1800'); await n.waitForFunction(() => window.escrito.at(-1)?.sueldo === 1800);
  await n.fill('#k-sueldo', '1900'); await n.evaluate(() => window.manda({v: 1, ts: Date.now() + 9e5, sueldo: 2000})); assert.match(await n.innerText('#aviso'), /otro dispositivo/);
  await n.click('[data-do=este]'); await n.waitForFunction(() => window.escrito.at(-1)?.sueldo === 1900); assert.equal(await n.isVisible('#aviso'), false);
  assert.deepEqual(errs, []); console.log('finanzas: bien'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
