/* ════════════════════════════════════════════════════════════════════════
   ARAMO «como un carro nuevo» (orden del dueño, 28 dic 2026)

   «Quiero que reinicies y borres todo tipo de pedidos, todo tipo de información guardada… como si fuese nueva, a excepción
   de los usuarios para ingresar sesión… tampoco elimines los productos pero sí los precios, y por default la unidad de medida…
   tampoco quites los proveedores de sus respectivos productos.»

   El dueño pega UN archivo en la nube (8-DEJAR-ARAMO-COMO-NUEVO.sql): guarda una copia, limpia la nube y pone la fila
   'como-nueva' en la tabla aramo_reinicio (columna `at`). Aquí solo se LEE. Es lo PRIMERO que carga cada página. Si `at` es más
   nuevo que la marca de este aparato (aramo_como_nueva):
     1) se guarda una copia de todo lo de ARAMO que hay en el aparato (IndexedDB `aramo-respaldo`, con las fotos);
     2) la página se recarga, y ANTES de que arranque la app se borra todo lo de ARAMO menos lo de SE_QUEDA;
     3) queda la marca: con la misma no se repite.
   Se borra por descarte (todo lo de ARAMO menos una lista corta) para que lo que se invente mañana también quede limpio.
   Lo de OTRAS apps que viven en la misma dirección no se toca nunca: solo se borran las claves que reconoce esDeAramo().
   La base de la caja del POS no se borra aquí (ahí viven los cajeros y los productos): la deja como nueva pos-web.js (dejarComoNueva).
   Sin internet, sin la tabla o sin la fila no pasa nada. Distinto de aramo-reinicio.js (fila 'general'), que solo borra movimientos.
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.AramoNuevo)return;
const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
const MARCA='aramo_como_nueva',PEND='aramo_como_nueva_pend',INTENTOS='aramo_como_nueva_intentos',ESPERA_MS=4000,CADA_MS=3*60000;

// Lo que NO se borra: quién puede entrar y con qué contraseña, el permiso de este aparato y sus conexiones, y las copias guardadas.
const SE_QUEDA=[
  /^aramo-nube-auth/,/^aramo-pos-auth/,/^sb-/,                                              // la cuenta con que está conectado
  /^aramo_(personas|nube_personas|personas_subidas|claves_entrada|perfiles|entrada_intentos)$/,       // «¿Quién entra?» y las contraseñas
  /^aramo_(aparato|aparatos_listo|entra_con_clave|es_personal)$/,/^aramo_llave_ok_/,         // el permiso de este aparato
  /^aramo_avisos_(tienda|preguntas|ios_visto)$/,                                             // los avisos con la app cerrada
  /^pos_clave_/,/^pos_disp(_nombre)?$/,/^pos_dueno_/,                                        // la llave de la caja y cuál aparato la tiene
  /^aramo_local$/,/^aramo_bascula/,/^aramo_calma$/,/^aramo_letras$/,/^aramo_anon_id$/,       // la tienda del aparato, su báscula, el diseño
  /^aramo_como_nueva/,/^aramo_reinicio_visto_/,/^aramo_respaldo_reinicio_/,/^aramo_control_antes_del_reinicio_/];
const POS_BORRA=/^pos_(cat_pub_|precios_diag_|sinpe_ultimo|sinpe_firma_|notas_precio_)/;
const FERIA=/^cn_(cambio|cesta|consent|cot_vistas|factura|info_open|mis|nota|origen|origen_visto|pago|perfil|personas|premio|raspadas|reav_vistos|reclamos|ref_code|ref_from|retiro|sust|theme)$/;
const esDeAramo=k=>/^aramo/.test(k)||POS_BORRA.test(k)||FERIA.test(k);
const seBorra=k=>esDeAramo(k)&&!SE_QUEDA.some(r=>r.test(k));
const FOTOS=['aramo_control_fotos_angeles','aramo_control_fotos_moravia','aramo_cierre_facturas','aramo_compras_fotos','aramo_fotos'];   // fotos de gastos y de facturas de compra

const _set=Storage.prototype.setItem;
const get=k=>{try{return localStorage.getItem(k);}catch(e){return null;}};
const set=(k,v)=>{try{_set.call(localStorage,k,v);return localStorage.getItem(k)===v;}catch(e){return false;}};
const del=k=>{try{localStorage.removeItem(k);}catch(e){}};
const claves=()=>{try{return Object.keys(localStorage).filter(seBorra);}catch(e){return [];}};
const ms=t=>Date.parse(String(t||'').replace(/^"|"$/g,''))||0;
const falta=at=>ms(at)>ms(get(MARCA));
// En una vista de adentro (iframe) decide la página principal
let enMarco=false;try{enMarco=window.top!==window;}catch(e){enMarco=true;}

// La app de esta página ya no puede volver a escribir desde su memoria lo que se va a borrar
let bloqueado=false;
function bloquear(){
  if(bloqueado)return;bloqueado=true;
  Storage.prototype.setItem=function(k,v){if(this===window.localStorage&&seBorra(String(k)))return;return _set.call(this,k,v);};
}
function recargar(){try{location.reload();}catch(e){}}

// ── 2) Borrar: corre al volver a cargar, antes que la app ──
function borrar(at){
  const socios={};   // la clave con que entran los socios al Control es de entrar: se queda
  claves().forEach(k=>{
    if(/^aramo_control_v3_[a-z]+$/.test(k))try{const c=JSON.parse(get(k)).settings.claveSocios;if(c)socios[k]=c;}catch(e){}
    del(k);
  });
  Object.keys(socios).forEach(k=>set(k,JSON.stringify({settings:{claveSocios:socios[k]}})));
  try{sessionStorage.removeItem('aramo_cx');}catch(e){}
  ponerMarca(at);
}
function ponerMarca(at){
  set(MARCA,at);del(PEND);del(INTENTOS);
  // el reinicio de solo movimientos (fila 'general') va incluido en este: no se repite
  ['inventario','mostrador','feria','control_angeles','pos_moravia','pos_angeles'].forEach(a=>{const k='aramo_reinicio_visto_'+a;if(ms(at)>ms(get(k)))set(k,at);});
}
if(!enMarco){const p=get(PEND);if(p){if(ms(p)>0)borrar(p);else del(PEND);}}

// ── Lo que se escribe a la nube espera a saber si hay que limpiar: un aparato con datos viejos no los vuelve a subir ──
let estado=enMarco?'libre':'espera',soltar,decidido;const esperar=()=>{decidido=new Promise(r=>{soltar=r;});};esperar();
const pedir=window.fetch?window.fetch.bind(window):null;
if(pedir&&!enMarco){
  window.fetch=function(entrada,op){
    try{
      if(estado!=='libre'){
        const m=String((op&&op.method)||(entrada&&entrada.method)||'GET').toUpperCase(),u=typeof entrada==='string'?entrada:String((entrada&&entrada.url)||entrada||'');
        if(m!=='GET'&&m!=='HEAD'&&m!=='OPTIONS'&&u.indexOf(SUPA_URL)===0)return decidido.then(()=>estado==='libre'?pedir(entrada,op):new Promise(()=>{}));
      }
    }catch(e){}
    return pedir(entrada,op);
  };
}
const liberar=()=>{estado='libre';soltar();return'libre';};

async function leerNube(){
  if(!pedir)return null;
  const c=typeof AbortController==='function'?new AbortController():null,t=c?setTimeout(()=>c.abort(),ESPERA_MS):0;
  try{
    const r=await pedir(SUPA_URL+'/rest/v1/aramo_reinicio?select=at&id=eq.como-nueva',{cache:'no-store',headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY},signal:c?c.signal:undefined});
    if(!r.ok)return null;
    const a=await r.json(),at=Array.isArray(a)&&a[0]&&a[0].at;
    return at&&ms(at)>0?String(at):null;
  }catch(e){return null;}finally{clearTimeout(t);}
}

// ── 1) La copia (IndexedDB: cabe todo) ──
const abrirBase=(nombre,crear)=>new Promise(res=>{
  try{
    const q=crear?indexedDB.open(nombre,1):indexedDB.open(nombre);let nueva=false;
    q.onupgradeneeded=()=>{if(crear){try{q.result.createObjectStore('respaldos');}catch(e){}}else{nueva=true;try{q.transaction.abort();}catch(e){}}};   // si no existe, no se crea vacía: la app no la podría armar después
    q.onsuccess=()=>{if(nueva){try{q.result.close();}catch(e){}res(null);}else res(q.result);};
    q.onerror=q.onblocked=()=>res(null);
  }catch(e){res(null);}
});
const fin=tx=>new Promise(res=>{tx.oncomplete=()=>res(true);tx.onerror=tx.onabort=()=>res(false);});
async function copiar(at,L){
  const db=await abrirBase('aramo-respaldo',true);if(!db)return false;
  try{
    const o={version:1,at,fecha:new Date().toISOString(),claves:{}};L.forEach(k=>{o.claves[k]=get(k);});
    const tx=db.transaction('respaldos','readwrite'),f=fin(tx);tx.objectStore('respaldos').put(JSON.stringify(o),'como-nueva_'+at);
    if(!(await f))return false;
    for(const nombre of FOTOS){try{await pasarFotos(db,nombre,at);}catch(e){console.warn('[como nueva] fotos',nombre,e);}}
    return true;
  }catch(e){return false;}finally{db.close();}
}
async function pasarFotos(copia,nombre,at){
  const db=await abrirBase(nombre,false);if(!db)return;
  try{
    for(const almacen of [...db.objectStoreNames]){
      const tx=db.transaction(almacen,'readonly'),st=tx.objectStore(almacen),ks=st.getAllKeys(),f=fin(tx);if(!(await f))continue;
      let bien=true;
      for(const k of ks.result){                                     // de una en una: no se carga todo en la memoria
        const t1=db.transaction(almacen,'readonly'),r=t1.objectStore(almacen).get(k),f1=fin(t1);if(!(await f1)){bien=false;continue;}
        const t2=copia.transaction('respaldos','readwrite'),f2=fin(t2);t2.objectStore('respaldos').put(r.result,'foto|'+nombre+'|'+almacen+'|'+String(k)+'|'+at);if(!(await f2))bien=false;
      }
      if(bien&&ks.result.length){const t3=db.transaction(almacen,'readwrite'),f3=fin(t3);t3.objectStore(almacen).clear();await f3;}   // solo se quita lo que ya quedó copiado
    }
  }finally{db.close();}
}
async function hayFotos(){
  for(const n of FOTOS){const db=await abrirBase(n,false);if(!db)continue;try{for(const a of [...db.objectStoreNames]){const tx=db.transaction(a,'readonly'),c=tx.objectStore(a).count();if(await fin(tx)&&c.result)return true;}}catch(e){}finally{db.close();}}
  return false;
}

let enCurso=null,ultima=0;
function revisar(){return enCurso||(enCurso=ver().finally(()=>{enCurso=null;}));}
async function ver(){
  ultima=Date.now();
  const at=await leerNube();if(!at||!falta(at)||bloqueado)return bloqueado?'limpiando':liberar();
  const L=claves();
  if(!L.length&&!(await hayFotos())){ponerMarca(at);return liberar();}          // aparato nuevo: no hay nada que limpiar
  if(estado==='libre'){estado='espera';esperar();}                               // estaba abierta: ya no sube nada más
  if(!(await copiar(at,L))){                                                     // sin copia no se borra… hasta la tercera vez (la nube ya guardó la suya)
    const n=(+get(INTENTOS)||0)+1;set(INTENTOS,String(n));if(n<3)return liberar();
  }
  bloquear();
  if(!set(PEND,at)){borrar(at);}                                                 // memoria llena: se limpia aquí mismo
  estado='limpiando';soltar();recargar();
  return'limpiando';
}

window.AramoNuevo={listo:null,marca:()=>get(MARCA)||'',limpiando:()=>bloqueado,revisar,seBorra};
if(!enMarco){
  window.AramoNuevo.listo=revisar().catch(e=>{console.warn('[como nueva]',e);return liberar();});
  const otra=()=>{if(!bloqueado&&Date.now()-ultima>45000)revisar().catch(()=>{});};
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')otra();});
  window.addEventListener('online',()=>{if(!bloqueado)revisar().catch(()=>{});});
  setInterval(otra,CADA_MS);                                                     // la compu del POS queda abierta todo el día
}else window.AramoNuevo.listo=Promise.resolve('libre');
// Otra pestaña está limpiando: esta deja de escribir y se vuelve a cargar
window.addEventListener('storage',e=>{if(e.key===PEND&&e.newValue){bloquear();if(!enMarco)setTimeout(recargar,400);}});
})();
