const {chromium} = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '../docs'), shots = process.env.SHOTS;
const type = {'.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json'};
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0], f = path.join(root, u === '/' ? 'index.html' : path.normalize(u));
  fs.readFile(f, (e, d) => e ? r.writeHead(404).end() : r.writeHead(200, {'content-type': type[path.extname(f)]}).end(d));
});
(async () => {
  await new Promise(ok => srv.listen(0, ok));
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = [];
  const c = await b.newContext({viewport: {width: 390, height: 844}});
  await c.addInitScript(() => { window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { setTimeout(() => { this.onresult({results: [[{transcript: 'pedir la receta cuando vea a mamá cinco minutos llevar la tarjeta'}]]}); this.onend(); }, 50); } stop() {} abort() {} }; });
  const p = await c.newPage(); p.setDefaultTimeout(5000);
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type() === 'error' && errs.push(m.text()));
  await p.goto(url);
  if (shots) await p.screenshot({path: shots + '/1.png'});
  await p.click('#ex');
  // rutina
  await p.click('[data-t="15"]'); await p.locator('#moms').evaluate(e => e.scrollTo(9999, 0)); if (shots) await p.screenshot({path: shots + '/r.png'}); await p.click('#save'); await p.fill('#rn', 'Recados <b>'); await p.click('#rf .main');
  assert.equal(await p.innerText('#ruts'), 'Recados <b>');
  assert.equal(await p.isVisible('#save'), false);
  await p.click('#ruts button'); assert.equal(await p.innerText('#say'), 'Ya que…');
  await p.click('#ruts button'); assert.match(await p.innerText('#say'), /salgo de casa y voy al súper/);
  if (shots) await p.screenshot({path: shots + '/2.png'});
  // voz
  await p.click('#mic'); await p.waitForFunction(() => document.getElementById('nm').value === 'veo a mamá');
  assert.equal(await p.isVisible('#tk'), true); assert.equal(await p.inputValue('#tk'), 'la tarjeta'); assert.equal(await p.inputValue('#mi'), '5');
  if (shots) await p.screenshot({path: shots + '/3.png'});
  await p.click('#f .main'); assert.match(await p.innerText('#moms'), /veo a mamá/);
  // «hoy» como situación pasa a fecha; las situaciones van en minúscula
  await p.click('#add'); await p.fill('#t', 'Ir a comprar');
  // ficha corta: lo secundario está plegado y Guardar siempre a la vista
  assert.equal(await p.isVisible('#tk'), false); assert.equal(await p.innerText('#mt'), '10 min');
  assert.equal(await p.locator('#f .main').evaluate(e => e.getBoundingClientRect().bottom < innerHeight), true);
  if (shots) await p.screenshot({path: shots + '/s1.png'}); await p.click('#fo'); await p.fill('#nm', 'Hoy'); await p.press('#nm', 'Tab');
  assert.equal(await p.inputValue('#nm'), ''); assert.notEqual(await p.inputValue('#du'), '');
  await p.fill('#nm', 'Recojo a mi hijo del cole');
  if (shots) { await p.screenshot({path: shots + '/5.png'}); await p.locator('#ed').evaluate(d => d.scrollTo(0, 9999)); await p.screenshot({path: shots + '/6.png'}); }
  await p.click('#f .main'); await p.click('#qa');
  assert.match(await p.innerText('#moms'), /recojo a mi hijo del cole/); assert.doesNotMatch(await p.innerText('#moms'), /hoy/i);
  // día de la semana: botones con las próximas fechas
  const day = async t => { await p.click('#add'); await p.fill('#t', t); };
  while (await p.locator('#moms [aria-pressed=true]').count()) await p.locator('#moms [aria-pressed=true]').first().click();
  await day('Llamar al banco el lunes');
  assert.equal(await p.innerText('#wq'), '¿Qué lunes?'); assert.equal(await p.locator('#wr button').count(), 5);
  if (shots) await p.screenshot({path: shots + '/7.png'});
  await p.click('#wr button:nth-child(3)'); const due = await p.inputValue('#du');
  await p.fill('#t', 'Llamar al banco el lunes y preguntar'); assert.equal(await p.inputValue('#du'), due); assert.equal(await p.locator('#wr button:nth-child(3)').getAttribute('aria-pressed'), 'true');
  await p.click('#f .main');
  // sin momento: propone
  assert.deepEqual((await p.locator('#s1 button').allInnerTexts()).slice(0, 2), ['estoy en el sofá', 'me toca esperar']); assert.equal(await p.isVisible('#qa'), true);
  if (shots) await p.screenshot({path: shots + '/8.png'});
  await p.click('#s1 button'); if (shots) await p.screenshot({path: shots + '/k0.png'}); await p.click('#qn'); assert.equal(await p.locator('dialog[open]').count(), 0);
  const saved = t => p.evaluate(t => JSON.parse(localStorage.yaque).find(x => x.t === t), t);
  let x = await saved('Llamar al banco y preguntar'); assert.equal(x.due, due); assert.deepEqual(x.m, ['sofa']);
  await day('Cenar fuera el jueves'); await p.click('#w-n'); await p.click('#f .main'); assert.equal(await p.isVisible('#qa'), false); await p.click('#s-casa'); assert.equal(await p.isVisible('#qd'), false);
  x = await saved('Cenar fuera el jueves'); assert.equal(x.due, undefined);
  await day('Regar cada lunes'); await p.click('#f .main'); await p.click('#qn');
  await day('Ver a Ana mañana'); await p.click('#f .main'); await p.click('#qn');
  x = await saved('Regar'); assert.equal(x.wd, 1); const first = x.due;
  if (!x.next) { await p.click('#ok-' + x.id); x = await saved('Regar');
    assert.equal(Math.round((new Date(x.due + 'T12:00') - new Date(first + 'T12:00')) / 864e5), 7); }
  assert.equal(new Date(x.next).getDay(), 1);
  await p.evaluate(() => scrollTo(0, 0)); if (shots) await p.screenshot({path: shots + '/9.png'});
  // calendario: aviso tras apuntar, ficha, Android y resto
  await day('Pagar el recibo mañana'); assert.equal(await p.isVisible('#cal'), false); await p.click('#f .main'); assert.equal(await p.isVisible('#qa'), false); await p.click('#qn');
  assert.equal(await p.innerText('#undo'), 'Añadir al calendario'); if (shots) await p.screenshot({path: shots + '/k1.png'});
  let [ics] = await Promise.all([p.waitForEvent('download'), p.click('#undo')]); assert.match(fs.readFileSync(await ics.path(), 'utf8'), /SUMMARY:Pagar el recibo/);
  await day('Otra cosa mañana'); await p.click('#f .main'); assert.equal(await p.isVisible('#qa'), true); await p.click('#qn');
  x = await saved('Pagar el recibo'); await p.click('#tx-' + x.id); await p.locator('#cal').scrollIntoViewIfNeeded(); if (shots) await p.screenshot({path: shots + '/k2.png'});
  await p.evaluate(() => { Object.defineProperty(navigator, 'userAgent', {value: 'Android', configurable: true}); window.open = u => { window.opened = u; }; });
  await p.click('#cal'); assert.match(await p.evaluate(() => window.opened), /^https:\/\/calendar\.google\.com\/.*Pagar/);
  await p.fill('#du', ''); assert.equal(await p.isVisible('#cal'), false); await p.click('#no');
  // recordatorio de copia
  assert.equal(await p.locator('.tip').count(), 0);
  await p.evaluate(() => { const a = JSON.parse(localStorage.yaque); a.forEach(x => { if (x.k === 'i') { x.created -= 3 * 864e5; delete x.ex; } }); localStorage.yaque = JSON.stringify(a); }); await p.reload();
  await p.click('#cn'); assert.equal(await p.locator('.tip').count(), 0);
  await p.evaluate(() => localStorage.removeItem('yaque-copia')); await p.reload(); if (shots) await p.screenshot({path: shots + '/k3.png', fullPage: true});
  await Promise.all([p.waitForEvent('download'), p.click('#cy')]); assert.equal(await p.locator('.tip').count(), 0);
  // nada cabe en el tiempo elegido
  await p.evaluate(() => { window.before = localStorage.yaque; localStorage.yaque = JSON.stringify([{id: 'a', k: 'i', t: 'Uno', m: ['casa'], min: 10, take: '', every: 0, created: Date.now()}]); sessionStorage.b = window.before; }); await p.reload();
  for (const m of [0, 1]) { if (m) await p.click('[data-m=casa]'); await p.click('[data-t="5"]');
    assert.equal(await p.innerText('#ttl'), 'No cabe nada en 5 min'); assert.equal(await p.innerText('#sub'), 'Lo más corto son 10 min'); }
  if (shots) await p.screenshot({path: shots + '/t5.png'});
  await p.click('[data-t="15"]'); assert.equal(await p.innerText('#ttl'), 'Aprovecha y…');
  await p.evaluate(() => { localStorage.yaque = sessionStorage.b; }); await p.reload();
  // ocultar un momento de serie
  await p.evaluate(() => { const a = JSON.parse(localStorage.yaque).filter(x => !(x.k === 'i' && x.m.includes('cocina'))); localStorage.yaque = JSON.stringify(a); }); await p.reload();
  await p.click('#mg'); assert.equal(await p.isDisabled('#h-casa'), true); await p.click('#h-cocina'); assert.equal(await p.innerText('#h-cocina'), 'Mostrar');
  await p.locator('#h-casa').scrollIntoViewIfNeeded(); if (shots) await p.screenshot({path: shots + '/s3.png'}); await p.click('#mc');
  assert.doesNotMatch(await p.innerText('#moms'), /cocinar/);
  // copia y restauración
  await p.click('#mg'); await p.waitForFunction(() => /Última copia/.test(document.getElementById('cs').textContent)); if (shots) await p.screenshot({path: shots + '/4.png'});
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#xp')]); const file = await d.path();
  await p.click('#mc'); await p.evaluate(() => localStorage.clear()); await p.reload();
  assert.match(await p.innerText('#ttl'), /Aún no hay nada/);
  await p.setInputFiles('#fi', {name: 'c.json', mimeType: 'application/json', buffer: fs.readFileSync(file)});
  await p.waitForSelector('#ruts button');
  assert.doesNotMatch(await p.innerText('#moms'), /cocinar/);
  await p.click('#add'); await p.fill('#t', 'Afilar cuchillos cuando voy a cocinar'); await p.click('#f .main'); assert.match(await p.innerText('#moms'), /cocinar/);
  // sin conexión
  await p.evaluate(() => navigator.serviceWorker.ready);
  await p.waitForFunction(() => navigator.serviceWorker.controller);
  await new Promise(ok => { srv.close(ok); srv.closeAllConnections(); });
  const before = errs.length; await p.reload();
  assert.match(await p.innerText('main'), /Pedir la receta/);
  assert.equal(await p.evaluate(() => document.fonts.ready.then(() => document.fonts.check('700 20px Gabarito'))), true);
  assert.equal(await p.evaluate(() => document.documentElement.scrollWidth), 390);
  assert.deepEqual(errs.slice(0, before), []);
  console.log('e2e correcto'); await b.close();
})().catch(e => { console.error(e); process.exit(1); });
