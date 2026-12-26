// Interpreta una frase en español. Sin DOM: lo usan la app y las pruebas.
const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').trim();
const VERB = {salga:'salgo',vaya:'voy',vea:'veo',pase:'paso',este:'estoy',haga:'hago',cocine:'cocino',abra:'abro',llame:'llamo',tenga:'tengo',llegue:'llego',vuelva:'vuelvo',quede:'quedo',coja:'cojo',visite:'visito',baje:'bajo',suba:'subo',saque:'saco',lleve:'llevo',ponga:'pongo'};
const NUM = {un:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,quince:15,veinte:20,veinticinco:25,treinta:30,cuarenta:40,'cuarenta y cinco':45,cincuenta:50};
const WDAY = ['domingo','lunes','martes','miercoles','jueves','viernes','sabado'];
const MONTH = ['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const END = '(?![a-záéíóúñ])';
const iso = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');

// «hoy», «mañana» o «pasado mañana» como fecha; null si es otra cosa.
function dayWord(s, now = new Date()) {
  const n = ['hoy', 'manana', 'pasado manana'].indexOf(norm(s).replace(/^(para|hasta) /, ''));
  return n < 0 ? null : iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + n));
}

function parse(s, now = new Date()) {
  const r = {};
  let m;
  const cut = re => { const x = s.match(re); if (x) s = s.replace(x[0], ' '); return x; };

  // Al dictar, los números llegan a veces en letra.
  s = s.replace(new RegExp('(^|\\s)(?:una|1) hora y media' + END, 'gi'), '$190 min')
    .replace(new RegExp('(^|\\s)media hora' + END, 'gi'), '$130 min')
    .replace(new RegExp('(^|\\s)(cuarenta y cinco|' + Object.keys(NUM).join('|') + ')(?=\\s+(?:minutos?|horas?|d[ií]as?|semanas?|mes(?:es)?|años?)' + END + ')', 'gi'), (_, a, w) => a + NUM[norm(w)]);

  if (m = cut(new RegExp(',?\\s*cada\\s+(\\d+\\s+)?(días?|dias?|semanas?|mes(?:es)?|años?)' + END, 'i')))
    r.every = (parseInt(m[1]) || 1) * {d: 1, s: 7, m: 30, a: 365}[norm(m[2])[0]];
  if (m = cut(new RegExp('(?:,\\s*|\\s+|^)(?:unos |en )?(\\d+)\\s*(minutos?|min|horas?|h)' + END + '\\.?', 'i')))
    r.min = m[1] * (/^h/i.test(m[2]) ? 60 : 1);

  const day = (d, mo) => {
    let x = new Date(now.getFullYear(), mo, d);
    if (x.getMonth() !== mo) return;
    if (iso(x) < iso(now)) x = new Date(now.getFullYear() + 1, mo, d);
    r.due = iso(x);
  };
  if (m = cut(/,?\s*antes del?\s+(\d{1,2})\/(\d{1,2})(?!\d)/i)) day(+m[1], m[2] - 1);
  else if (m = cut(new RegExp(',?\\s*antes del?\\s+(\\d{1,2})\\s+de\\s+(' + MONTH.join('|') + ')' + END, 'i'))) day(+m[1], MONTH.indexOf(norm(m[2])));
  else if (m = cut(/,?\s*antes del\s+(domingo|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado)/i)) {
    const w = WDAY.indexOf(norm(m[1]));
    r.due = iso(new Date(now.getFullYear(), now.getMonth(), now.getDate() + ((w - now.getDay() + 7) % 7 || 7)));
  }

  // No confunde «por la mañana» ni «el pan de hoy» con una fecha.
  if (!r.due) {
    const D = '(pasado mañana|mañana|hoy)';
    if (m = s.match(new RegExp('^\\s*' + D + '\\s+por la\\s', 'i'))) r.due = dayWord(m[1], now);
    else if ((m = cut(new RegExp('^\\s*(?:para )?' + D + '(?=[\\s,])', 'i')))
      || (m = cut(new RegExp('(?<!(?:^|\\s)(?:de|del|la|el|las|esta|cada|una|por|lo|y))(?:,\\s*|\\s+)(?:(?:para|hasta|antes de)\\s+)?' + D + '(?=\\s*(?:[,.]|$)|\\s+(?:cuando|ya que|y llev|llev))', 'i')))) r.due = dayWord(m[1], now);
  }

  const TAKE = 'llev(?:ar|o|ando)\\s+([^,]+?)(?=,|\\s+cuando\\s|\\s*$)';
  if (m = cut(new RegExp('(?:,\\s*(?:y\\s+)?|\\s+y\\s+)' + TAKE, 'i'))
    || /\bcuando\s.*\sllev(ar|ando)\s/i.test(s) && !/\b(pueda|que|a)\s+llevar\s/i.test(s) && cut(new RegExp('\\s+' + TAKE, 'i')))
    r.take = m[1].trim().replace(/\.$/, '');

  if (m = cut(/(?:^|,\s*|\s+)(?:cuando|ya que)\s+([^,]+)/i)) {
    const p = m[1].trim().replace(/\.$/, '').split(/\s+/);
    p[0] = VERB[norm(p[0])] || p[0].toLowerCase();
    r.mom = p.join(' ');
  }
  r.t = s.replace(/\s+/g, ' ').replace(/\s+,/g, ',').replace(/^[\s,]+|[\s,]+$/g, '');
  r.t = r.t.charAt(0).toUpperCase() + r.t.slice(1);
  return r;
}

// Reparte lo que cabe en el tiempo disponible, respetando el orden.
function fit(list, budget) {
  if (!budget) return [list, []];
  const yes = [], no = [];
  let sum = 0;
  for (const i of list) sum + i.min <= budget ? (sum += i.min, yes.push(i)) : no.push(i);
  return [yes, no];
}

// Deja solo datos válidos al importar una copia. Devuelve null si no es una copia de la app.
function clean(raw) {
  if (!raw || raw.app !== 'yaque' || !Array.isArray(raw.data)) return null;
  const str = (x, n) => typeof x === 'string' ? x.slice(0, n) : '';
  const num = (x, d = 0) => Number.isFinite(x) && x >= 0 ? x : d;
  const ids = x => Array.isArray(x) ? x.filter(i => typeof i === 'string').slice(0, 100) : [];
  return raw.data.flatMap(x => {
    const id = str(x?.id, 40);
    if (!id) return [];
    if (x.k === 'm') return str(x.name, 60) ? [{id, k: 'm', name: str(x.name, 60)}] : [];
    if (x.k === 'r') return str(x.name, 40) ? [{id, k: 'r', name: str(x.name, 40), m: ids(x.m), time: num(x.time)}] : [];
    if (x.k !== 'i' || !str(x.t, 200)) return [];
    const v = {id, k: 'i', t: str(x.t, 200), m: ids(x.m), min: num(x.min, 10) || 10, take: str(x.take, 100), every: num(x.every), created: num(x.created, Date.now())};
    if (/^\d{4}-\d\d-\d\d$/.test(x.due)) v.due = x.due;
    if (num(x.next)) v.next = x.next;
    if (num(x.doneAt)) v.doneAt = x.doneAt;
    if (Array.isArray(x.log)) v.log = x.log.filter(n => num(n)).slice(-60);
    return [v];
  });
}

if (typeof module !== 'undefined') module.exports = {parse, dayWord, norm, fit, clean, iso};
