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
  assert.equal(await p.inputValue('#tk'), 'la tarjeta'); assert.equal(await p.inputValue('#mi'), '5');
  if (shots) await p.screenshot({path: shots + '/3.png'});
  await p.click('#f .main'); assert.match(await p.innerText('#moms'), /veo a mamá/);
  // «hoy» como situación pasa a fecha; las situaciones van en minúscula
  await p.click('#add'); await p.fill('#t', 'Ir a comprar'); await p.fill('#nm', 'Hoy'); await p.press('#nm', 'Tab');
  assert.equal(await p.inputValue('#nm'), ''); assert.notEqual(await p.inputValue('#du'), '');
  await p.fill('#nm', 'Recojo a mi hijo del cole');
  if (shots) { await p.screenshot({path: shots + '/5.png'}); await p.locator('#ed').evaluate(d => d.scrollTo(0, 9999)); await p.screenshot({path: shots + '/6.png'}); }
  await p.click('#f .main');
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
  assert.deepEqual(await p.locator('#s1 button').allInnerTexts(), ['estoy en el sofá', 'me toca esperar']);
  if (shots) await p.screenshot({path: shots + '/8.png'});
  await p.click('#s1 button'); assert.equal(await p.locator('dialog[open]').count(), 0);
  const saved = t => p.evaluate(t => JSON.parse(localStorage.yaque).find(x => x.t === t), t);
  let x = await saved('Llamar al banco y preguntar'); assert.equal(x.due, due); assert.deepEqual(x.m, ['sofa']);
  await day('Cenar fuera el jueves'); await p.click('#w-n'); await p.click('#f .main'); await p.click('#sn');
  x = await saved('Cenar fuera el jueves'); assert.equal(x.due, undefined);
  await day('Regar cada lunes'); await p.click('#f .main'); await p.click('#sn');
  x = await saved('Regar'); assert.equal(x.wd, 1); const first = x.due;
  if (!x.next) { await p.click('#ok-' + x.id); x = await saved('Regar');
    assert.equal(Math.round((new Date(x.due + 'T12:00') - new Date(first + 'T12:00')) / 864e5), 7); }
  assert.equal(new Date(x.next).getDay(), 1);
  await p.evaluate(() => scrollTo(0, 0)); if (shots) await p.screenshot({path: shots + '/9.png'});
  // copia y restauración
  await p.click('#mg'); if (shots) await p.screenshot({path: shots + '/4.png'});
  const [d] = await Promise.all([p.waitForEvent('download'), p.click('#xp')]); const file = await d.path();
  await p.click('#mc'); await p.evaluate(() => localStorage.clear()); await p.reload();
  assert.match(await p.innerText('#ttl'), /Aún no hay nada/);
  await p.setInputFiles('#fi', {name: 'c.json', mimeType: 'application/json', buffer: fs.readFileSync(file)});
  await p.waitForSelector('#ruts button');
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
