const assert = require('node:assert');
const test = require('node:test'), eq = require('node:assert').deepStrictEqual;
const {parse, dayWord, fit, clean} = require('../docs/parse.js');
const now = new Date(2026, 11, 26); // sábado
const T = [
  ['devolver el taladro cuando vea a Luis, 5 min, llevar el taladro', {min: 5, take: 'el taladro', mom: 'veo a Luis', t: 'Devolver el taladro'}],
  ['devolver el taladro cuando vea a Luis cinco minutos llevar el taladro', {min: 5, take: 'el taladro', mom: 'veo a Luis', t: 'Devolver el taladro'}],
  ['cambiar el filtro cada tres meses cuando vaya a cocinar media hora', {every: 90, min: 30, mom: 'voy a cocinar', t: 'Cambiar el filtro'}],
  ['Llevar el coche al taller antes del viernes, una hora', {min: 60, days: [5], due: '2027-01-01', t: 'Llevar el coche al taller'}],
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
  ['Llamar al banco el lunes y averiguar cómo puedo amortizar el préstamo del coche', {days: [1], due: '2026-12-28', t: 'Llamar al banco y averiguar cómo puedo amortizar el préstamo del coche'}],
  ['el próximo martes ir al dentista', {days: [2], due: '2026-12-29', t: 'Ir al dentista'}],
  ['el miércoles que viene, cortar el césped cuando salga de casa', {days: [3], due: '2026-12-30', mom: 'salgo de casa', t: 'Cortar el césped'}],
  ['pagar el sábado', {days: [6], due: '2027-01-02', t: 'Pagar'}],
  ['sacar la basura cada lunes, 5 min', {min: 5, days: [1], every: 7, due: '2026-12-28', t: 'Sacar la basura'}],
  ['regar todos los domingos', {days: [0], every: 7, due: '2026-12-27', t: 'Regar'}],
  ['llamar el lunes 11 de enero', {due: '2027-01-11', t: 'Llamar'}],
  ['llamar el lunes 11', {due: '2027-01-11', t: 'Llamar'}],
  ['llamar el lunes 11/1', {due: '2027-01-11', t: 'Llamar'}],
  ['pagar el 5 de enero', {due: '2027-01-05', t: 'Pagar'}],
  ['llamar el lunes 10 min', {min: 10, days: [1], due: '2026-12-28', t: 'Llamar'}],
  ['preguntar si abren el domingo', {days: [0], due: '2026-12-27', t: 'Preguntar si abren el domingo'}],
  ['preparar la reunión del lunes', {days: [1], due: '2026-12-28', t: 'Preparar la reunión del lunes'}],
  ['quedar lunes o martes', {days: [1, 2], due: '2026-12-28', t: 'Quedar lunes o martes'}],
  ['ver el horario de lunes a viernes', {t: 'Ver el horario de lunes a viernes'}],
  ['una hora y media ordenar fotos', {min: 90, t: 'Ordenar fotos'}],
];
for (const [s, r] of T) test(s, () => eq(parse(s, now), r));
test('fecha suelta', () => eq(['Hoy', 'mañana', 'hoy salgo'].map(s => dayWord(s, now)), ['2026-12-26', '2026-12-27', null]));
test('el día se queda en el texto si no hay fecha', () => eq(parse('Cenar el lunes', now, true).t, 'Cenar el lunes'));
test('calendario', () => {
  const {calendar} = require('../docs/parse.js'), n = new Date(2026, 11, 26, 18, 20);
  const c = calendar({id: 'a', t: 'Pan, leche; y más', due: '2026-12-28', min: 5, every: 7, take: 'Bolsa'}, n), q = new URL(c.url).searchParams;
  eq(q.get('dates'), '20261228T090000/20261228T091500'); eq(q.get('text'), 'Pan, leche; y más'); eq(q.get('recur'), 'RRULE:FREQ=WEEKLY'); eq(q.get('details'), 'Llevar: Bolsa');
  assert.match(c.ics, /SUMMARY:Pan\\, leche\\; y más\r\n/); assert.match(c.ics, /END:VCALENDAR\r\n$/); assert.doesNotMatch(c.ics, /\r\n\r\n/);
  eq(new URL(calendar({id: 'a', t: 'x', due: '2026-12-26', min: 30}, n).url).searchParams.get('dates'), '20261226T190000/20261226T193000');
  eq(new URL(calendar({id: 'a', t: 'x', due: '2026-12-26', min: 30}, new Date(2026, 11, 26, 23, 30)).url).searchParams.get('dates'), '20261227T000000/20261227T003000');
});
test('recordar la copia', () => {
  const {backupDue} = require('../docs/parse.js'), D = 864e5, n = 1e12, L = a => [1, 2, 3].map(() => ({created: n - a * D}));
  eq(backupDue(L(1), {}, n), false); eq(backupDue(L(3), {}, n), true); eq(backupDue(L(3).slice(1), {}, n), false);
  eq(backupDue(L(3), {later: n + 1}, n), false); eq(backupDue(L(3), {at: n - 15 * D}, n), true);
  eq(backupDue(L(20), {at: n - 15 * D}, n), false); eq(backupDue(L(3), {at: n - 5 * D}, n), false);
});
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
