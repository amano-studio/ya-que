const {test} = require('node:test'), assert = require('assert'), C = require('../finanzas/calc.js');
const base = o => ({...C.vacio(), sueldo: 1500, fijos: [{id: 'a', n: 'Piso', a: 500, cada: 1}, {id: 'b', n: 'Seguro', a: 360, cada: 12}], dia: [{id: 'c', n: 'Comida', a: 370}],
  coche: {saldo: 6000, tin: 8, cuota: 200, com: 0}, colchon: 0, mini: 800, meta: 3, sup: {sube: 0, inf: 0, tae: 0}, ...o});
const desde = '2027-01', cerca = (a, b, e = .02) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('números en formato español', () => {
  for (const [t, n] of [['1.234,56', 1234.56], ['1234.56', 1234.56], ['1.234', 1234], ['7,5 %', 7.5], ['0.125', .125], ['', 0], ['-50', -50], ['12.5', 12.5]]) assert.equal(C.num(t), n, t);
});
test('meses', () => { assert.equal(C.mas('2026-12', 1), '2027-01'); assert.equal(C.mas('2027-01', -1), '2026-12'); assert.equal(C.dif('2027-02', '2026-12'), 2); });
test('margen reparte los recibos anuales', () => cerca(C.margen(base()), 400));
test('solo la cuota coincide con la fórmula del préstamo francés', () => {
  const s = base(), i = 8 / 1200, r = C.simula(s, {desde, modo: 'cuota'}), n = -Math.log(1 - 6000 * i / 200) / Math.log(1 + i);
  assert.equal(r.hito.coche, Math.ceil(n));
  cerca(C.suma(r.filas, f => f.cuota) - 6000, r.intereses);
});
test('primero el mínimo, luego reparte y nada se pierde', () => {
  const r = C.simula(base(), {desde});
  assert.equal(r.hito.mini, 2); cerca(r.filas[0].aCol, 400); cerca(r.filas[0].aCoche, 0);
  cerca(r.filas[2].aCoche, 240); cerca(r.filas[2].aCol, 160);
  for (const f of r.filas) cerca(f.ing - f.gasto - f.cuota, f.aCoche + f.aCol + f.aLib - f.falta);
});
test('adelantar acorta plazo e intereses; la comisión cuenta como coste', () => {
  const a = C.simula(base(), {desde, modo: 'cuota'}), b = C.simula(base(), {desde}), c = C.simula(base(), {desde, reparto: 100});
  assert.ok(c.hito.coche <= b.hito.coche && b.hito.coche < a.hito.coche); assert.ok(c.intereses < b.intereses && b.intereses < a.intereses);
  const s = base(); s.coche.com = 1; const d = C.simula(s, {desde});
  assert.ok(d.intereses > b.intereses); cerca(C.suma(d.filas, f => f.cuota + f.aCoche), 6000 + d.intereses);
});
test('si no llega, saca del colchón y luego avisa', () => {
  const r = C.simula(base({sueldo: 1000, colchon: 250}), {desde});
  cerca(r.filas[0].col, 150); assert.equal(r.hito.falta, 3); assert.ok(r.filas.every(f => f.col >= 0));
});
test('cuota menor que los intereses: no se paga nunca', () => {
  const s = base({sueldo: 900}); s.coche.cuota = 30; assert.equal(C.simula(s, {desde}).hito.coche, null);
});
test('el gasto apuntado de más reduce el plan del mes', () => {
  const s = base({colchon: 800, movs: [{id: '1', f: '2027-01-05', a: 400, c: 'c'}, {id: '2', f: '2027-01-06', a: 50, c: 'imprevisto'}, {id: '3', f: '2027-01-07', a: 20, c: 'ingreso'}]});
  assert.equal(C.mes(s, desde).exceso, 60); const f = C.simula(s, {desde}).filas[0]; cerca(f.aCoche + f.aCol, 340);
});
test('cerrar el mes deja los mismos saldos que la simulación y pasa al siguiente', () => {
  const s = base({colchon: 800}), f = C.simula(s, {desde}).filas[0];
  C.cierra(s, desde, {coche: f.aCoche, colchon: f.aCol, libre: f.aLib});
  cerca(s.coche.saldo, f.car); cerca(s.colchon, f.col); assert.equal(C.inicio(s, desde), '2027-02'); assert.equal(s.hist.length, 2);
});
test('pagas extra y eventos puntuales', () => {
  const s = base({paga: 1000, pagas: '6,12', eventos: [{id: 'x', n: 'Taller', a: -300, m: '2027-02'}]}), f = C.simula(s, {desde}).filas;
  cerca(f[5].ing, 2500); cerca(f[1].ing, 1200);
});
test('una copia dañada no rompe nada', () => {
  assert.equal(C.limpia({hola: 1}), null); assert.equal(C.limpia(null), null);
  const s = C.limpia({v: 1, sueldo: '1.200', fijos: [null, {id: '"><b>', a: 'x', cada: 5}], coche: null, eventos: [{m: 'zz'}]});
  assert.equal(s.sueldo, 1200); assert.equal(s.fijos.length, 1); assert.match(s.fijos[0].id, /^[\w-]+$/); assert.equal(s.eventos.length, 0);
  assert.ok(C.simula(s, {desde}).filas.length);
});
test('interés que se quita mes a mes: cuadra con el cuadro de un préstamo francés', () => {
  const k = {saldo: 10000, tin: 6, cuota: 200, com: 0}, r = C.compara(k, 300, desde);
  cerca(r.filas[0].quita, 0); cerca(r.filas[1].quita, 1.5); cerca(r.filas[2].quita, 1.5 + 301.5 * .005);
  const s = base({sueldo: 500, fijos: [], dia: [], meta: 0, mini: 0, reparto: 100, coche: k}), sim = C.simula(s, {desde}), solo = C.simula(s, {desde, modo: 'cuota'});
  assert.equal(r.con, sim.hito.coche); assert.equal(r.solo, solo.hito.coche); cerca(r.filas.at(-1).acum, solo.intereses - sim.intereses);
});
