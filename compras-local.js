/* ════════════════════════════════════════════════════════════════════════
   ARAMO · Compras hechas DENTRO del local (window.AramoCompras)            28 dic 2026, punto 105 del dueño

   «Faltan poder meter las compras que se hacen dentro del local, pon una tarjeta en la pantalla principal arriba de Control y que
   se conecte todo bien revisado a Control con un departamento que se llame Inversiones.»

   Aquí viven los DATOS (sin pantalla): se anotan en el Inicio (calma-compras.js) o en el Control (control-inversiones.js) y son la
   misma lista en todos los aparatos de la tienda. La caja del POS baja lo que se pagó con ella.
   v165: sirve para las DOS tiendas y cada una ve SOLO lo suyo (cada compra lleva su `tienda`; lo anotado antes es de Los Ángeles).
   De la nube se baja únicamente la tienda en que se está trabajando. El Control sigue siendo solo de Los Ángeles (AGENTS.md, regla 1)
   y las suma UNA vez como entregas (data.entregas). Nunca entran al Cierre de compras de «Ambos».

   En la nube viajan por la tabla que ya existe, aramo_cierres_compras, en filas propias que nadie más lee:
     id 'inv-<id>'      fecha 2001-01-01   datos = la compra
     id 'invfoto-<id>'  fecha 2000-01-01   datos = {foto: 'data:image/jpeg…'}  (aparte, para bajarla solo cuando se va a ver)
   Las fotos nuevas (varias por factura) van con AramoFotos y aquí solo quedan sus ids en `fotos`; 'invfoto-…' es de lo anotado antes.
   La fecha de verdad va en datos.f. La fecha vieja de la fila es a propósito: los Cierres de compras se buscan por fecha reciente, así
   que ni Inventario ni un aparato con la versión anterior confunden una compra del local con un cierre.
   Borrar no quita la fila (la llave pública no puede): queda con borrada:true. Si dos aparatos corrigen lo mismo, vale lo último (mod).
   Sin internet queda en el aparato y sube sola al volver.
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.AramoCompras)return;
const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
const TABLA=SUPA_URL+'/rest/v1/aramo_cierres_compras',LLAVE='aramo_compras_local';
const TIENDAS=['moravia','angeles'];
const DIA_FILA='2001-01-01',DIA_FOTO='2000-01-01',ATRAS=70,CADA=20000;
const PAGAN=['caja','bolsa','jefes','roger','joseph','credito','sinpe'];   // 'sinpe' (1 ene 2027): no baja la caja; el Control decide quién la puso
const dos=n=>String(n).padStart(2,'0');
const isoDe=t=>{const d=new Date(t);return d.getFullYear()+'-'+dos(d.getMonth()+1)+'-'+dos(d.getDate());};
const hoy=()=>isoDe(Date.now());
const mas=(f,n)=>{const d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return isoDe(d);};
const ent=n=>Math.round(Number(n)||0);
const ms=t=>Date.parse(t||'')||0;

/* ---------- de qué tienda ---------- */
const tiendaDe=x=>x&&x.tienda==='moravia'?'moravia':'angeles';   // lo anotado en la v164 es todo de Los Ángeles
// Dónde se está trabajando: 'moravia', 'angeles' o 'todas' («Ambos»). En el POS manda la tienda del POS; el Control es solo de
// Los Ángeles; un aparato sin tienda cuenta como Moravia. Con 'todas' no se muestra ninguna compra y hay que escoger al anotar.
function tiendaActual(){
  try{
    const p=window.POSWEB&&window.POSWEB.tienda&&window.POSWEB.tienda();if(p)return p==='angeles'?'angeles':'moravia';
    if(/control\.html/.test(location.pathname))return'angeles';
    const v=String(sessionStorage.getItem('aramo_local_sesion')||localStorage.getItem('aramo_local')||'').replace(/"/g,'');
    const inicio=document.getElementById('puerta');   // fuera del Inicio, Inventario en «Ambos» también cuenta
    if(v==='todas'||(inicio&&!inicio.classList.contains('open')&&document.body.dataset.orderScope==='both'))return'todas';
    return v==='angeles'?'angeles':'moravia';
  }catch(e){return'moravia';}
}

/* ---------- lo de este aparato ---------- */
// {filas:{id:compra}, marca:'…'} · en cada compra, lo que empieza con _ no viaja: _p falta subirla · _fp falta subir su foto
let memo=null,memoTx;
function leer(){
  let tx=null;try{tx=localStorage.getItem(LLAVE);}catch(e){}
  if(memo&&tx===memoTx)return memo;
  let o=null;try{o=JSON.parse(tx||'null');}catch(e){}
  memo=o&&o.filas&&typeof o.filas==='object'?o:{filas:{}};memoTx=tx;return memo;
}
function escribir(o){
  const lim=mas(hoy(),-ATRAS-5);
  Object.keys(o.filas).forEach(id=>{const x=o.filas[id];if(!x||(!x._p&&!x._fp&&String(x.f)<lim))delete o.filas[id];});
  try{const tx=JSON.stringify(o);localStorage.setItem(LLAVE,tx);memo=o;memoTx=tx;return localStorage.getItem(LLAVE)===tx;}catch(e){memo=null;return false;}
}
const avisar=()=>{try{window.dispatchEvent(new Event('aramo-compras'));}catch(e){}};
const vale=(x,marca)=>!!(x&&x.id&&/^\d{4}-\d{2}-\d{2}$/.test(x.f||'')&&(!marca||ms(x.at)>marca));   // lo de antes de un reinicio general ya no cuenta
// Los meses viejos que se piden para verlos («Ver más viejas»): solo en memoria, el aparato guarda nada más 75 días
const archivo={};
const fila=id=>leer().filas[id]||archivo[id]||null;
// `tienda` es opcional en todo: si falta, la del aparato
function todas(tienda){const o=leer(),m=ms(o.marca),t=tienda||tiendaActual();return Object.values({...archivo,...o.filas}).filter(x=>vale(x,m)&&tiendaDe(x)===t);}
const lista=tienda=>todas(tienda).filter(x=>!x.borrada).sort((a,b)=>b.f.localeCompare(a.f)||ms(b.at)-ms(a.at));
const de=(f,tienda)=>lista(tienda).filter(x=>x.f===f);
const total=(f,tienda)=>de(f,tienda).reduce((t,x)=>t+ent(x.total),0);
const una=id=>{const x=fila(id);return x&&!x.borrada?x:null;};
const pendientes=tienda=>Object.values(leer().filas).filter(x=>x&&(x._p||x._fp)&&(!tienda||tiendaDe(x)===tienda)).length;
// las que de verdad se quedaron esperando internet (mientras se están mandando no se dice nada)
let sinRed=false;const enEspera=tienda=>sinRed||navigator.onLine===false?pendientes(tienda):0;
const red=mal=>{if(sinRed!==mal){sinRed=mal;avisar();}};

const sinGuion=x=>{const y={};Object.keys(x).forEach(k=>{if(k[0]!=='_')y[k]=x[k];});return y;};
const sigue=antes=>{const a=Date.now(),b=ms(antes);return new Date(a>b?a:b+1).toISOString();};
const nuevoId=()=>'l'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);

// Guarda (o corrige) una compra. foto: sin poner = queda como estaba · Blob = la nueva · null = quitarla.
// Devuelve la compra guardada, o null si el aparato no la pudo guardar (o no se sabe de qué tienda es).
async function guardar(d,foto){
  const id=d.id||nuevoId();let hayFoto=null;
  if(foto){hayFoto=await Fotos.poner(id,foto).then(()=>true,()=>false);}
  const o=leer(),v=fila(id),ahora=new Date().toISOString();
  const tienda=v?tiendaDe(v):TIENDAS.includes(d.tienda)?d.tienda:tiendaActual();   // una compra nunca cambia de tienda
  if(!TIENDAS.includes(tienda))return null;
  const x={...(v||{}),...sinGuion(d),id,tienda,at:(v&&v.at)||d.at||ahora,mod:sigue((v&&v.mod)||d.mod),_p:1};
  delete x.borrada;
  x.total=ent(x.total);x.items=Array.isArray(x.items)?x.items:[];
  if(x.fotos!==undefined)x.fotos=Array.isArray(x.fotos)?x.fotos.filter(Boolean):[];
  if(hayFoto){x.foto=true;x.fotoMod=x.mod;x._fp=1;}
  else if(foto===null){x.foto=false;x.fotoMod=x.mod;delete x._fp;Fotos.quitar(id);}
  o.filas[id]=x;
  if(!escribir(o))return null;
  if(archivo[id])archivo[id]=sinGuion(x);
  avisar();subir();
  return{...x,fotoFallo:hayFoto===false};
}
function borrar(id){
  const o=leer(),v=fila(id);if(!v)return false;
  o.filas[id]={...v,borrada:true,mod:sigue(v.mod),_p:1};delete o.filas[id]._fp;
  if(!escribir(o))return false;
  if(archivo[id])archivo[id]=sinGuion(o.filas[id]);
  avisar();subir();return true;
}
// La vuelve a poner después de borrarla («Deshacer»)
const devolver=x=>guardar(sinGuion(x));

/* ---------- la caja del POS: lo que se sacó del cajón para comprar en ese turno, en esa tienda ---------- */
// desde/hasta como los guarda el POS: 'AAAA-MM-DD HH:MM:SS', hora del aparato (hasta vacío = turno abierto).
// Una compra anotada hoy pero de otro día no salió de este turno: esa la resta el Control en su día.
function deCaja(desde,hasta,tienda){
  const t=s=>s?new Date(String(s).replace(' ','T')).getTime():NaN,a=t(desde),b=hasta?t(hasta):Infinity;
  if(!(a>0))return 0;
  return lista(tienda).filter(x=>x.pago==='caja'&&isoDe(x.at)===x.f&&ms(x.at)>=a&&ms(x.at)<=b).reduce((s,x)=>s+ent(x.total),0);
}

/* ---------- las fotos: en este aparato y, aparte, en la nube ---------- */
const Fotos=(()=>{
  let p=null;
  const abrir=()=>p||(p=new Promise((ok,no)=>{const r=indexedDB.open('aramo_compras_fotos',1);r.onupgradeneeded=()=>r.result.createObjectStore('fotos');r.onsuccess=()=>ok(r.result);r.onerror=()=>{p=null;no(r.error);};}));
  const tx=(modo,fn)=>abrir().then(db=>new Promise((ok,no)=>{const t=db.transaction('fotos',modo),q=fn(t.objectStore('fotos'));t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error);}));
  return{poner:(id,b)=>tx('readwrite',s=>s.put(b,id)),leer:id=>tx('readonly',s=>s.get(id)).catch(()=>null),quitar:id=>tx('readwrite',s=>s.delete(id)).catch(()=>{})};
})();
// la foto de una factura: 1100 px en JPG, unos 120 KB en vez de 4 MB (se lee bien y no gasta datos)
function achicar(archivo,lado){
  return new Promise((ok,no)=>{
    const u=URL.createObjectURL(archivo),im=new Image();
    im.onload=()=>{const k=Math.min(1,(lado||1100)/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
      c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
      c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
      c.toBlob(b=>b?ok(b):no(new Error('sin foto')),'image/jpeg',.62);};
    im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('No se pudo leer la foto'));};
    im.src=u;
  });
}
const aTexto=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(b);});
const aBlob=t=>fetch(t).then(r=>r.blob());
// La foto de una compra (Blob): la de este aparato o la de la nube. null si no se pudo traer.
async function foto(id){
  const x=leer().filas[id],propia=await Fotos.leer(id);
  if(propia&&(!x||!x.fotoMod||x._fp||x._fm===x.fotoMod))return propia;
  try{
    const r=await pedir('?select=datos&id=eq.invfoto-'+encodeURIComponent(id),{});if(!r.ok)return propia||null;
    const f=(await r.json())[0],t=f&&f.datos&&f.datos.foto;if(!t)return propia||null;
    const b=await aBlob(t);await Fotos.poner(id,b).catch(()=>{});
    const o=leer();if(o.filas[id]){o.filas[id]._fm=o.filas[id].fotoMod;escribir(o);}
    return b;
  }catch(e){return propia||null;}
}

/* ---------- la nube ---------- */
const pedir=(q,op)=>fetch(TABLA+q,{cache:'no-store',...op,headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'Content-Type':'application/json',...(op.headers||{})}});
const poner=filas=>pedir('?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(filas)});
let trayendo=null,ultimo=0,bien=false;
function traer(ya){
  if(trayendo)return trayendo;
  if(!ya&&Date.now()-ultimo<CADA)return Promise.resolve(false);
  ultimo=Date.now();trayendo=_traer().finally(()=>{trayendo=null;});return trayendo;
}
async function _traer(){
  let cambio=false;
  const t=tiendaActual(),aqui=TIENDAS.includes(t)?t:'';
  // Solo se baja la tienda en que se está. Lo que falta subir de la otra (anotado en «Ambos» o antes de cambiar) se mira por su id.
  const suyas=Object.values(leer().filas).filter(x=>x&&x._p&&tiendaDe(x)!==aqui).map(x=>encodeURIComponent('inv-'+x.id)).slice(0,40),Q=[];
  if(aqui)Q.push('?select=id,datos&id=like.inv-*&datos->>tienda=eq.'+aqui+'&datos->>f=gte.'+mas(hoy(),-ATRAS)+'&order=updated_at.desc&limit=600');
  if(suyas.length)Q.push('?select=id,datos&id=in.('+suyas.join(',')+')');
  try{
    let filas=[];
    for(const q of Q){const r=await pedir(q,{});if(!r.ok){red(true);return false;}const L=await r.json();if(Array.isArray(L))filas=filas.concat(L);}
    if(Q.length){bien=true;red(false);}
    const o=leer();
    filas.forEach(f=>{
      const d=f&&f.datos;if(!d||!d.id)return;
      const v=o.filas[d.id];if(!v&&tiendaDe(d)!==aqui)return;
      if(v&&String(v.mod||'')>=String(d.mod||''))return;
      o.filas[d.id]={...sinGuion(d),...(v&&v._fm?{_fm:v._fm}:{})};cambio=true;
    });
    if(cambio)escribir(o);
  }catch(e){red(true);return false;}
  try{   // el reinicio general (Reiniciar todo): lo de antes ya no cuenta
    const r=await fetch(SUPA_URL+'/rest/v1/aramo_reinicio?select=at&id=eq.general',{cache:'no-store',headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY}});
    if(r.ok){const m=((await r.json())[0]||{}).at||'',o=leer();if(m&&m!==o.marca){o.marca=m;escribir(o);cambio=true;}}
  }catch(e){}
  if(cambio)avisar();
  if(pendientes())await subirYa();
  return cambio;
}
/* ---------- los meses más viejos, de a uno (para no bajar todo de una) ---------- */
async function traerMes(tienda,mes){
  if(!TIENDAS.includes(tienda))return false;
  try{
    const r=await pedir('?select=id,datos&id=like.inv-*&datos->>tienda=eq.'+tienda+'&datos->>f=gte.'+mes+'-01&datos->>f=lte.'+mes+'-31&order=updated_at.desc&limit=1000',{});
    if(!r.ok)return false;
    (await r.json()).forEach(f=>{const d=f&&f.datos;if(!d||!d.id||tiendaDe(d)!==tienda)return;const v=archivo[d.id];if(!v||String(v.mod||'')<String(d.mod||''))archivo[d.id]=sinGuion(d);});
    return true;
  }catch(e){return false;}
}
// la fecha de la compra más vieja que hay en la nube: '' = no hay ninguna · null = no se pudo saber
async function masVieja(tienda){
  if(!TIENDAS.includes(tienda))return'';
  try{
    const r=await pedir('?select=f:datos->>f&id=like.inv-*&datos->>tienda=eq.'+tienda+'&order=datos->>f.asc&limit=1',{});
    if(!r.ok)return null;
    const L=await r.json();return String(L&&L[0]&&L[0].f||'');
  }catch(e){return null;}
}

let subiendo=null,otra=false;
// Antes de subir se mira lo que hay: si otro aparato ya la corrigió después, vale esa y la de aquí no la pisa
function subir(){if(subiendo){otra=true;return subiendo;}subiendo=(trayendo||traer(true)).then(()=>subirYa()).catch(()=>{red(true);}).finally(()=>{subiendo=null;if(otra){otra=false;subir();}});return subiendo;}
let _sube=null;
function subirYa(){return _sube||(_sube=_subir().finally(()=>{_sube=null;}));}
async function _subir(){
  if(!bien)return;   // sin haber podido mirar la nube no se sube nada: al volver el internet se mira y se sube
  const L=Object.values(leer().filas).filter(x=>x&&x._p).slice(0,20);
  if(L.length){
    const r=await poner(L.map(x=>({id:'inv-'+x.id,fecha:DIA_FILA,firma:String(x.recibio||'').slice(0,60)||null,total:x.borrada?0:ent(x.total),datos:sinGuion(x),updated_at:new Date().toISOString()})));
    if(!r.ok){red(true);return;}
    const o=leer();L.forEach(x=>{const y=o.filas[x.id];if(y&&y.mod===x.mod)delete y._p;});if(!escribir(o))return;avisar();
  }
  for(const x of Object.values(leer().filas).filter(x=>x&&x._fp&&!x._p&&!x.borrada).slice(0,5)){
    const b=await Fotos.leer(x.id);
    if(b){const r=await poner([{id:'invfoto-'+x.id,fecha:DIA_FOTO,firma:null,total:0,datos:{foto:await aTexto(b)},updated_at:new Date().toISOString()}]);if(!r.ok){red(true);return;}}
    const o=leer(),y=o.filas[x.id];if(y&&y.fotoMod===x.fotoMod){delete y._fp;y._fm=y.fotoMod;if(!escribir(o))return;avisar();}
  }
  if(Object.values(leer().filas).some(x=>x&&x._p))return _subir();
}

/* ---------- al día solo ---------- */
const ver=ya=>{if(document.hidden||(!TIENDAS.includes(tiendaActual())&&!pendientes()))return;traer(ya);};
window.addEventListener('online',()=>ver(true));
window.addEventListener('focus',()=>ver());
document.addEventListener('visibilitychange',()=>ver());
window.addEventListener('storage',e=>{if(e.key===LLAVE)avisar();});
setInterval(()=>ver(),60000);
setTimeout(()=>ver(true),1200);

window.AramoCompras={PAGAN,TIENDAS,tiendaActual,tiendaDe,hoy,lista,todas,de,total,una,guardar,borrar,devolver,deCaja,foto,achicar,traer,traerMes,masVieja,subir,pendientes,enEspera};
})();
