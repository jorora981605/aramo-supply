/* ════════════════════════════════════════════════════════════════════════
   ARAMO · Fotos de mercadería para que los dueños decidan qué pedir (window.AramoMercaderia)      v165, 30 dic 2026

   Un empleado fotografía lo que hay (o lo que falta) en SU tienda y los dueños lo revisan en «Fotos para revisar».
   Aquí viven los DATOS (sin pantalla: calma-mercaderia.js). Esto NO toca el pedido, las existencias ni el Cierre de compras:
   al pedido normal solo se agrega desde la pantalla, cuando una persona confirma.

   En la nube viajan por la tabla que ya existe, aramo_cierres_compras, en filas propias que nadie más lee:
     id 'mer-<id>'   fecha 2001-01-01 (vieja a propósito: los cierres se buscan por fecha reciente y nunca la ven)
     datos = {id, tienda, por, at, nota, fotos:[ids de AramoFotos], estado:'por-revisar'|'revisada'|'en-pedido',
              revisoPor, revisoAt, decisiones:[{prov,pid,t,q,u,por,at}], respuesta, mod, borrada}
   Las fotos las guarda y sube AramoFotos (aramo-fotos.js). Nada se borra ni se archiva solo.
   Si dos aparatos corrigen lo mismo, vale lo último (mod), pero lo que cada uno agregó al pedido no se pierde (se juntan).
   Sin internet queda en el aparato y sube sola al volver.

   lista(tienda?) · una(id) · porRevisar(tienda?) → número · crear({tienda,por,nota,fotos}) → envío|null
   revisar(ids, {estado, por, respuesta, decisiones}) → boolean · traer(ya) · subir() · pendientes() · sinRed()
   Evento de window: 'aramo-mercaderia'.
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.AramoMercaderia)return;
const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
const TABLA=SUPA_URL+'/rest/v1/aramo_cierres_compras',LLAVE='aramo_mercaderia',DIA_FILA='2001-01-01',CADA=15000,EN_APARATO=600;
const TIENDAS=['moravia','angeles'];
const ms=t=>Date.parse(t||'')||0;

/* ---------- lo de este aparato ---------- */
// {filas:{id:envío}, marca:'…'} · lo que empieza con _ no viaja: _p falta subirlo · _mio se mandó desde este aparato
let memo=null,memoTx;
function leer(){
  let tx=null;try{tx=localStorage.getItem(LLAVE);}catch(e){}
  if(memo&&tx===memoTx)return memo;
  let o=null;try{o=JSON.parse(tx||'null');}catch(e){}
  memo=o&&o.filas&&typeof o.filas==='object'?o:{filas:{}};memoTx=tx;return memo;
}
function escribir(o){
  // para que no se llene el teléfono se sueltan de AQUÍ las revisadas más viejas; en la nube quedan todas
  const sobran=Object.keys(o.filas).length-EN_APARATO;
  if(sobran>0)Object.values(o.filas).filter(x=>x&&!x._p&&x.estado!=='por-revisar').sort((a,b)=>ms(a.at)-ms(b.at)).slice(0,sobran).forEach(x=>delete o.filas[x.id]);
  try{const tx=JSON.stringify(o);localStorage.setItem(LLAVE,tx);memo=o;memoTx=tx;return localStorage.getItem(LLAVE)===tx;}catch(e){memo=null;return false;}
}
const avisar=()=>{try{window.dispatchEvent(new Event('aramo-mercaderia'));}catch(e){}};
const vale=(x,marca)=>!!(x&&x.id&&!x.borrada&&TIENDAS.includes(x.tienda)&&(!marca||ms(x.at)>marca));   // lo de antes de un reinicio general ya no cuenta
function lista(tienda){
  const o=leer(),m=ms(o.marca);
  return Object.values(o.filas).filter(x=>vale(x,m)&&(!tienda||x.tienda===tienda)).sort((a,b)=>ms(b.at)-ms(a.at));
}
const una=id=>{const x=leer().filas[id];return x&&!x.borrada?x:null;};
const porRevisar=tienda=>lista(tienda).filter(x=>x.estado==='por-revisar').length;
const pendientes=()=>Object.values(leer().filas).filter(x=>x&&x._p).length;

let malRed=false;
const red=mal=>{if(malRed!==mal){malRed=mal;avisar();}};
const sinRed=()=>navigator.onLine===false||malRed;

const sinGuion=x=>{const y={};Object.keys(x).forEach(k=>{if(k[0]!=='_')y[k]=x[k];});return y;};
const sigue=antes=>{const a=Date.now(),b=ms(antes);return new Date(a>b?a:b+1).toISOString();};
const nuevoId=()=>'m'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
// lo agregado al pedido desde dos aparatos se junta: ninguna decisión pisa a otra
function unir(a,b){
  const v={};[...(a||[]),...(b||[])].forEach(d=>{if(d)v[[d.at,d.prov,d.pid,d.por].join('|')]=d;});
  return Object.values(v).sort((x,y)=>String(x.at).localeCompare(String(y.at)));
}

function crear(d){
  if(!TIENDAS.includes(d.tienda)||!(d.fotos||[]).length)return null;
  const o=leer(),id=nuevoId(),ahora=new Date().toISOString();
  const x={id,tienda:d.tienda,por:String(d.por||'').slice(0,40),at:ahora,nota:String(d.nota||'').slice(0,400),fotos:d.fotos.slice(),
    estado:'por-revisar',revisoPor:'',revisoAt:'',decisiones:[],respuesta:'',mod:ahora,_p:1,_mio:1};
  o.filas[id]=x;
  if(!escribir(o))return null;
  avisar();subir();return x;
}
// Una o varias a la vez. estado 'en-pedido' no retrocede: si ya sirvió para un pedido, eso queda.
function revisar(ids,c){
  const o=leer(),ahora=new Date().toISOString();let hay=false;
  (ids||[]).forEach(id=>{
    const v=o.filas[id];if(!v||v.borrada)return;
    const x={...v,decisiones:unir(v.decisiones,c.decisiones),mod:sigue(v.mod),_p:1};
    if(c.estado==='por-revisar'&&!x.decisiones.length){x.estado='por-revisar';x.revisoPor='';x.revisoAt='';}
    else{
      x.estado=x.decisiones.length?'en-pedido':(c.estado||v.estado);
      x.revisoPor=c.por!=null?String(c.por):v.revisoPor;x.revisoAt=ahora;
    }
    if(c.respuesta!=null)x.respuesta=String(c.respuesta).slice(0,400);
    o.filas[id]=x;hay=true;
  });
  if(!hay||!escribir(o))return false;
  avisar();subir();return true;
}

/* ---------- la nube ---------- */
const pedir=(q,op)=>fetch(TABLA+q,{cache:'no-store',...op,headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'Content-Type':'application/json',...((op&&op.headers)||{})}});
let trayendo=null,ultimo=0,bien=false;
function traer(ya){
  if(trayendo)return trayendo;
  if(!ya&&Date.now()-ultimo<CADA)return Promise.resolve(false);
  ultimo=Date.now();trayendo=_traer().finally(()=>{trayendo=null;});return trayendo;
}
async function _traer(){
  let cambio=false;
  try{
    const r=await pedir('?select=id,datos&id=like.mer-*&order=updated_at.desc&limit=500');
    if(!r.ok){red(true);return false;}
    const filas=await r.json(),o=leer();bien=true;red(false);
    (Array.isArray(filas)?filas:[]).forEach(f=>{
      const d=f&&f.datos;if(!d||!d.id||!TIENDAS.includes(d.tienda))return;
      const v=o.filas[d.id];
      if(!v){o.filas[d.id]=sinGuion(d);cambio=true;return;}
      const nueva=String(d.mod||'')>String(v.mod||''),x=nueva?{...sinGuion(d),...(v._mio?{_mio:1}:{})}:{...v},dec=unir(v.decisiones,d.decisiones);
      // a la versión que ganó le falta algo que agregó el otro aparato: se junta y se vuelve a subir
      if(dec.length>(x.decisiones||[]).length){x.decisiones=dec;x.estado='en-pedido';x.mod=sigue(nueva?d.mod:v.mod);x._p=1;}
      else if(!nueva)return;
      o.filas[d.id]=x;cambio=true;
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
let subiendo=null,otra=false;
// Antes de subir se mira lo que hay, para juntar lo que otro aparato haya hecho
function subir(){if(subiendo){otra=true;return subiendo;}subiendo=(trayendo||traer(true)).then(()=>subirYa()).catch(()=>{red(true);}).finally(()=>{subiendo=null;if(otra){otra=false;subir();}});return subiendo;}
let _sube=null;
function subirYa(){return _sube||(_sube=_subir().finally(()=>{_sube=null;}));}
async function _subir(){
  if(!bien)return;   // sin haber podido mirar la nube no se sube nada: al volver el internet se mira y se sube
  const L=Object.values(leer().filas).filter(x=>x&&x._p).slice(0,20);if(!L.length)return;
  const r=await pedir('?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},
    body:JSON.stringify(L.map(x=>({id:'mer-'+x.id,fecha:DIA_FILA,firma:String(x.por||'').slice(0,60)||null,total:0,datos:sinGuion(x),updated_at:new Date().toISOString()})))});
  if(!r.ok){red(true);return;}
  red(false);
  const o=leer();L.forEach(x=>{const y=o.filas[x.id];if(y&&y.mod===x.mod)delete y._p;});if(!escribir(o))return;avisar();
  if(Object.values(leer().filas).some(x=>x&&x._p))return _subir();
}

/* ---------- al día solo ---------- */
// Se pregunta seguido solo con Inventario a la vista (o una hoja de fotos abierta); lo que falta subir sube desde cualquier pantalla.
const aLaVista=()=>{const b=document.body;return!!b&&(!!document.querySelector('.mch-hoja')||(!b.classList.contains('pu-lock')&&!document.documentElement.classList.contains('solo-ped')&&!!document.querySelector('#view-proveedores.active,#view-pedido.active')));};
const ver=ya=>{if(document.hidden||(!pendientes()&&!aLaVista()))return;if(pendientes())subir();else traer(ya);};
window.addEventListener('online',()=>ver(true));
window.addEventListener('focus',()=>ver());
document.addEventListener('visibilitychange',()=>ver());
window.addEventListener('storage',e=>{if(e.key===LLAVE)avisar();});
setInterval(()=>ver(),20000);
setTimeout(()=>ver(true),1500);

window.AramoMercaderia={lista,una,porRevisar,crear,revisar,traer,subir,pendientes,sinRed};
})();
