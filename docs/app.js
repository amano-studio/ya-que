{
const $=i=>document.getElementById(i),DAY=864e5,KEY='yaque';
const esc=s=>String(s).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt()+';');
const BASE=[['casa','salgo de casa'],['super','voy al súper'],['farmacia','paso por la farmacia'],['sofa','estoy en el sofá'],['cola','me toca esperar'],['cocina','voy a cocinar'],['orde','abro el ordenador']];
const EV=[[1,'Cada día'],[7,'Cada semana'],[14,'Cada 2 semanas'],[30,'Cada mes'],[90,'Cada 3 meses'],[180,'Cada 6 meses'],[365,'Cada año']];
$('ev').insertAdjacentHTML('beforeend',EV.map(e=>`<option value="${e[0]}">${e[1]}</option>`).join(''));
const DNAME=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'],noon=d=>new Date(d+'T12:00'),start=d=>+new Date(d+'T00:00');
let all=new Map,sel=new Set,time=0,bag=new Set,ready=false,undoFn=null,tt,cur=null,fsel=new Set,touched=new Set,auto=null;
const ruts=()=>[...all.values()].filter(x=>x.k==='r');
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,8);
const items=()=>[...all.values()].filter(x=>x.k==='i');
const low=s=>s.charAt(0).toLowerCase()+s.slice(1);
const allMoms=()=>[...BASE.map(([id,name])=>({id,name})),...[...all.values()].filter(x=>x.k==='m').map(x=>({...x,name:low(x.name)}))];
// Un momento de serie se puede ocultar (doc k:'h'); si algo lo usa, se ve igualmente.
const uses=id=>items().some(x=>!x.doneAt&&x.m.includes(id))||ruts().some(r=>r.m.includes(id));
const moms=()=>allMoms().filter(m=>!all.has('h-'+m.id)||uses(m.id));
const mname=id=>allMoms().find(m=>m.id===id)?.name;
const live=x=>!x.doneAt&&!(x.next>Date.now());
const left=x=>x.due?Math.round((new Date(x.due+'T12:00')-new Date(iso(new Date)+'T12:00'))/DAY):null;
const date=t=>new Date(t).toLocaleDateString('es',{day:'numeric',month:'short'});
const dur=n=>n<60?n+' min':Math.floor(n/60)+' h'+(n%60?' '+n%60+' min':'');

// Guardado en el dispositivo.
const load=()=>{try{const a=JSON.parse(localStorage.getItem(KEY)||'[]');all=new Map(a.map(x=>[x.id,x]));return true}catch{return false}};
function commit(){try{localStorage.setItem(KEY,JSON.stringify([...all.values()]))}catch{toast('No se ha podido guardar. Puede que no quede espacio en el dispositivo.')}}
function write(id,v){if(v?.k==='i')v.m.forEach(m=>all.delete('h-'+m));if(v)all.set(id,v);else all.delete(id);commit();draw()}
const save=v=>write(v.id,v);
function toast(m,fn,act='Deshacer'){$('tmsg').textContent=m;$('undo').textContent=act;undoFn=fn;$('undo').hidden=!fn;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,7000)}
$('undo').onclick=()=>{$('toast').hidden=true;undoFn?.()};

const li=(x,done)=>{const d=left(x),w=Math.floor((Date.now()-x.created)/DAY),b=[];
  if(!done){if(d!==null)b.push(`<span class="${d<3?'hot':''}">${d<0?'Se pasó el '+date(x.due+'T12:00'):d===0?'Hoy es el último día':d===1?'Hasta mañana':'Hasta el '+date(x.due+'T12:00')}</span>`);
  b.push(`<span>${dur(x.min)}</span>`);const n=x.m.map(mname).filter(Boolean);b.push(`<span>${n.length?esc(n.join(' / ')):'Sin momento'}</span>`);
  if(x.every)b.push(`<span>${x.wd>=0&&x.every===7?'cada '+DNAME[x.wd]:(EV.find(e=>e[0]===x.every)?.[1]||'Cada '+x.every+' días').toLowerCase()}</span>`);
  if(w>13&&!x.every)b.push(`<span>espera desde hace ${w} días</span>`)}
  return `<li>${done?'':`<button class="ok" id="ok-${esc(x.id)}" data-ok="${esc(x.id)}" aria-label="Hecho: ${esc(x.t)}"><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l4 4 8-10"/></svg></button>`}<button class="tx" id="tx-${esc(x.id)}" data-ed="${esc(x.id)}"><b>${esc(x.t)}</b>${done||b.join('<span> · </span>')}</button></li>`};
const ul=(a)=>`<ul>${a.map(x=>li(x)).join('')}</ul>`;

function draw(){
  const f=document.activeElement?.id,open=[...document.querySelectorAll('#out details[open]')].map(d=>d.id);
  const A=items().filter(live).sort((a,b)=>{const p=x=>{const d=left(x);return d===null?999:d<3?d:500+d};return p(a)-p(b)||a.created-b.created});
  const M=moms();for(const s of sel)if(!M.some(m=>m.id===s))sel.delete(s);
  const names=M.filter(m=>sel.has(m.id)).map(m=>m.name);
  $('say').textContent='Ya que '+(names.length?(names.length>1?names.slice(0,-1).join(', ')+' y '+names.at(-1):names[0]):'')+'…';
  if(!names.length)$('say').textContent='Ya que…';
  $('moms').innerHTML=M.map(m=>{const n=A.filter(x=>x.m.includes(m.id)).length;return`<button id="m-${esc(m.id)}" data-m="${esc(m.id)}" aria-pressed="${sel.has(m.id)}">${esc(m.name)}${n?`<span class="n">${n}</span>`:''}</button>`}).join('');
  const RU=ruts(),key=(m,t)=>[...m].sort().join()+'|'+t,now=key(sel,time);
  $('rw').hidden=!RU.length;$('ruts').innerHTML=RU.map(r=>`<button id="r-${esc(r.id)}" data-r="${esc(r.id)}" aria-pressed="${key(r.m,r.time)===now}">${esc(r.name)}</button>`).join('');
  $('save').hidden=sel.size<2||RU.some(r=>key(r.m,r.time)===now);
  $('time').innerHTML=[[5,'5 min'],[15,'15 min'],[30,'30 min'],[60,'1 hora'],[0,'Sin prisa']].map(([v,l])=>`<button id="tm-${v}" data-t="${v}" aria-pressed="${time===v}">${l}</button>`).join('');
  if(!ready)return;
  $('add').disabled=false;
  const q=norm($('q').value);$('q').hidden=sel.size>0||A.length<8&&!q;
  let S=sel.size?A.filter(x=>x.m.some(i=>sel.has(i))):q?A.filter(x=>norm(x.t+' '+(x.take||'')+' '+x.m.map(mname).join(' ')).includes(q)):A;
  const [y,n]=fit(S,time);
  let h=!sel.size&&!q&&!time&&backupDue(items(),copy())?`<div class="tip"><b>${copy().at?'Hace más de dos semanas de tu última copia':'Aún no tienes ninguna copia de tu lista'}</b><p>Tu lista está solo en este dispositivo. Con una copia podrás recuperarla.</p><div class="row"><button id="cy">Guardar copia</button><button id="cn">Ahora no</button></div></div>`:'';
  if(!items().length){$('ttl').textContent='Aún no hay nada esperando';$('sub').textContent='';
    h=`<div class="empty"><p>Apunta esas cosas pequeñas que no tienen hora: devolver algo, comprar pilas, hacer una llamada. Di en qué momento encajan y olvídate. Cuando llegue ese momento, márcalo y aquí saldrá todo lo que puedes aprovechar.</p><button id="ex">Probar con ejemplos</button></div>`}
  else{
    $('ttl').textContent=sel.size?(y.length?'Aprovecha y…':S.length?'No cabe nada en '+dur(time):'Nada pendiente para esto'):q?'Resultados':time?(y.length||!S.length?'Te cabe en ':'No cabe nada en ')+dur(time):'Esperando su momento';
    $('sub').textContent=y.length?`${y.length} ${y.length>1?'cosas':'cosa'}, ${dur(y.reduce((a,x)=>a+x.min,0))} en total`:n.length?'Lo más corto son '+dur(Math.min(...n.map(x=>x.min))):'';
    const T=[...new Set(y.map(x=>x.take).filter(Boolean))];
    if(sel.size&&T.length)h+=`<div class="bag"><h3>Llévate</h3>${T.map((t,i)=>`<label><input type="checkbox" id="b-${i}" data-b="${esc(t)}" ${bag.has(t)?'checked':''}><span>${esc(t)}</span></label>`).join('')}</div>`;
    h+=ul(y);
    if(n.length)h+=`<h3>Si te sobra tiempo</h3>`+ul(n);
    const U=sel.size?A.filter(x=>!S.includes(x)&&x.due&&left(x)<3):[];
    if(U.length)h+=`<h3>No es el momento, pero corre prisa</h3>`+ul(U);
    const Z=items().filter(x=>!x.doneAt&&!live(x)).sort((a,b)=>a.next-b.next);
    if(Z.length)h+=`<details id="dz"><summary>Vuelven más adelante (${Z.length})</summary><ul>${Z.map(x=>li(x,`<span>Vuelve el ${date(x.next)}</span>`)).join('')}</ul></details>`;
    const D=items().flatMap(x=>(x.log||[]).map(at=>({x,at}))).sort((a,b)=>b.at-a.at);
    if(D.length)h+=`<details id="dd"><summary>Aprovechadas (${D.length})</summary><ul>${D.slice(0,40).map(({x,at})=>`<li><div class="tx"><b>${esc(x.t)}</b><span>${date(at)}</span></div>${x.doneAt?`<button data-re="${esc(x.id)}">Recuperar</button>`:''}</li>`).join('')}</ul></details>`;
    if([...all.values()].some(x=>x.ex))h+=`<p class="hint" style="margin-top:24px">Hay ejemplos en la lista.</p><button id="nx">Quitar ejemplos</button>`}
  $('out').innerHTML=h;open.forEach(i=>$(i)&&($(i).open=true));
  const U=A.filter(x=>x.due&&left(x)<3).length;(U?navigator.setAppBadge?.(U):navigator.clearAppBadge?.())?.catch?.(()=>{});
  if(f&&document.activeElement===document.body)$(f)?.focus({preventScroll:true})}

function done(x){const p={...x},v={...x,log:[...(x.log||[]),Date.now()].slice(-60)};
  if(x.every===7&&x.wd>=0){const t=iso(new Date),b=x.due>t?x.due:t;v.due=nextDays([x.wd],2,noon(b)).find(d=>d>b);v.next=start(v.due)}
  else if(x.every){const d=new Date;d.setHours(0,0,0,0);d.setDate(d.getDate()+x.every);v.next=+d;delete v.due}else v.doneAt=Date.now();
  save(v);toast(x.every?'Hecho. Vuelve el '+date(v.next):'Hecho',()=>save(p))}
function examples(){const n=Date.now(),L={id:uid(),k:'m',name:'veo a Luis',ex:true};save(L);
  [['Devolver el taladro',[L.id],5,'El taladro',0,20],['Tirar el vidrio',['casa'],5,'La bolsa del vidrio',14,3],['Comprar pilas para el mando',['super'],5,'',0,9],['Recoger el paquete',['casa'],10,'El DNI',0,1,2],['Llevar los medicamentos caducados',['farmacia'],5,'Los medicamentos caducados',180,6],['Borrar fotos repetidas del móvil',['sofa','cola'],15,'',30,4],['Limpiar el filtro de la campana',['cocina'],20,'',90,2],['Dar de baja la suscripción que no usas',['orde','sofa'],10,'',0,16]]
  .forEach(([t,m,min,take,every,ago,due])=>{const x={id:uid(),k:'i',t,m,min,take,every,created:n-ago*DAY,ex:true};if(due)x.due=iso(new Date(n+due*DAY));save(x)});
  sel=new Set(['casa','super']);draw()}

document.addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;const d=b.dataset;
  if(d.m){sel.has(d.m)?sel.delete(d.m):sel.add(d.m);$('q').value='';bag.clear();draw()}
  else if(d.r){const r=all.get(d.r),on=b.getAttribute('aria-pressed')==='true';sel=new Set(on?[]:r.m);time=on?0:r.time;$('q').value='';bag.clear();draw()}
  else if(b.id==='save'){$('rs').textContent=$('say').textContent+(time?' con '+dur(time):'');$('rn').value='';$('rd').showModal()}
  else if(d.h){const k='h-'+d.h;write(k,all.has(k)?null:{id:k,k:'h'});ml()}
  else if(d.t){time=+d.t;draw()}
  else if(d.ok)done(all.get(d.ok));
  else if(d.ed)edit(all.get(d.ed));
  else if(d.re){const v={...all.get(d.re)};delete v.doneAt;v.log=v.log.slice(0,-1);save(v)}
  else if(d.f){fsel.has(d.f)?fsel.delete(d.f):fsel.add(d.f);touched.add('m');fm()}
  else if(d.w){pick(d.w)}
  else if(d.s)choose(d.s)
  else if(d.x){const p=all.get(d.x);if(p.k==='m')ruts().filter(r=>r.m.includes(p.id)).forEach(r=>{const m=r.m.filter(i=>i!==p.id);write(r.id,m.length?{...r,m}:null)});write(d.x,null);ml()}
  else if(b.id==='ex')examples();
  else if(b.id==='nx'){const used=items().filter(x=>!x.ex).flatMap(x=>x.m);[...all.values()].filter(x=>x.ex&&!used.includes(x.id)).forEach(x=>write(x.id,null))}
  else if(b.id==='fo'){other=true;fm();$('nm').focus()}
  else if(b.id==='mg'){ml();cstate();$('md').showModal()}
  else if(b.id==='cy')backup();
  else if(b.id==='cn'){copy({later:Date.now()+7*DAY});draw()}
  else if(b.id==='add')edit(null)});
document.addEventListener('change',e=>{const t=e.target.dataset.b;if(t)e.target.checked?bag.add(t):bag.delete(t)});
$('q').oninput=draw;

// Momentos
const base=()=>{const f=document.activeElement?.id;$('mb').innerHTML=BASE.map(([id,name])=>{const n=items().filter(x=>!x.doneAt&&x.m.includes(id)).length,u=uses(id),off=!u&&all.has('h-'+id);return`<li${off?' class="off"':''}><div class="tx"><b>${esc(name)}</b>${u?`<span>${n?n+' pendiente'+(n>1?'s':''):'Está en una rutina'}</span>`:off?'<span>Oculto</span>':''}</div><button id="h-${id}" data-h="${id}" ${u?'disabled':''}>${off?'Mostrar':'Ocultar'}</button></li>`}).join('');if(f?.startsWith('h-'))$(f)?.focus()};
const ml=()=>{base();$('rh').hidden=ruts().length>0;$('rl').innerHTML=ruts().map(r=>`<li><div class="tx"><b>${esc(r.name)}</b><span>${esc(r.m.map(mname).filter(Boolean).join(' + '))}${r.time?' · '+dur(r.time):''}</span></div><button data-x="${esc(r.id)}">Quitar</button></li>`).join('');$('ml').innerHTML=allMoms().slice(BASE.length).map(m=>{const n=items().filter(x=>!x.doneAt&&x.m.includes(m.id)).length;return`<li><div class="tx"><b>${esc(m.name)}</b>${n?`<span>${n} pendiente${n>1?'s':''}: muévelas antes de quitarlo</span>`:''}</div><button data-x="${esc(m.id)}" ${n?'disabled':''}>Quitar</button></li>`}).join('')};
function mom(s){s=s.trim().replace(/^ya que\s+/i,'').replace(/[….]+$/,'');if(!s||dayWord(s))return;s=low(s);const h=allMoms().find(m=>norm(m.name)===norm(s));if(h){if(all.has('h-'+h.id))write('h-'+h.id,null);return h.id}const v={id:uid(),k:'m',name:s};save(v);return v.id}
$('mf').onsubmit=e=>{e.preventDefault();if(dayWord($('mn').value)){$('mn').value='';return toast('Eso es una fecha. Ponla al apuntar la tarea')}mom($('mn').value);$('mn').value='';ml()};
$('mc').onclick=()=>$('md').close();
$('rc').onclick=()=>$('rd').close();
$('rf').onsubmit=e=>{e.preventDefault();const name=$('rn').value.trim();if(!name)return;$('rd').close();save({id:uid(),k:'r',name,m:[...sel],time});toast('Rutina guardada')};

// Copia de seguridad
function copy(v){let c={};try{c=JSON.parse(localStorage.getItem(KEY+'-copia'))||{};if(v)localStorage.setItem(KEY+'-copia',JSON.stringify({...c,...v}))}catch{}return c}
function file(text,type,name){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),6e4)}
function backup(){file(JSON.stringify({app:'yaque',version:1,data:[...all.values()]},null,1),'application/json','ya-que-'+iso(new Date)+'.json');copy({at:Date.now(),later:0});draw();cstate();toast('Copia guardada en tus descargas')}
async function cstate(){const at=copy().at;let p=false;try{p=await navigator.storage.persisted()}catch{}
  $('cs').textContent=(at?'Última copia: '+date(at)+'. ':'Aún no has guardado ninguna copia. ')+(p?'Tu lista está protegida: el navegador no la borrará para liberar espacio.':'El navegador no garantiza conservar tu lista si falta espacio: guarda copias a menudo.')}
$('xp').onclick=backup;

// Calendario: en Android se abre Google Calendar; en el resto, un archivo que abre el calendario del dispositivo.
function toCal(x){const c=calendar(x);if(/Android/.test(navigator.userAgent))open(c.url,'_blank','noopener');else file(c.ics,'text/calendar','ya-que.ics')}
// Una sola pregunta al apuntar: momento, si falta, y calendario, si hay fecha. La tarea ya está guardada.
// Tras tres «Listo» seguidos sin usar el calendario, este deja de preguntarse y queda el aviso breve.
let qid=null;
function offer(v){const soon=v.next>Date.now()?'Saldrá en tu lista el '+date(v.next)+'.':'',cal=!!v.due&&!(copy().no>2);
  if(v.m.length&&!cal)return saidOk(v);
  qid=v.id;$('qi').textContent=`«${v.t}»${v.due?', '+date(noon(v.due)):''}. ${soon}`;$('qm').hidden=v.m.length>0;$('qc').hidden=$('qa').hidden=!cal;
  if(!v.m.length)chips(v,suggest(v.t));$('qd').showModal()}
function saidOk(v){if(v.due)toast(v.next>Date.now()?'Apuntado. Saldrá el '+date(v.next):'Apuntado',()=>{copy({no:0});toCal(v)},'Añadir al calendario');
  else toast(v.m.length?'Apuntado. Saldrá cuando sea el momento':'Apuntado, sin momento')}
const chips=(v,ids)=>{const M=moms(),f=document.activeElement?.id;$('s1').innerHTML=[...ids.map(i=>M.find(m=>m.id===i)).filter(Boolean),...M.filter(m=>!ids.includes(m.id))].map(m=>`<button id="s-${esc(m.id)}" data-s="${esc(m.id)}" aria-pressed="${v.m.includes(m.id)}">${esc(m.name)}</button>`).join('');if(f?.startsWith('s-'))$(f)?.focus()};
function choose(id){const v={...all.get(qid)};v.m=v.m.includes(id)?v.m.filter(i=>i!==id):[...v.m,id];save(v);
  if($('qc').hidden){$('qd').close();saidOk(v)}else chips(v,suggest(v.t))}
$('qa').onclick=()=>{$('qd').close();copy({no:0});toCal(all.get(qid))};
$('qn').onclick=()=>{$('qd').close();const v=all.get(qid);if($('qc').hidden)return saidOk(v);const no=(copy().no||0)+1;copy({no});if(no===3)toast('Ya no te preguntaré por el calendario. Tendrás el botón al abrir cada tarea')};
$('cal').onclick=()=>toCal({id:cur,t:$('t').value.trim()||all.get(cur).t,due:$('du').value,min:+$('mi').value||10,every:+$('ev').value,take:$('tk').value.trim()});
$('im').onclick=()=>$('fi').click();
$('fi').onchange=async()=>{const f=$('fi').files[0];$('fi').value='';if(!f)return;let v=null;try{v=clean(JSON.parse(await f.text()))}catch{}
  $('md').close();if(!v)return toast('Ese archivo no es una copia de Ya que');
  const p=new Map(all);v.forEach(x=>all.set(x.id,x));commit();draw();toast(`Copia abierta: ${v.filter(x=>x.k==='i').length} recados añadidos o actualizados`,()=>{all=p;commit();draw()})};

// Ficha
const HINT=$('th').textContent,NHINT='Una situación tuya que se repita: «veo a mi madre», «paso por el taller». Se quedará como botón.';
// Si alguien escribe «hoy» como situación, pasa a ser la fecha.
function toDate(){const d=dayWord($('nm').value);if(!d)return;$('nm').value='';$('du').value=d;touched.add('du');$('nh').textContent='Eso es una fecha: la he puesto abajo, en «¿Hasta qué día puedes hacerlo?».'}
// Ficha corta: «Otra situación» y los detalles solo se abren si hacen falta.
let other=false;
const det=()=>$('mt').textContent=[dur(+$('mi').value||10),+$('ev').value?$('ev').selectedOptions[0].text.toLowerCase():'',$('tk').value.trim()&&'llevar '+$('tk').value.trim()].filter(Boolean).join(' · ');
$('f').addEventListener('invalid',()=>$('more').open=true,true);
const fm=()=>{const f=document.activeElement?.id;$('fm').innerHTML=moms().map(m=>`<button type="button" id="f-${esc(m.id)}" data-f="${esc(m.id)}" aria-pressed="${fsel.has(m.id)}">${esc(m.name)}</button>`).join('')+'<button type="button" id="fo">+ Otra</button>';
  $('nw').hidden=!other&&!$('nm').value;$('fo').hidden=!$('nw').hidden;if(f?.startsWith('f-'))$(f)?.focus()};
const setEv=v=>{if(![...$('ev').options].some(o=>+o.value===v))$('ev').add(new Option('Cada '+v+' días',v));$('ev').value=v};
// «el lunes»: pregunta qué lunes. wk = días nombrados en la frase.
let wk=null;
function week(){const v=$('du').value;$('cw').hidden=!cur||!v;$('wk').hidden=!wk;if(!wk)return;
  const many=wk.days.length>1,L=nextDays(wk.days,many?4:3),lab=d=>(d===iso(new Date)?'hoy, ':many?DNAME[noon(d).getDay()].slice(0,3)+' ':'')+date(noon(d));
  $('wq').textContent=wk.every?'¿Desde qué '+DNAME[wk.days[0]]+'?':many?'¿Qué día?':'¿Qué '+DNAME[wk.days[0]]+'?';
  const b=(k,t,on)=>`<button type="button" id="w-${k}" data-w="${k}" aria-pressed="${on}">${t}</button>`,other=v&&!L.includes(v);
  $('wr').innerHTML=L.map(d=>b(d,lab(d),d===v)).join('')+b('o',other?'Otra: '+date(noon(v)):'Otra fecha',!!other)+(wk.every?'':b('n','Sin fecha',!v))}
function pick(k){touched.add('du');if(k==='o'){$('du').focus();try{$('du').showPicker()}catch{}return}
  $('du').value=k==='n'?'':k;week();$('w-'+k).focus()}
function days(p){const k=p.days?p.days+'|'+(p.every===7):'';if(k===(wk?.k||''))return;wk=p.days?{k,days:p.days,every:p.every===7}:null;touched.delete('du')}
$('du').addEventListener('input',week);

// Momento propuesto según la tarea, cuando se guarda sin ninguno.
const HINTS=[[/receta|medic|pastilla|jarabe|farmacia/,['farmacia']],[/formulario|imprimir|correo|email|renovar|descargar|inscri|ordenador|web/,['orde','sofa']],[/llam|cita|pregunt|escrib|contest|mensaje|reserv|busc|mirar/,['sofa','cola']],[/cocin|horno|nevera|receta de|descongel/,['cocina']],[/compr|leche|pan |fruta/,['super','casa']],[/recog|devolv|llev|tir|ir a|entreg|correos/,['casa']]];
const suggest=t=>{const n=norm(t)+' ';return[...new Set(HINTS.filter(([r])=>r.test(n)).flatMap(h=>h[1]))].slice(0,3)};

function edit(x){other=false;wk=null;week();cur=x?.id||null;touched=new Set;auto=null;fsel=new Set(x?x.m:sel);
  $('edt').textContent=x?'Editar':'Apuntar algo';$('th').hidden=!!x;$('th').textContent=HINT;$('nh').textContent=NHINT;$('del').hidden=!x;
  $('t').value=x?.t||'';$('nm').value='';$('tk').value=x?.take||'';$('mi').value=x?.min||10;setEv(x?.every||0);$('du').value=x?.due||'';
  $('more').open=!!x&&!!(x.take||x.every||x.min!==10);det();week();fm();$('ed').showModal();$('t').focus()}
$('t').oninput=()=>{const p=parse($('t').value);
  if(cur){if(!$('du').value||wk){days(p);week()}return}
  days(p);
  if(!touched.has('mi'))$('mi').value=p.min||10;if(!touched.has('ev'))setEv(p.every||0);if(!touched.has('du'))$('du').value=p.due||'';if(!touched.has('tk'))$('tk').value=p.take||'';if(p.min||p.every||p.take)$('more').open=true;det();week();
  if(!touched.has('m')&&!touched.has('nm')){const h=p.mom&&(moms().find(m=>norm(m.name)===norm(p.mom))||BASE.slice(1,4).map(([id,name])=>({id,name})).find(m=>norm(p.mom).split(' ').at(-1)===m.id));
    if(p.mom||auto)fsel=new Set(p.mom?(h?[h.id]:[]):sel);auto=p.mom||null;$('nm').value=p.mom&&!h?p.mom:'';fm()}};
$('nm').addEventListener('change',toDate);$('nm').addEventListener('input',()=>$('nh').textContent=NHINT);
for(const i of['mi','ev','du','tk','nm'])$(i).addEventListener('input',()=>{touched.add(i);det()});
$('no').onclick=()=>$('ed').close();
$('del').onclick=()=>{const p=all.get(cur);$('ed').close();if(p){write(p.id,null);toast('Borrado',()=>save(p))}};
$('f').onsubmit=e=>{e.preventDefault();toDate();if(!$('t').value.trim())return;
  const n=mom($('nm').value);if(n){fsel.add(n);$('nm').value=''}
  store()};
function store(){const o=all.get(cur),raw=$('t').value.trim(),t=o?raw:parse(raw,undefined,!$('du').value).t||raw;
  const v={...(o||{id:uid(),k:'i',created:Date.now()}),t,m:[...fsel],min:Math.max(1,Math.round(+$('mi').value)||10),take:$('tk').value.trim(),every:+$('ev').value};
  if($('du').value)v.due=$('du').value;else delete v.due;if(!v.every)delete v.next;delete v.ex;
  // Cada semana con fecha: se repite ese mismo día. Si empieza más tarde, espera hasta entonces.
  if(v.every===7&&v.due){v.wd=noon(v.due).getDay();if(v.due!==o?.due||o?.every!==7){if(left(v)>6)v.next=start(v.due);else delete v.next}}else delete v.wd;
  $('ed').close();save(v);
  if(!o)offer(v)};


// Voz: solo donde el navegador la ofrece.
const SR=window.SpeechRecognition||window.webkitSpeechRecognition;let rec=null;
const micOn=v=>$('mic2').setAttribute('aria-pressed',v);
function dictate(){if(rec)return rec.stop();
  const r=rec=new SR;r.lang='es-ES';r.interimResults=true;
  r.onresult=e=>{if(rec!==r)return;$('t').value=[...e.results].map(x=>x[0].transcript).join(' ').trim();$('t').dispatchEvent(new Event('input'))};
  r.onerror=e=>{if(e.error==='aborted')return;$('th').hidden=false;$('th').textContent=e.error==='not-allowed'?'El navegador no tiene permiso para usar el micrófono.':e.error==='no-speech'?'No se ha oído nada. Prueba otra vez.':'El dictado no funciona ahora mismo. Puedes escribirlo.'};
  r.onend=()=>{if(rec===r){rec=null;micOn(false)}};
  try{r.start();micOn(true)}catch{rec=null;micOn(false)}}
if(SR){$('mic').hidden=$('mic2').hidden=false;$('mic2').onclick=dictate;$('mic').onclick=()=>{edit(null);dictate()}}
$('ed').addEventListener('close',()=>{const r=rec;rec=null;micOn(false);r?.abort()});

// Instalación
let ask=null;
if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)$('inst').hidden=true;
addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;$('ib').hidden=false;$('ih').hidden=true});
$('ib').onclick=()=>{ask?.prompt();ask=null;$('ib').hidden=true;$('ih').hidden=false};
addEventListener('appinstalled',()=>$('inst').hidden=true);

// Arranque; al volver a la app se recalculan fechas y cambios de otra pestaña.
if(load()){ready=true;draw();navigator.storage?.persist?.().catch(()=>{})}
else{$('ttl').textContent='No se ha podido leer tu lista';$('sub').textContent='Permite el almacenamiento de este sitio en el navegador y vuelve a abrirla.'}
addEventListener('storage',e=>{if(e.key===KEY&&load())draw()});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&ready)draw()});

// Versión nueva: se aplica al momento si no estás a medias de nada; si no, al salir de la app.
const SW=navigator.serviceWorker;
if(SW){let had=!!SW.controller,pending=false;
  const busy=()=>!!document.querySelector('dialog[open]')||(!document.hidden&&(sel.size>0||time>0||!$('toast').hidden));
  const apply=()=>{if(pending&&!busy()){pending=false;location.reload()}};
  SW.addEventListener('controllerchange',()=>{if(had){pending=true;apply()}had=true});
  SW.register('sw.js',{updateViaCache:'none'}).then(r=>document.addEventListener('visibilitychange',()=>{if(document.hidden)apply();else r.update().catch(()=>{})})).catch(()=>{})}
}
