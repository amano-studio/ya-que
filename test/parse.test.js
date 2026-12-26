const test = require('node:test'), eq = require('node:assert').deepStrictEqual;
const {parse, dayWord, fit, clean} = require('../docs/parse.js');
const now = new Date(2026, 11, 26); // sábado
const T = [
  ['devolver el taladro cuando vea a Luis, 5 min, llevar el taladro', {min: 5, take: 'el taladro', mom: 'veo a Luis', t: 'Devolver el taladro'}],
  ['devolver el taladro cuando vea a Luis cinco minutos llevar el taladro', {min: 5, take: 'el taladro', mom: 'veo a Luis', t: 'Devolver el taladro'}],
  ['cambiar el filtro cada tres meses cuando vaya a cocinar media hora', {every: 90, min: 30, mom: 'voy a cocinar', t: 'Cambiar el filtro'}],
  ['Llevar el coche al taller antes del viernes, una hora', {min: 60, due: '2027-01-01', t: 'Llevar el coche al taller'}],
  ['pagar el recibo antes del 5 de enero', {due: '2027-01-05', t: 'Pagar el recibo'}],
  ['pagar antes del 30/12', {due: '2026-12-30', t: 'Pagar'}],
  ['cuando vaya al súper comprar', {mom: 'voy al súper comprar', t: ''}],
  ['cuando salga de casa, tirar el vidrio', {mom: 'salgo de casa', t: 'Tirar el vidrio'}],
  ['comprar 2 hojas de lija', {t: 'Comprar 2 hojas de lija'}],
  ['llamar al banco mañana', {due: '2026-12-27', t: 'Llamar al banco'}],
  ['hoy comprar pan', {due: '2026-12-26', t: 'Comprar pan'}],
  ['tirar el vidrio cuando salga de casa hoy, 5 min', {min: 5, due: '2026-12-26', mom: 'salgo de casa', t: 'Tirar el vidrio'}],
  ['pagar la multa antes de pasado mañana', {due: '2026-12-28', t: 'Pagar la multa'}],
  ['mañana por la tarde llamar a Ana', {due: '2026-12-27', t: 'Mañana por la tarde llamar a Ana'}],
  ['correr por la mañana', {t: 'Correr por la mañana'}],
  ['leer el periódico de hoy', {t: 'Leer el periódico de hoy'}],
  ['preparar la ropa de mañana', {t: 'Preparar la ropa de mañana'}],
  ['una hora y media ordenar fotos', {min: 90, t: 'Ordenar fotos'}],
];
for (const [s, r] of T) test(s, () => eq(parse(s, now), r));
test('fecha suelta', () => eq(['Hoy', 'mañana', 'hoy salgo'].map(s => dayWord(s, now)), ['2026-12-26', '2026-12-27', null]));
test('reparto por tiempo', () => eq(fit([{min: 10}, {min: 10}, {min: 5}], 15), [[{min: 10}, {min: 5}], [{min: 10}]]));
test('copias: rechaza ajenas y limpia valores', () => {
  eq(clean({data: []}), null);
  eq(clean({app: 'yaque', data: [null, {id: 'a', k: 'i', t: 'x', m: 'no', min: '<b>', created: 1, due: '<i>'}]}), [{id: 'a', k: 'i', t: 'x', m: [], min: 10, take: '', every: 0, created: 1}]);
});
test('sw.js corresponde a los archivos publicados', () => {
  const fs = require('fs'), path = require('path'), os = require('os'), docs = path.join(__dirname, '../docs');
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'yaque-'));
  fs.cpSync(docs, tmp, {recursive: true});
  require('../tools/version.js')(tmp, require('../package.json').version);
  for (const f of ['sw.js', 'index.html']) eq(String(fs.readFileSync(path.join(docs, f))), String(fs.readFileSync(path.join(tmp, f))), 'Ejecuta npm run version-app');
  fs.rmSync(tmp, {recursive: true});
});
