// Cálculos puros: sin pantalla ni guardado. Se prueban con «npm test».
(function (root) {
  const CADA = {1: 'cada mes', 2: 'cada 2 meses', 3: 'cada 3 meses', 6: 'cada 6 meses', 12: 'una vez al año'};
  // «1.234,56», «1234.56» y «1.234» → número
  const num = v => {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    let t = String(v ?? '').replace(/[^\d.,-]/g, '');
    if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
    else if (/^-?[1-9]\d{0,2}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
    const n = parseFloat(t);
    return isFinite(n) ? n : 0;
  };
  const suma = (l, f) => l.reduce((a, x) => a + f(x), 0);
  const mas = (ym, n) => { const [y, m] = ym.split('-').map(Number), t = y * 12 + m - 1 + n; return `${Math.floor(t / 12)}-${String(t % 12 + 1).padStart(2, '0')}`; };
  const dif = (a, b) => { const [y, m] = a.split('-').map(Number), [z, n] = b.split('-').map(Number); return (y - z) * 12 + m - n; };

  const vacio = () => ({v: 1, ts: 0, ejemplo: false, sueldo: 0, paga: 0, pagas: '', fijos: [], dia: [], coche: {saldo: 0, tin: 0, cuota: 0, com: 0}, colchon: 0, libre: 0, mini: 0, meta: 3, reparto: 60, extra: 100, sup: {sube: 1, inf: 2, tae: 1.5}, eventos: [], movs: [], hist: []});

  // Completa lo que falte y descarta lo que no tenga la forma esperada (copias antiguas o dañadas).
  const limpia = s => {
    const o = vacio(), n = (v, d) => v == null || v === '' ? d : num(v), pos = (v, d) => Math.max(0, n(v, d)), txt = v => String(v ?? '').slice(0, 80);
    const ym = v => /^\d{4}-(0[1-9]|1[0-2])$/.test(v), id = v => /^[\w-]{1,40}$/.test(v) ? v : nid(), l = v => (Array.isArray(v) ? v : []).filter(x => x && typeof x === 'object');
    if (!s || typeof s !== 'object' || s.v !== 1) return null;
    return {...o, ts: n(s.ts, 0), sueldo: pos(s.sueldo, 0), paga: pos(s.paga, 0), pagas: ['6,12', '7,12'].includes(s.pagas) ? s.pagas : '',
      fijos: l(s.fijos).map(f => ({id: id(f.id), n: txt(f.n), a: pos(f.a, 0), cada: CADA[f.cada] ? +f.cada : 1})),
      dia: l(s.dia).map(f => ({id: id(f.id), n: txt(f.n), a: pos(f.a, 0)})),
      coche: {saldo: pos(s.coche?.saldo, 0), tin: pos(s.coche?.tin, 0), cuota: pos(s.coche?.cuota, 0), com: pos(s.coche?.com, 0)},
      colchon: pos(s.colchon, 0), libre: pos(s.libre, 0), mini: pos(s.mini, 0), meta: Math.min(24, pos(s.meta, 3)), reparto: Math.min(100, pos(s.reparto, 60)), extra: pos(s.extra, 100),
      sup: {sube: n(s.sup?.sube, 1), inf: n(s.sup?.inf, 2), tae: n(s.sup?.tae, 1.5)},
      eventos: l(s.eventos).filter(e => ym(e.m)).map(e => ({id: id(e.id), n: txt(e.n), a: n(e.a, 0), m: e.m})),
      movs: l(s.movs).filter(e => /^\d{4}-\d\d-\d\d$/.test(e.f)).map(e => ({id: id(e.id), f: e.f, a: pos(e.a, 0), c: txt(e.c), n: txt(e.n)})),
      hist: l(s.hist).filter(h => ym(h.m)).map(h => ({m: h.m, car: pos(h.car, 0), col: pos(h.col, 0)}))};
  };
  const nid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  const fijosMes = s => suma(s.fijos, f => f.a / f.cada);
  const diaMes = s => suma(s.dia, f => f.a);
  const cuotaMes = s => s.coche.saldo > 0 ? s.coche.cuota : 0;
  const margen = s => s.sueldo - fijosMes(s) - diaMes(s) - cuotaMes(s);

  // Lo apuntado en un mes. «exceso» es lo gastado por encima de lo previsto menos los ingresos extra.
  const mes = (s, ym) => {
    const movs = s.movs.filter(x => x.f.startsWith(ym)), por = {};
    let ing = 0, imprev = 0;
    for (const x of movs) {
      if (x.c === 'ingreso') ing += x.a;
      else if (s.dia.some(d => d.id === x.c)) por[x.c] = (por[x.c] || 0) + x.a;
      else imprev += x.a;
    }
    return {movs, por, ing, imprev, exceso: imprev - ing + suma(s.dia, d => Math.max(0, (por[d.id] || 0) - d.a))};
  };

  // Primer mes sin cerrar, a partir del actual.
  const inicio = (s, hoy) => s.hist.some(h => h.m === hoy) ? mas(hoy, 1) : hoy;

  // Simula mes a mes. modo «cuota»: nunca adelanta dinero al coche.
  const simula = (s, {desde, n = 600, reparto = s.reparto, modo = '', mas: mejora = 0} = {}) => {
    const k = s.coche, p = reparto / 100, com = 1 + k.com / 100, r = Math.pow(1 + s.sup.tae / 100, 1 / 12) - 1;
    const pagas = s.pagas ? s.pagas.split(',').map(Number) : [], filas = [], hito = {mini: null, coche: null, colchon: null, falta: null};
    let car = k.saldo, col = s.colchon, lib = s.libre, intereses = 0;
    const metaCon = (gasto, cuota) => s.meta * (gasto + cuota);
    const meta0 = metaCon(fijosMes(s) + diaMes(s), cuotaMes(s));
    if (col >= s.mini) hito.mini = 0;
    if (car <= 0) hito.coche = 0;
    if (col >= meta0) hito.colchon = 0;
    for (let i = 0; i < n; i++) {
      const ym = mas(desde, i), anyos = Math.floor(i / 12), infl = Math.pow(1 + s.sup.inf / 100, anyos), sube = Math.pow(1 + s.sup.sube / 100, anyos);
      const gasto = (fijosMes(s) + diaMes(s)) * infl;
      let ing = (s.sueldo + (pagas.includes(+ym.slice(5)) ? s.paga : 0)) * sube + mejora + suma(s.eventos.filter(e => e.m === ym), e => e.a);
      if (i === 0) ing -= mes(s, ym).exceso;
      const int = car * k.tin / 1200, cuota = Math.min(k.cuota, car + int);
      car += int - cuota; intereses += int;
      if (car < .005) car = 0;
      col *= 1 + r; lib *= 1 + r;
      let f = ing - gasto - cuota, aCoche = 0, aCol = 0, aLib = 0, falta = 0;
      const meta = metaCon(gasto, car > 0 ? k.cuota : 0);
      if (f >= 0) {
        const mete = x => { x = Math.max(0, Math.min(x, f)); col += x; aCol += x; f -= x; };
        mete(Math.min(s.mini, meta) - col);
        if (car > 0 && modo !== 'cuota') {
          const parte = f * (1 - p);
          mete(Math.min(parte, meta - col));
          aCoche = Math.min(f, car * com); f -= aCoche;
          intereses += aCoche - aCoche / com;
          car -= aCoche / com; if (car < .005) car = 0;
        }
        mete(meta - col);
        aLib = f; lib += f;
      } else {
        f = -f;
        const l = Math.min(lib, f); lib -= l; aLib = -l; f -= l;
        const c = Math.min(col, f); col -= c; aCol = -c; f -= c;
        if (f > .005) { falta = f; hito.falta ??= i + 1; }
      }
      if (hito.mini === null && col >= s.mini - .005) hito.mini = i + 1;
      if (hito.coche === null && car <= 0) hito.coche = i + 1;
      if (hito.colchon === null && col >= meta - .005) hito.colchon = i + 1;
      filas.push({m: ym, car, col, lib, meta, cuota, int, gasto, ing, aCoche, aCol, aLib, falta});
    }
    return {filas, hito, intereses, meta0, desde};
  };

  // Préstamo francés mes a mes: con la cuota sola y adelantando «extra» cada mes (se mantiene la cuota y se acorta el plazo).
  // El extra se paga junto a la cuota, así que baja los intereses a partir del mes siguiente.
  const compara = (k, extra, desde) => {
    const pasa = (x, max) => { const l = []; let c = k.saldo; while (c > .005 && l.length < max) { const int = c * k.tin / 1200, cu = Math.min(k.cuota, c + int); c += int - cu; const e = Math.min(x, c * (1 + k.com / 100)); c -= e / (1 + k.com / 100); if (c < .005) c = 0; l.push({int, com: e - e / (1 + k.com / 100), car: c}); } return {l, fin: c > 0 ? null : l.length}; };
    const a = pasa(0, 600), b = pasa(extra, 600); let acum = 0;
    return {solo: a.fin, con: b.fin, filas: a.l.map((x, i) => { const y = b.l[i] || {int: 0, com: 0, car: 0}, quita = x.int - y.int - y.com; acum += quita; return {m: mas(desde, i), solo: x.int, con: y.int + y.com, quita, acum, car: y.car}; })};
  };

  // Aplica un mes cerrado a los saldos.
  const cierra = (s, ym, {coche, colchon, libre}) => {
    const k = s.coche, int = k.saldo * k.tin / 1200;
    if (!s.hist.length) s.hist.push({m: mas(ym, -1), car: k.saldo, col: s.colchon});
    let car = k.saldo + int - Math.min(k.cuota, k.saldo + int) - coche / (1 + k.com / 100);
    k.saldo = Math.max(0, Math.round(car * 100) / 100);
    s.colchon = Math.max(0, Math.round((s.colchon + colchon) * 100) / 100);
    s.libre = Math.max(0, Math.round((s.libre + libre) * 100) / 100);
    s.hist = s.hist.filter(h => h.m !== ym).concat({m: ym, car: k.saldo, col: s.colchon}).sort((a, b) => a.m < b.m ? -1 : 1);
    s.movs = s.movs.filter(x => dif(ym, x.f.slice(0, 7)) < 13);
    return s;
  };

  const api = {CADA, num, suma, mas, dif, vacio, limpia, nid, fijosMes, diaMes, cuotaMes, margen, mes, inicio, simula, compara, cierra};
  if (typeof module === 'object') module.exports = api; else root.Calc = api;
})(this);
