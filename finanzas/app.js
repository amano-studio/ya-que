{
const C = Calc, $ = id => document.getElementById(id);
const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const nf = d => new Intl.NumberFormat('es-ES', {style: 'currency', currency: 'EUR', maximumFractionDigits: d, minimumFractionDigits: d, useGrouping: 'always'});
const n0 = nf(0), n2 = nf(2), eur = v => n0.format(Math.round(v) || 0), eur2 = v => Number.isInteger(v) ? eur(v) : n2.format(v);
const txt = v => v ? String(v).replace('.', ',') : '';
const dia = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const hoy = () => dia().slice(0, 7);
const MES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const nMes = ym => MES[ym.slice(5, 7) - 1], largo = ym => `${nMes(ym)} de ${ym.slice(0, 4)}`, corto = ym => `${nMes(ym).slice(0, 3)} ${ym.slice(0, 4)}`;
const may = t => t[0].toUpperCase() + t.slice(1);
const plazo = n => { const a = Math.floor(n / 12), m = n % 12; return [a && `${a} ${a > 1 ? 'años' : 'año'}`, m && `${m} ${m > 1 ? 'meses' : 'mes'}`].filter(Boolean).join(' y ') || 'nada'; };

const ejemplo = () => C.limpia({v: 1, sueldo: 1350, fijos: [['Alquiler', 430, 1], ['Luz', 45, 1], ['Agua', 36, 2], ['Internet y móvil', 35, 1], ['Seguro del coche', 380, 12], ['Impuesto de circulación', 70, 12]].map(([n, a, cada], i) => ({id: 'f' + i, n, a, cada})),
  dia: [['Comida', 220], ['Gasolina', 80], ['Ocio', 70], ['Otros', 40]].map(([n, a], i) => ({id: 'd' + i, n, a})), coche: {saldo: 7400, tin: 7.5, cuota: 195, com: 1}, colchon: 600, mini: 1000, meta: 3,
  movs: [['d0', 62.4, 'Súper'], ['d1', 40, ''], ['d2', 18.5, 'Cena']].map(([c, a, n], i) => ({id: 'm' + i, c, a, n, f: hoy() + '-01'}))});
const nuevo = () => C.limpia({v: 1, mini: 500, fijos: [['Alquiler o hipoteca', 1], ['Luz', 1], ['Agua', 2], ['Internet y móvil', 1], ['Seguro del coche', 12], ['Impuesto de circulación', 12], ['Taller e ITV', 12]].map(([n, cada], i) => ({id: 'f' + i, n, a: 0, cada})), dia: ['Comida', 'Gasolina', 'Ocio', 'Otros'].map((n, i) => ({id: 'd' + i, n, a: 0}))});

// —— Guardado: este navegador siempre; además, la nube privada de claude.ai si la página se abre allí.
const lee = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const pon = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
let S = C.limpia(lee('finanzas')), base = lee('finanzas-base') || 0, ref = null, listo = false, choque = null, pend = null, reloj, escribiendo = false, nube = window.claude?.use ? 'busca' : 'no';
if (!S) { S = ejemplo(); S.ejemplo = true; }
const mios = new Set();

const guarda = () => {
  if (S.ejemplo) return;
  S.ts = Math.max(Date.now(), S.ts + 1);
  if (!pon('finanzas', S) && nube === 'no') toast('Este navegador no deja guardar. Haz una copia antes de salir.');
  clearTimeout(reloj); reloj = setTimeout(sube, 700);
};
const sube = async () => {
  if (!ref || !listo || choque || escribiendo || S.ejemplo || S.ts === base) return;
  escribiendo = true; const ts = S.ts; mios.add(ts);
  try { await ref.set(JSON.parse(JSON.stringify(S))); base = ts; pon('finanzas-base', base); nube = 'si'; }
  catch (e) { nube = 'fallo'; if (e?.code === 'unavailable') setTimeout(sube, 15000); }
  escribiendo = false; aviso(); donde();
  if (nube === 'si' && S.ts !== base) sube();
};
const adopta = r => { S = r; base = r.ts; pon('finanzas', S); pon('finanzas-base', base); monta(); pinta(); };
const llega = snap => {
  if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
  const antes = listo; listo = true; nube = 'si';
  const r = snap.exists ? C.limpia(snap.data()) : null;
  if (snap.exists && !r) { ref = null; nube = 'fallo'; }
  else if (!r) { if (!S.ejemplo) sube(); }
  else if (mios.has(r.ts)) {}
  else if (S.ejemplo || (r.ts !== S.ts && S.ts === base)) { if (antes && document.activeElement?.matches('input,select')) pend = r; else adopta(r); }
  else if (r.ts === S.ts) { base = r.ts; pon('finanzas-base', base); }
  else if (r.ts === base) sube();
  else choque = r;
  aviso(); donde();
};
document.addEventListener('focusout', () => { if (pend) { const r = pend; pend = null; if (S.ts === base) adopta(r); else { choque = r; aviso(); } } });
const conecta = async () => {
  const t = setTimeout(() => { if (nube === 'busca') { nube = 'fallo'; aviso(); donde(); } }, 10000);
  try {
    const [db, user] = await Promise.all([claude.use('db'), claude.use('user')]), id = db && await user?.id();
    if (!id) nube = 'fallo';
    else { ref = db.doc(`data/users/${id}/plan`); ref.onSnapshot(s => { clearTimeout(t); llega(s); }, () => { clearTimeout(t); ref = null; nube = 'fallo'; aviso(); donde(); }); }
  } catch { nube = 'fallo'; }
  aviso(); donde();
};
const aviso = () => {
  const a = $('aviso'); document.querySelector('main').inert = nube === 'busca' && S.ejemplo;
  const h = choque ? '<span>Hay cambios distintos en otro dispositivo. ¿Con cuáles te quedas?</span><button data-do="otro">Los del otro</button><button data-do="este">Los de aquí</button>'
    : nube === 'busca' && S.ejemplo ? '<span>Buscando tus datos…</span>'
    : S.ejemplo ? '<span>Estos números son un ejemplo y no se guardan.</span><button class="pri" data-do="mio">Poner los míos</button>'
    : nube === 'fallo' ? '<span>No llego a la nube. De momento guardo solo en este navegador.</span>' : '';
  a.hidden = !h; if (a.dataset.h !== h) { a.dataset.h = h; a.innerHTML = `<div class="fila">${h}</div>`; }
};
const donde = () => { $('donde').textContent = nube === 'si' ? 'Tus datos están en tu espacio privado de Claude y los ves en todos tus dispositivos. Guarda una copia de vez en cuando.' : 'Tus datos están solo en este navegador. Guarda una copia de vez en cuando: si borras los datos de navegación, se pierden.'; };

let tt;
const toast = (t, atras) => { const e = $('toast'); e.textContent = t; if (atras) { const b = document.createElement('button'); b.textContent = 'Deshacer'; b.onclick = () => { e.hidden = true; atras(); }; e.append(b); } e.hidden = false; clearTimeout(tt); tt = setTimeout(() => e.hidden = true, 8000); };
// Cambia algo con posibilidad de deshacer.
const haz = (t, f) => { const prev = JSON.stringify(S); f(); guarda(); monta(); pinta(); toast(t, () => { S = JSON.parse(prev); guarda(); monta(); pinta(); aviso(); }); };

// —— Pantalla
const vistas = ['resumen', 'mes', 'proyeccion', 'datos'];
let vista = '', anyos = 5, mejora = 0, R = null, R2 = null;
const ve = () => { const v = location.hash.slice(1); vista = vistas.includes(v) ? v : 'resumen'; for (const x of vistas) $('v-' + x).hidden = x !== vista; document.querySelectorAll('nav a').forEach(a => a.hash === '#' + vista ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')); pinta(); scrollTo(0, 0); };
const pinta = () => {
  const desde = C.inicio(S, hoy());
  R = C.simula(S, {desde}); R2 = mejora ? C.simula(S, {desde, mas: mejora}) : R;
  ({resumen, mes, proyeccion, datos})[vista]();
};
const cuando = i => i === null ? null : i === 0 ? 'ya' : largo(C.mas(R.desde, i - 1));

const resumen = () => {
  const m = C.margen(S), h = R.hito, car = S.coche.saldo > 0, f = R.filas[0];
  let t, b = '';
  if (!S.sueldo) { t = 'Empieza por tu sueldo'; b = 'Con tu sueldo, tus gastos y los datos del coche te digo cuándo acabas de pagarlo.'; }
  else if (m < 0) { t = `Te faltan ${eur(-m)} cada mes`; b = 'Tus gastos y la cuota suman más que tu sueldo. Antes de adelantar nada al coche hay que recortar o ingresar esa cantidad.'; }
  else if (car && h.coche === null) { t = 'A este ritmo el coche no se termina de pagar'; b = 'Revisa la cuota y el interés en Mis datos.'; }
  else if (car) { const q = C.simula(S, {desde: R.desde, modo: 'cuota'}).hito.coche, g = q === null ? 0 : q - h.coche; t = `Coche pagado en ${cuando(h.coche)}`; b = (g > 0 ? `${may(plazo(g))} antes que pagando solo la cuota. ` : '') + (h.colchon === null ? '' : h.colchon === 0 ? 'Y el colchón ya está completo.' : `El colchón estará completo en ${cuando(h.colchon)}.`); }
  else if (h.colchon) { t = `Colchón completo en ${cuando(h.colchon)}`; b = 'Sin deuda del coche, todo lo que sobra va a tu colchón.'; }
  else if (h.colchon === 0) { t = 'Coche pagado y colchón completo'; b = 'A partir de aquí, lo que sobra es ahorro para lo que tú quieras.'; }
  else { t = 'El colchón no llega a completarse'; b = 'Prueba con una meta más pequeña o busca más margen.'; }
  $('titular').textContent = t; $('bajada').textContent = b; via();

  const falta = S.hist.length ? C.dif(hoy(), S.hist.at(-1).m) - 1 : 0, ym = R.desde;
  const l = [['--coche', f.aCoche, 'extra al coche'], ['--col', f.aCol, f.aCol < 0 ? 'salen del colchón' : 'al colchón'], ['--lib', f.aLib, f.aLib < 0 ? 'salen del ahorro libre' : 'a ahorro libre']].filter(x => Math.abs(x[1]) >= .5);
  const ex = C.mes(S, ym).exceso;
  $('plan').innerHTML = !S.sueldo ? '<h2>Tu plan del mes</h2><p class="flojo">Aparecerá aquí cuando rellenes tus datos.</p><p style="margin-top:16px"><button class="pri" data-do="datos">Rellenar mis datos</button></p>' :
    `<h2>Tu plan de ${nMes(ym)}</h2><div class="manda">${l.map(([c, a, n]) => `<div><span style="background:var(${c})"></span><b>${eur(Math.abs(a))}</b>${n}</div>`).join('') || '<div>Este mes no sobra nada para repartir.</div>'}</div>` +
    (ym === hoy() ? `<button class="pri" data-do="cerrar">Cerrar ${nMes(ym)}</button><p class="flojo">Ciérralo cuando hayas apartado el dinero y se actualizarán tus saldos.</p>` : `<p class="flojo">${may(nMes(hoy()))} ya está cerrado.</p>`) +
    (f.falta > .5 ? `<p class="flojo hot">Y aún faltan ${eur(f.falta)} para cubrir el mes.</p>` : '') +
    (Math.abs(ex) >= .5 ? `<p class="flojo">Cuenta ${eur(Math.abs(ex))} ${ex > 0 ? 'gastados de más' : 'ingresados de más'} este mes.</p>` : '') +
    (car && S.colchon < S.mini ? `<p class="flojo">Primero se llena el colchón mínimo de ${eur(S.mini)}: así un imprevisto no te obliga a pedir otro préstamo. Después empieza lo del coche.</p>` : '') +
    (falta > 0 ? `<p class="flojo hot">Hay ${falta} ${falta > 1 ? 'meses' : 'mes'} sin cerrar. Comprueba los saldos en Mis datos.</p>` : '');

  const partes = [['Gastos fijos', C.fijosMes(S), '--fij', 'var(--bg)'], ['Día a día', C.diaMes(S), '--dia', '#0b0b0b'], ['Cuota del coche', C.cuotaMes(S), '--coche', 'light-dark(#fff,#0b0b0b)'], ['Libre para repartir', Math.max(0, m), '--sun', '#0b0b0b']].filter(x => x[1] > 0), tot = C.suma(partes, x => x[1]);
  $('barra').innerHTML = tot ? `<div class="seg" role="img" aria-label="${partes.map(x => `${x[0]}: ${eur(x[1])}`).join(', ')}">${partes.map(([n, a, c, k]) => `<i title="${n}: ${eur(a)}" style="flex:${a / tot} 1 0;background:var(${c});color:${k}">${a / tot > .12 ? Math.round(a / tot * 100) + '%' : ''}</i>`).join('')}</div><ul class="lista">${partes.map(([n, a, c]) => `<li><i style="background:var(${c})"></i><span>${n}</span><b>${eur(a)}</b></li>`).join('')}</ul>` : '<p class="flojo" style="margin-top:8px">Aún no hay gastos.</p>';

  const ini = Math.max(S.coche.saldo, ...S.hist.map(x => x.car)), gm = C.fijosMes(S) + C.diaMes(S) + C.cuotaMes(S);
  const med = (p, c) => `<div class="med"><i style="width:${Math.max(0, Math.min(100, p))}%;background:var(${c})"></i></div>`;
  $('metas').innerHTML = `<div><h2>Coche</h2>${car ? `<strong>Te quedan ${eur(S.coche.saldo)}</strong>${med(100 - S.coche.saldo / ini * 100, '--coche')}<p class="flojo">${ini > S.coche.saldo ? `Has quitado ${eur(ini - S.coche.saldo)} desde que usas la app.` : 'La barra avanza cada vez que cierras un mes.'}</p>` : '<strong>Sin deuda</strong>'}</div>
    <div><h2>Colchón</h2><strong>${eur(S.colchon)} de ${eur(R.meta0)}</strong>${med(R.meta0 ? S.colchon / R.meta0 * 100 : 0, '--col')}<p class="flojo">${gm ? `Hoy te cubre ${(S.colchon / gm).toLocaleString('es-ES', {maximumFractionDigits: 1})} meses de gastos. La meta son ${txt(S.meta) || 0}.` : ''}</p></div>`;
};

const via = () => {
  const s = $('via'), W = s.clientWidth, H = s.clientHeight; if (!W) return;
  const y = H - 74, h = R.hito, hs = [];
  if (S.sueldo) { if (h.mini) hs.push([h.mini, 'Colchón mínimo', '#fff', '#1b1708']); if (h.coche) hs.push([h.coche, 'Coche pagado', '#2036d6', '#fff']); if (h.colchon) hs.push([h.colchon, 'Colchón completo', '#fff', '#1b1708']); }
  hs.sort((a, b) => a[0] - b[0]);
  const max = Math.max(12, ...hs.map(x => x[0])) * 1.04, x0 = 112, X = i => x0 + (W - x0 - 24) * i / max;
  let o = `<rect y="${y}" width="${W}" height="74" fill="#1b1708"/><path d="M0 ${y + 37}H${W}" stroke="#fff" stroke-width="4" stroke-dasharray="26 20"/>`, ult = -99;
  for (let i = 1; i <= max; i++) { const m = C.mas(R.desde, i - 1); if (m.endsWith('-01') && X(i) - ult > 48 && X(i) < W - 24) { ult = X(i); o += `<path d="M${ult} ${y}v9" stroke="#fff" stroke-width="2"/><text x="${ult}" y="${y + 25}" text-anchor="middle" fill="#fff">${m.slice(0, 4)}</text>`; } }
  const bw = 146, bh = 50, alto = i => 8 + i * (bh + 8);
  const px = hs.map(q => X(q[0]));
  o += px.map((x, i) => `<path d="M${x} ${alto(i) + 20}V${y}" stroke="#1b1708" stroke-width="5"/>`).join('');
  o += hs.map(([i, n, bg, k], j) => { const x = Math.max(8, Math.min(W - bw - 8, px[j] - bw / 2)); return `<g><rect x="${x}" y="${alto(j)}" width="${bw}" height="${bh}" rx="8" fill="${bg}" stroke="#1b1708" stroke-width="2.5"/><text x="${x + bw / 2}" y="${alto(j) + 20}" text-anchor="middle" fill="${k}">${n}</text><text class="f" x="${x + bw / 2}" y="${alto(j) + 40}" text-anchor="middle" fill="${k}">${corto(C.mas(R.desde, i - 1))}</text></g>`; }).join('');
  o += `<g transform="translate(10 ${y - 8})"><path d="M2 38V24q0-6 7-7l12-2L32 3q3-3 8-3h19q5 0 8 4l9 12 10 2q6 1 6 7v13z" fill="#c42a12"/><path d="M27 15l9-9q2-2 5-2h8v11zM53 4h6q3 0 5 3l6 8H53z" fill="#cfe6f2"/><path d="M2 30h90v8H2z" fill="#8e1c0a"/><path d="M86 21h5q1 1 1 4h-6z" fill="#ffd02e"/><g fill="#0b0904" stroke="#b9b09a" stroke-width="4"><circle cx="22" cy="38" r="8"/><circle cx="72" cy="38" r="8"/></g></g>`;
  s.innerHTML = o; s.setAttribute('aria-label', hs.length ? 'Camino hasta tus metas: ' + hs.map(q => `${q[1]}, ${cuando(q[0])}`).join('; ') : 'Una carretera con un coche');
};

const mes = () => {
  const ym = hoy(), m = C.mes(S, ym), pres = C.diaMes(S), gast = C.suma(Object.values(m.por), x => x) + m.imprev, q = pres - gast, dias = new Date(ym.slice(0, 4), ym.slice(5), 0).getDate() - new Date().getDate() + 1;
  $('mt').textContent = q >= 0 ? `Te quedan ${eur(q)} para ${nMes(ym)}` : `Te has pasado ${eur(-q)} en ${nMes(ym)}`;
  $('ms').textContent = q > 0 ? `Unos ${eur(q / dias)} al día hasta fin de mes, con ${eur(gast)} gastados de ${eur(pres)}.` : `Llevas ${eur(gast)} de los ${eur(pres)} previstos.`;
  const sel = $('fc'), v = sel.value; sel.innerHTML = S.dia.map(d => `<option value="${d.id}">${esc(d.n || 'Sin nombre')}</option>`).join('') + '<option value="imprevisto">Imprevisto</option><option value="ingreso">Ingreso extra</option>'; if (v) sel.value = v; if (!sel.value) sel.selectedIndex = 0;
  if (!$('ff').value) $('ff').value = dia();
  $('cats').innerHTML = S.dia.map(d => { const g = m.por[d.id] || 0, r = d.a - g; return `<div class="cat"><p><span>${esc(d.n || 'Sin nombre')}</span><b>${eur(g)} de ${eur(d.a)}</b></p><div class="med"><i style="width:${d.a ? Math.min(100, g / d.a * 100) : g ? 100 : 0}%;background:var(${r < 0 ? '--hot' : '--coche'})"></i></div><small class="${r < 0 ? 'hot' : 'flojo'}">${r < 0 ? `Te has pasado ${eur(-r)}` : `Quedan ${eur(r)}`}</small></div>`; }).join('') + (m.imprev ? `<div class="cat"><p><span>Imprevistos</span><b>${eur(m.imprev)}</b></p></div>` : '') + (m.ing ? `<div class="cat"><p><span>Ingresos extra</span><b>+${eur(m.ing)}</b></p></div>` : '') || '<p class="flojo">Añade categorías en Mis datos.</p>';
  const nom = c => c === 'ingreso' ? 'Ingreso extra' : S.dia.find(d => d.id === c)?.n || 'Imprevisto';
  $('movs').innerHTML = m.movs.length ? `<ul class="lista">${[...m.movs].sort((a, b) => a.f < b.f ? 1 : a.f > b.f ? -1 : 0).map(x => `<li><span>${esc(x.n || nom(x.c))}<small>${+x.f.slice(8)} ${nMes(x.f).slice(0, 3)}${x.n ? ' · ' + esc(nom(x.c)) : ''}</small></span><b>${x.c === 'ingreso' ? '+' : ''}${eur2(x.a)}</b><button class="x" data-mov="${x.id}" aria-label="Borrar apunte">×</button></li>`).join('')}</ul>` : '<p class="flojo" style="margin-top:8px">Aún no hay apuntes este mes.</p>';
};

let G = null;
const proyeccion = () => {
  const N = anyos * 12, f = R2.filas[N - 1], h = R2.hito;
  $('pt').textContent = `En ${anyos} años tendrías ${eur(f.col + f.lib)}`;
  $('ps').textContent = (f.car > 0 ? `Y aún deberías ${eur(f.car)} del coche. ` : S.coche.saldo > 0 ? `Y el coche pagado desde ${cuando(h.coche)}. ` : '') + (h.falta && h.falta <= N ? `Ojo: en ${cuando(h.falta)} no te llegaría el dinero.` : '');
  $('hz').innerHTML = [2, 5, 10, 20, 30].map(a => `<button data-an="${a}" aria-pressed="${a === anyos}">${a} años</button>`).join('');
  $('rep').value = S.reparto; $('repv').textContent = S.reparto + ' %'; $('reph').textContent = `Y el ${100 - S.reparto} % al colchón, una vez lleno el mínimo de ${eur(S.mini)}. Cuando una meta se cumple, todo pasa a la otra.`;
  $('mej').value = mejora; $('mejv').textContent = eur(mejora);
  const g = R.hito.coche !== null && h.coche !== null ? R.hito.coche - h.coche : 0;
  $('mejh').textContent = !mejora ? 'Un recibo renegociado, una suscripción menos, unas horas extra. Muévelo para ver qué cambia.' : S.coche.saldo > 0 ? R.hito.coche === null && h.coche !== null ? `Acabarías el coche en ${cuando(h.coche)}.` : g > 0 ? `Acabas el coche ${plazo(g)} antes y te ahorras ${eur(R.intereses - R2.intereses)} en intereses.` : 'El coche acaba el mismo mes, pero ahorras más.' : `Tendrías ${eur(f.col + f.lib - R.filas[N - 1].col - R.filas[N - 1].lib)} más en ${anyos} años.`;

  // Series: pasado cerrado (índices ≤ 0) + simulación
  const q = C.simula(S, {desde: R.desde, modo: 'cuota'}), pas = S.hist.filter(x => C.dif(x.m, R.desde) < -1).map(x => ({i: C.dif(x.m, R.desde) + 1, m: x.m, car: x.car, col: x.col, lib: null}));
  const pts = [...pas, {i: 0, m: C.mas(R.desde, -1), car: S.coche.saldo, col: S.colchon, lib: S.libre}, ...R2.filas.slice(0, N).map((x, i) => ({i: i + 1, m: x.m, car: x.car, col: x.col, lib: x.lib, q: q.filas[i].car}))];
  G = {pts, car: pts.some(p => p.car > 0), lib: pts.some(p => p.lib > 0)};
  if (G.car) pts.find(p => p.i === 0).q = S.coche.saldo;
  $('ley').innerHTML = (G.car ? '<span><i style="border-color:var(--coche)"></i>Deuda del coche</span><span><i style="border-top:2px dashed var(--soft)"></i>Deuda pagando solo la cuota</span>' : '') + '<span><i style="border-color:var(--col)"></i>Colchón</span>' + (G.lib ? '<span><i style="border-color:var(--lib)"></i>Ahorro libre</span>' : '');
  dibuja();
  $('ta').innerHTML = '<tr><th>Final de</th><th>Deuda</th><th>Colchón</th><th>Ahorro libre</th></tr>' + R2.filas.slice(0, N).filter((x, i) => x.m.endsWith('-12') || i === N - 1).map(x => `<tr><td>${x.m.endsWith('-12') ? x.m.slice(0, 4) : corto(x.m)}</td><td>${eur(x.car)}</td><td>${eur(x.col)}</td><td>${eur(x.lib)}</td></tr>`).join('');

  const ops = [['Solo la cuota', q], [`Tu reparto (${S.reparto} % al coche)`, R], ['Todo al coche', C.simula(S, {desde: R.desde, reparto: 100})]], mx = Math.max(1, ...ops.map(x => x[1].hito.coche || 0));
  $('comp').innerHTML = S.coche.saldo > 0 ? ops.map(([n, r]) => `<div class="via3"><h3>${n}</h3><div class="med"><i style="width:${(r.hito.coche ?? mx) / mx * 100}%;background:var(--coche)"></i></div><p class="flojo" style="max-width:none">${r.hito.coche === null ? 'El coche no se termina de pagar.' : `Coche pagado en ${plazo(r.hito.coche)}, con ${eur(r.intereses)} de intereses${S.coche.com ? ' y comisiones' : ''}.`} Dentro de un año tendrías ${eur(r.filas[11].col + r.filas[11].lib)} guardados${r.hito.colchon ? ` y el colchón estaría completo en ${plazo(r.hito.colchon)}` : ''}.</p></div>`).join('') + (S.coche.tin > S.sup.tae ? `<p class="flojo" style="margin-top:20px">El coche te cuesta un ${txt(S.coche.tin)} % y el ahorro te da un ${txt(S.sup.tae) || 0} %, así que adelantar sale más barato. Pero ese dinero ya no vuelve si se rompe la lavadora: por eso primero va el colchón mínimo.</p>` : '') : '<p class="flojo" style="margin-top:8px">Solo tiene sentido mientras hay deuda del coche.</p>';
  const k = S.coche, hayq = k.saldo > 0 && q.hito.coche !== null; $('quita').hidden = !hayq;
  if (hayq) {
    if (document.activeElement !== $('k-extra')) $('k-extra').value = txt(S.extra);
    const c = C.compara(k, S.extra, R.desde);
    $('qr').textContent = S.extra ? `Te ahorras ${eur(c.filas.at(-1).acum)} en intereses y acabas en ${largo(C.mas(R.desde, c.con - 1))}, ${c.solo > c.con ? plazo(c.solo - c.con) + ' antes' : 'el mismo mes'}.` : 'Pon una cantidad para ver el ahorro.';
    $('qt').innerHTML = '<thead><tr><th>Mes</th><th>Interés sin amortizar</th><th>Interés amortizando</th><th>Te quitas</th><th>Ahorro total</th><th>Te queda por pagar</th></tr></thead><tbody>' + c.filas.map(x => `<tr><td>${corto(x.m)}</td><td>${n2.format(x.solo)}</td><td>${n2.format(x.con)}</td><td><b>${n2.format(Math.abs(x.quita) < .005 ? 0 : x.quita)}</b></td><td>${n2.format(Math.abs(x.acum) < .005 ? 0 : x.acum)}</td><td>${eur(x.car)}</td></tr>`).join('') + '</tbody>';
  }
  $('evs').innerHTML = `<ul class="lista">${[...S.eventos].sort((a, b) => a.m < b.m ? -1 : 1).map(e => `<li><span>${esc(e.n)}<small>${largo(e.m)}${e.m < R.desde ? ' (ya pasó)' : ''}</small></span><b>${e.a > 0 ? '+' : ''}${eur(e.a)}</b><button class="x" data-ev="${e.id}" aria-label="Quitar ${esc(e.n)}">×</button></li>`).join('')}</ul>`;
};
const dibuja = () => {
  const s = $('gr'), W = s.clientWidth, H = s.clientHeight; if (!W || !G) return;
  const {pts} = G, a = pts[0].i, z = pts.at(-1).i, top = Math.max(100, ...pts.flatMap(p => [p.car, p.col, p.lib || 0, p.q || 0]));
  const e = 10 ** Math.floor(Math.log10(top / 4)), paso = [1, 2, 2.5, 5, 10].map(k => k * e).find(k => k * 4 >= top), mx = Math.ceil(top / paso) * paso, mk = v => v && mx >= 10000 ? (v / 1000).toLocaleString('es-ES') + ' mil' : v.toLocaleString('es-ES', {useGrouping: 'always'});
  const L = 54, X = i => L + (W - L - 12) * (i - a) / (z - a), Y = v => 14 + (H - 44) * (1 - v / mx);
  let o = ''; for (let v = 0; v <= mx + 1; v += paso) o += `<path d="M${L} ${Y(v)}H${W - 12}" stroke="var(--line)"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end">${mk(v)}</text>`;
  let u = -99; for (const p of pts) if (p.m.endsWith('-01') && X(p.i) - u > 52 && X(p.i) < W - 26) { u = X(p.i); o += `<text x="${u}" y="${H - 8}" text-anchor="middle">${p.m.slice(0, 4)}</text>`; }
  if (a < 0) o += `<path d="M${X(0)} 14V${Y(0)}" stroke="var(--soft)"/><text x="${X(0) + 5}" y="24">Hoy</text>`;
  const linea = (k, c, x = '') => { const l = pts.filter(p => p[k] != null); return `<path d="M${l.map(p => `${X(p.i).toFixed(1)} ${Y(p[k]).toFixed(1)}`).join('L')}" fill="none" stroke="var(${c})" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round" ${x}/>`; };
  if (G.car) o += linea('q', '--soft', 'stroke-width="1.5" stroke-dasharray="6 4"').replace('stroke-width="2.5" ', '');
  if (G.lib) o += linea('lib', '--lib'); o += linea('col', '--col'); if (G.car) o += linea('car', '--coche');
  s.innerHTML = o + '<g id="cur"></g>'; G.X = X; G.Y = Y; G.W = W; G.H = H; $('tip').hidden = true;
};
const senala = k => {
  const p = G.pts[k]; if (!p) return; G.k = k; const x = G.X(p.i), pr = (c, v) => `<circle cx="${x}" cy="${G.Y(v)}" r="5" fill="var(${c})" stroke="var(--bg)" stroke-width="2"/>`;
  $('cur').innerHTML = `<path d="M${x} 14V${G.Y(0)}" stroke="var(--soft)"/>` + (G.lib && p.lib != null ? pr('--lib', p.lib) : '') + pr('--col', p.col) + (G.car ? pr('--coche', p.car) : '');
  const t = $('tip'); t.innerHTML = `<b>${may(largo(p.m))}</b>` + (G.car ? `<p>Deuda <b>${eur(p.car)}</b></p>` + (p.q != null ? `<p>Con solo la cuota <b>${eur(p.q)}</b></p>` : '') : '') + `<p>Colchón <b>${eur(p.col)}</b></p>` + (G.lib && p.lib != null ? `<p>Ahorro libre <b>${eur(p.lib)}</b></p>` : '');
  t.hidden = false; t.style.left = Math.max(0, x > G.W / 2 ? x - 234 : Math.min(x + 14, G.W - 220)) + 'px';
};
const fuera = () => { $('tip').hidden = true; if ($('cur')) $('cur').innerHTML = ''; };
$('gr').addEventListener('pointermove', e => { const x = e.clientX - $('gr').getBoundingClientRect().left; let k = 0; G.pts.forEach((p, i) => { if (Math.abs(G.X(p.i) - x) < Math.abs(G.X(G.pts[k].i) - x)) k = i; }); senala(k); });
$('gr').addEventListener('pointerdown', e => $('gr').dispatchEvent(new PointerEvent('pointermove', e)));
$('gr').addEventListener('pointerleave', e => e.pointerType === 'mouse' && fuera()); $('gr').addEventListener('blur', fuera);
$('gr').addEventListener('keydown', e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { e.preventDefault(); senala(Math.max(0, Math.min(G.pts.length - 1, (G.k ?? 0) + d))); } });

const datos = () => { const m = C.margen(S); $('libre').textContent = !S.sueldo ? 'Pon tu sueldo y tus gastos: aquí verás lo que te queda libre.' : m >= 0 ? `Te quedan ${eur(m)} al mes para el coche y el colchón` : `Te faltan ${eur(-m)} al mes`; };

// —— Formularios de datos. data-k es la ruta dentro de S.
const campo = (k, t, v, ay = '') => `<label>${t}<input id="k-${k.replace(/\./g, '-')}" data-k="${k}" inputmode="decimal" autocomplete="off" value="${txt(v)}" placeholder="0">${ay && `<small>${ay}</small>`}</label>`;
const ops = (l, v) => l.map(([k, t]) => `<option value="${k}"${String(k) === String(v) ? ' selected' : ''}>${t}</option>`).join('');
const monta = () => {
  $('d-sueldo').innerHTML = campo('sueldo', 'Neto al mes', S.sueldo, 'Lo que te llega al banco.') + `<label>Pagas extra<select id="k-pagas" data-t="pagas">${ops([['', 'No, o prorrateadas'], ['6,12', 'Junio y diciembre'], ['7,12', 'Julio y diciembre']], S.pagas)}</select></label>` + (S.pagas ? campo('paga', 'Neto de cada paga extra', S.paga) : '');
  $('d-fijos').innerHTML = S.fijos.map((f, i) => `<div class="gasto"><input class="n" id="fn${f.id}" data-t="fijos.${i}.n" value="${esc(f.n)}" aria-label="Nombre del gasto" placeholder="Nombre" maxlength="60"><input id="fa${f.id}" data-k="fijos.${i}.a" inputmode="decimal" value="${txt(f.a)}" placeholder="0" aria-label="Importe de ${esc(f.n)}"><select id="fs${f.id}" data-k="fijos.${i}.cada" aria-label="Cada cuánto">${ops(Object.entries(C.CADA), f.cada)}</select><button class="x" data-del="fijos.${i}" aria-label="Quitar ${esc(f.n)}">×</button></div>`).join('') + '<button data-add="fijos" style="margin-top:12px">Añadir gasto fijo</button>';
  $('d-dia').innerHTML = S.dia.map((f, i) => `<div class="gasto s"><input id="dn${f.id}" data-t="dia.${i}.n" value="${esc(f.n)}" aria-label="Nombre de la categoría" placeholder="Nombre" maxlength="60"><input id="da${f.id}" data-k="dia.${i}.a" inputmode="decimal" value="${txt(f.a)}" placeholder="0" aria-label="Importe de ${esc(f.n)}"><button class="x" data-del="dia.${i}" aria-label="Quitar ${esc(f.n)}">×</button></div>`).join('') + '<button data-add="dia" style="margin-top:12px">Añadir categoría</button>';
  $('d-coche').innerHTML = campo('coche.saldo', 'Capital pendiente', S.coche.saldo, 'Lo que te costaría cancelarlo hoy, no la suma de cuotas.') + campo('coche.cuota', 'Cuota mensual', S.coche.cuota) + campo('coche.tin', 'Interés anual (TIN, %)', S.coche.tin) + campo('coche.com', 'Comisión por adelantar (%)', S.coche.com, 'Míralo en tu contrato. Si no hay, 0.');
  $('d-colchon').innerHTML = campo('colchon', 'Ya tengo ahorrado', S.colchon) + campo('mini', 'Colchón mínimo', S.mini, 'Se llena antes de adelantar nada al coche.') + campo('meta', 'Meta en meses de gastos', S.meta, 'Lo habitual es entre 3 y 6.') + campo('libre', 'Otro ahorro libre', S.libre);
  $('sup').innerHTML = campo('sup.sube', 'Subida del sueldo al año (%)', S.sup.sube) + campo('sup.inf', 'Subida de los gastos al año (%)', S.sup.inf) + campo('sup.tae', 'Interés de tu ahorro (%)', S.sup.tae);
  donde();
};
const mete = (ruta, v) => { const p = ruta.split('.'), u = p.pop(); p.reduce((o, k) => o[k], S)[u] = v; };
document.addEventListener('input', e => {
  const t = e.target, {k, t: tx} = t.dataset;
  if (k) { let v = C.num(t.value); if (!k.startsWith('sup.')) v = Math.max(0, v); if (k === 'meta') v = Math.min(24, v); if (k.startsWith('sup.')) v = Math.max(-20, Math.min(30, v)); mete(k, v); }
  else if (tx) { mete(tx, t.value); if (tx === 'pagas') { monta(); $('k-pagas').focus(); } }
  else if (t.id === 'rep') S.reparto = +t.value;
  else if (t.id === 'mej') { mejora = +t.value; return pinta(); }
  else return;
  guarda(); pinta();
});

$('fa').onsubmit = e => {
  e.preventDefault(); const a = C.num($('fi').value), f = $('ff').value || dia(); if (a <= 0) return $('fi').focus();
  haz(`Apuntado: ${eur2(a)}`, () => S.movs.push({id: C.nid(), a, c: $('fc').value, n: $('fn').value.trim(), f}));
  if (f.slice(0, 7) !== hoy()) toast(`Apuntado en ${largo(f.slice(0, 7))}. No sale en la lista de este mes.`);
  $('fi').value = $('fn').value = ''; $('ff').value = dia(); $('fi').focus();
};
$('fe').onsubmit = e => {
  e.preventDefault(); const a = Math.abs(C.num($('ea').value)); if (!a) return $('ea').focus();
  haz('Añadido a la proyección', () => S.eventos.push({id: C.nid(), n: $('en').value.trim(), a: a * $('et').value, m: $('em').value})); $('en').value = $('ea').value = '';
};
$('em').innerHTML = Array.from({length: 120}, (_, i) => C.mas(hoy(), i)).map(m => `<option value="${m}">${may(largo(m))}</option>`).join('');

$('cierre').querySelector('form').onsubmit = e => {
  e.preventDefault(); $('cierre').close(); const ym = R.desde, v = {coche: Math.max(0, C.num($('cc').value)), colchon: C.num($('ck').value), libre: C.num($('cl').value)};
  if (ym === hoy()) haz(`${may(nMes(ym))} cerrado`, () => C.cierra(S, ym, v));
};
const abre = () => {
  const f = R.filas[0], r = v => txt(Math.round(v * 100) / 100); $('ct').textContent = `Cerrar ${nMes(R.desde)}`;
  $('cc').value = r(f.aCoche); $('ck').value = r(f.aCol); $('cl').value = r(f.aLib); $('lcoche').hidden = !S.coche.saldo; $('llib').hidden = !S.libre && !r(f.aLib); $('cierre').showModal();
};
const texto = () => JSON.stringify(S, null, 1);
const acc = {
  mio() { S = nuevo(); guarda(); monta(); aviso(); location.hash = 'datos'; pinta(); $('k-sueldo').focus(); },
  datos() { location.hash = 'datos'; }, no() { $('cierre').close(); }, cerrar: abre,
  otro() { const r = choque; choque = null; adopta(r); aviso(); }, este() { base = choque.ts; choque = null; S.ts = Date.now(); pon('finanzas', S); sube(); aviso(); }
};
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.do) acc[d.do]();
  else if (d.an) { anyos = +d.an; pinta(); document.querySelector(`[data-an="${anyos}"]`).focus(); }
  else if (d.mov) haz('Apunte borrado', () => S.movs = S.movs.filter(x => x.id !== d.mov));
  else if (d.ev) haz('Quitado', () => S.eventos = S.eventos.filter(x => x.id !== d.ev));
  else if (d.del) { const [l, i] = d.del.split('.'); haz('Quitado', () => S[l].splice(i, 1)); }
  else if (d.add) { const id = C.nid(); S[d.add].push({id, n: '', a: 0, ...(d.add === 'fijos' && {cada: 1})}); guarda(); monta(); pinta(); $((d.add === 'fijos' ? 'fn' : 'dn') + id).focus(); }
});
$('exp').onclick = async () => {
  const filename = `finanzas-${dia()}.json`;
  if (window.claude?.use) { try { const d = await claude.use('downloads'); if (d) return await d.save({filename, data: texto()}); toast('Aquí no se puede descargar. Usa «Copiar como texto».'); } catch { toast('No se ha guardado la copia.'); } return; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([texto()], {type: 'application/json'})); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
$('cop').onclick = async () => { try { await navigator.clipboard.writeText(texto()); toast('Copiado. Pégalo en una nota.'); } catch { toast('El navegador no ha dejado copiar.'); } };
$('imp').onclick = () => $('fich').click();
$('fich').onchange = async e => { const f = e.target.files[0]; e.target.value = ''; if (!f) return; let r = null; try { r = C.limpia(JSON.parse(await f.text())); } catch {} if (!r) return toast('Ese archivo no es una copia de Mis finanzas.'); haz('Copia recuperada', () => { const ts = S.ts; S = r; S.ts = ts; }); aviso(); };
$('cero').onclick = () => { haz('Todo borrado', () => { const ts = S.ts; S = nuevo(); S.ts = ts; }); aviso(); };

const ro = new ResizeObserver(() => { if (vista === 'resumen') via(); if (vista === 'proyeccion') dibuja(); }); ro.observe(document.body);
addEventListener('hashchange', ve);
addEventListener('storage', e => { if (e.key === 'finanzas') { const r = C.limpia(lee('finanzas')); if (r && r.ts > S.ts) { S = r; base = lee('finanzas-base') || 0; monta(); pinta(); aviso(); } } });
document.addEventListener('visibilitychange', () => { if (document.hidden) sube(); else pinta(); });
monta(); aviso(); ve(); if (nube === 'busca') conecta();
// Si se publica una versión nueva con la app abierta, no se pierde lo que estabas escribiendo.
const hot = window.claude?.hot, borr = ['fi', 'fc', 'fn', 'en', 'ea', 'et', 'em'];
hot?.snapshot?.(() => ({b: borr.map(i => $(i).value)})); hot?.ready?.(d => d?.b?.forEach((v, i) => { if (v) $(borr[i]).value = v; }));
}
