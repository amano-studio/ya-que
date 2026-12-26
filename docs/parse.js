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

// Próximas fechas de unos días de la semana (0 = domingo), empezando por hoy.
function nextDays(days, count, now = new Date()) {
  const out = [];
  for (let i = 0; out.length < count; i++) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i);
    if (days.includes(d.getDay())) out.push(iso(d));
  }
  return out;
}

// r.days: días de la semana nombrados sin fecha concreta; la app pregunta cuál.
// keepDay deja el día dentro del texto (cuando no era un plazo).
// Aviso de calendario: a las 9:00 del día límite, o a la hora siguiente si ya ha pasado.
function calendar(x, now = new Date()) {
  let a = new Date(x.due + 'T09:00');
  if (a <= now) a = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() + 1);
  const p = n => String(n).padStart(2, '0'), f = d => iso(d).replace(/-/g, '') + 'T' + p(d.getHours()) + p(d.getMinutes()) + '00';
  const b = new Date(+a + Math.max(x.min || 0, 15) * 6e4), rule = x.every === 7 ? 'RRULE:FREQ=WEEKLY' : '', note = x.take ? 'Llevar: ' + x.take : '';
  const q = new URLSearchParams({action: 'TEMPLATE', text: x.t, dates: f(a) + '/' + f(b)});
  if (note) q.set('details', note);
  if (rule) q.set('recur', rule);
  const e = s => s.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ya que//ES', 'BEGIN:VEVENT', 'UID:' + x.id + '@ya-que', 'DTSTAMP:' + now.toISOString().replace(/[-:]|\.\d+/g, ''),
    'DTSTART:' + f(a), 'DTEND:' + f(b), 'SUMMARY:' + e(x.t), note && 'DESCRIPTION:' + e(note), rule,
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + e(x.t), 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR', ''].filter((l, i, L) => l || i === L.length - 1).join('\r\n');
  return {url: 'https://calendar.google.com/calendar/render?' + q, ics};
}

// ¿Toca recordar la copia? c: {at: última copia, later: «ahora no» hasta}.
function backupDue(items, c, now = Date.now()) {
  const mine = items.filter(x => !x.ex && !x.doneAt);
  if (mine.length < 3 || c.later > now) return false;
  return c.at ? now - c.at > 14 * 864e5 && mine.some(x => x.created > c.at) : mine.some(x => now - x.created > 2 * 864e5);
}

function parse(s, now = new Date(), keepDay = false) {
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
  else {
    const W = '(domingo|lunes|martes|mi[ée]rcoles|jueves|viernes|s[áa]bado)', PRE = '(?:,\\s*|\\s+|^)(?:(?:antes del|para el|hasta el|el|este|para|hasta)\\s+)';
    const M = '(' + MONTH.join('|') + ')';
    if (m = cut(new RegExp('(?:' + PRE + '(?:' + W + ',?\\s+)?|(?:,\\s*|\\s+|^)' + W + ',?\\s+)(?:el\\s+)?(\\d{1,2})\\s+de\\s+' + M + END, 'i'))) day(+m[3], MONTH.indexOf(norm(m[4])));
    else if (m = cut(new RegExp('(?:' + PRE + ')?(?<![a-záéíóúñ])' + W + ',?\\s+(?:el\\s+)?(\\d{1,2})\\/(\\d{1,2})(?!\\d)', 'i'))) day(+m[2], m[3] - 1);
    else if ((m = s.match(new RegExp('(?:' + PRE + ')?(?<![a-záéíóúñ])' + W + '\\s+(\\d{1,2})(?!\\d|\\s*(?:min|h|:))', 'i')))) {
      const d = nextDays([WDAY.indexOf(norm(m[1]))], 60, now).find(x => +x.slice(8) === +m[2]);
      if (d) { cut(new RegExp(m[0].replace(/[^\wáéíóúñ ,]/g, ''), 'i')); r.due = d; }
    }
    const found = r.due || new RegExp('(?:de )?' + W + ' a ' + W + END, 'i').test(s) ? []
      : [...new Set([...s.matchAll(new RegExp('(?<![a-záéíóúñ])' + W + 's?' + END, 'gi'))].map(x => WDAY.indexOf(norm(x[1]))))];
    if (found.length) {
      r.days = found;
      r.due = nextDays(found, 2, now).find(x => x > iso(now));
      const weekly = found.length === 1 && (m = s.match(new RegExp('(?:,\\s*|\\s+|^)(?:cada|todos los|los)\\s+' + W + 's?' + END, 'i')));
      if (weekly) { r.every = 7; if (!keepDay) cut(new RegExp(m[0], 'i')); }
      else if (found.length === 1 && !keepDay && (m = s.match(new RegExp(PRE + '(?:pr[óo]ximo\\s+)?' + W + '(?:\\s+(?:que viene|pr[óo]ximo))?(?=\\s*(?:[,.]|$)|\\s+(?:y|cuando|ya que|llev)|' + '\\s+\\S)', 'i')))
        // «Preguntar si abren el domingo»: ahí el día forma parte de la frase.
        && !/(^|\s)(si|que|qué|cuándo|dónde|cómo)\s/i.test(s.slice(0, m.index + 1))) s = s.slice(0, m.index) + ' ' + s.slice(m.index + m[0].length);
    }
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
    if (x.k === 'h') return id.startsWith('h-') ? [{id, k: 'h'}] : [];
    if (x.k === 'r') return str(x.name, 40) ? [{id, k: 'r', name: str(x.name, 40), m: ids(x.m), time: num(x.time)}] : [];
    if (x.k !== 'i' || !str(x.t, 200)) return [];
    const v = {id, k: 'i', t: str(x.t, 200), m: ids(x.m), min: num(x.min, 10) || 10, take: str(x.take, 100), every: num(x.every), created: num(x.created, Date.now())};
    if (/^\d{4}-\d\d-\d\d$/.test(x.due)) v.due = x.due;
    if (num(x.next)) v.next = x.next;
    if (Number.isInteger(x.wd) && x.wd >= 0 && x.wd < 7) v.wd = x.wd;
    if (num(x.doneAt)) v.doneAt = x.doneAt;
    if (Array.isArray(x.log)) v.log = x.log.filter(n => num(n)).slice(-60);
    return [v];
  });
}

if (typeof module !== 'undefined') module.exports = {parse, calendar, backupDue, dayWord, nextDays, norm, fit, clean, iso};
