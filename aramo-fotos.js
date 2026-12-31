/* ════════════════════════════════════════════════════════════════════════
   ARAMO · Fotos que viajan solas entre los aparatos (window.AramoFotos)       v165, 30 dic 2026

   La usan las facturas de las compras del local, las del Cierre de compras y las fotos de mercadería. Aquí NO hay pantallas ni
   se sabe de qué es cada foto: quien la guarda dice de qué es («de») y de qué tienda.

   · La foto queda primero en el aparato (IndexedDB aramo_fotos) y sube sola. Sin internet espera; si falla se puede reintentar.
   · En la nube va en la tabla que ya existe, aramo_cierres_compras, en su propia fila: id 'foto-<id>', fecha 2000-01-01 (vieja a
     propósito: los cierres se buscan por fecha reciente y nunca la ven), datos = {foto:'data:image/jpeg…', de, tienda, at}.
   · Nada la borra sola. quitar(id) es solo cuando una persona la quita: la fila queda marcada borrada:true.

   AramoFotos.poner(archivo|Blob, {de, tienda})  → Promise<id>          la achica, la guarda y empieza a subirla (falla si el aparato no pudo)
   AramoFotos.estado(id)     → 'pendiente' | 'subiendo' | 'guardada' | 'error'    (al momento; una que está en otro aparato = 'guardada')
   AramoFotos.resumen(ids)   → {total, guardadas, pendientes, errores, todas:boolean}
   AramoFotos.leer(id)       → Promise<Blob|null>                      la de aquí o la baja de la nube
   AramoFotos.url(id)        → Promise<string|null>                    dirección para <img> (se reusa)
   AramoFotos.reintentar(id?)→ Promise                                 esa, o todas las que faltan
   AramoFotos.quitar(id)     → Promise
   AramoFotos.achicar(archivo, lado=1400) → Promise<Blob>
   Evento de window: 'aramo-fotos' {detail:{id}} cada vez que una cambia de estado.
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.AramoFotos)return;
const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
const TABLA=SUPA_URL+'/rest/v1/aramo_cierres_compras',DIA='2000-01-01',BASE='aramo_fotos';

/* ---------- lo de este aparato: dos cajones, la foto (pesada) y su ficha (liviana) ---------- */
let bd=null;
const abrir=()=>bd||(bd=new Promise((ok,no)=>{
  let r;try{r=indexedDB.open(BASE,1);}catch(e){bd=null;return no(e);}
  r.onupgradeneeded=()=>{r.result.createObjectStore('fotos');r.result.createObjectStore('fichas',{keyPath:'id'});};
  r.onsuccess=()=>{const db=r.result;db.onversionchange=()=>{db.close();bd=null;};ok(db);};
  r.onerror=()=>{bd=null;no(r.error);};
}));
const tx=(cajones,modo,fn)=>abrir().then(db=>new Promise((ok,no)=>{const t=db.transaction(cajones,modo),q=fn(t);t.oncomplete=()=>ok(q&&q.result);t.onerror=t.onabort=()=>no(t.error||new Error('sin espacio'));}));

const fichas=new Map();   // las de este aparato: {id,de,tienda,at,estado,falla,intentos,borrada}
const lista=tx(['fichas'],'readonly',t=>t.objectStore('fichas').getAll()).then(L=>{(L||[]).forEach(f=>{if(f.estado==='subiendo')f.estado='pendiente';fichas.set(f.id,f);});},()=>{});
const avisar=id=>{try{window.dispatchEvent(new CustomEvent('aramo-fotos',{detail:{id}}));}catch(e){}};
async function ficha(id,x){const f={...(fichas.get(id)||{id}),...x};fichas.set(id,f);try{await tx(['fichas'],'readwrite',t=>t.objectStore('fichas').put(f));}catch(e){console.warn('[fotos] ficha',e);}avisar(id);return f;}

/* ---------- achicar: una factura se lee bien a 1400 px y pesa unos 200 KB en vez de 4 MB ---------- */
function achicar(archivo,lado){
  return new Promise((ok,no)=>{
    const u=URL.createObjectURL(archivo),im=new Image();
    im.onload=()=>{
      try{
        const k=Math.min(1,(lado||1400)/Math.max(im.naturalWidth,im.naturalHeight)),c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(im.naturalWidth*k));c.height=Math.max(1,Math.round(im.naturalHeight*k));
        c.getContext('2d').drawImage(im,0,0,c.width,c.height);URL.revokeObjectURL(u);
        c.toBlob(b=>b?ok(b):no(new Error('sin foto')),'image/jpeg',.64);
      }catch(e){URL.revokeObjectURL(u);no(e);}
    };
    im.onerror=()=>{URL.revokeObjectURL(u);no(new Error('No se pudo leer la foto'));};
    im.src=u;
  });
}
const aTexto=b=>new Promise((ok,no)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=()=>no(r.error);r.readAsDataURL(b);});
const pedir=(q,op)=>fetch(TABLA+q,{cache:'no-store',...op,headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'Content-Type':'application/json',...((op&&op.headers)||{})}});
const subirFila=(id,datos)=>pedir('?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify([{id:'foto-'+id,fecha:DIA,firma:null,total:0,datos,updated_at:new Date().toISOString()}])});

/* ---------- guardar y subir ---------- */
const nuevoId=()=>'f'+Date.now().toString(36)+Math.random().toString(36).slice(2,7);
async function poner(archivo,o){
  await lista;
  const id=nuevoId(),b=await achicar(archivo),x=o||{};
  await tx(['fotos'],'readwrite',t=>t.objectStore('fotos').put(b,id));   // si el aparato no la pudo guardar, falla aquí y quien llama lo dice
  await ficha(id,{de:String(x.de||''),tienda:x.tienda||'',at:new Date().toISOString(),estado:'pendiente',intentos:0});
  mover();
  return id;
}
let moviendo=null;
function mover(){return moviendo||(moviendo=_mover().catch(e=>console.warn('[fotos]',e)).finally(()=>{moviendo=null;}));}
async function _mover(){
  await lista;
  for(let vuelta=0;vuelta<200;vuelta++){
    const f=[...fichas.values()].find(x=>x.estado==='pendiente');if(!f)return;
    if(navigator.onLine===false)return;   // sin internet no es un error: espera
    const ok=await subirUna(f);
    if(!ok)return;                        // si falló una, las demás esperan el próximo intento (no se golpea la nube)
  }
}
async function subirUna(f){
  await ficha(f.id,{estado:'subiendo'});
  try{
    let datos;
    if(f.borrada)datos={borrada:true,de:f.de,tienda:f.tienda,at:f.at};
    else{const b=await tx(['fotos'],'readonly',t=>t.objectStore('fotos').get(f.id));if(!b){await ficha(f.id,{estado:'error',falla:'La foto ya no está en este aparato'});return true;}datos={foto:await aTexto(b),de:f.de,tienda:f.tienda,at:f.at};}
    const r=await pedirSubida(f.id,datos);
    if(!r.ok)throw new Error('nube '+r.status);
    await ficha(f.id,{estado:'guardada',falla:'',intentos:0});return true;
  }catch(e){
    const n=(f.intentos||0)+1,sinRed=navigator.onLine===false||/Failed to fetch|NetworkError|Load failed/i.test(String(e&&e.message));
    await ficha(f.id,{estado:sinRed&&n<3?'pendiente':'error',falla:sinRed?'Sin internet':'No se pudo subir',intentos:n});return false;
  }
}
const pedirSubida=(id,datos)=>subirFila(id,datos);
async function reintentar(id){
  await lista;
  for(const f of [...fichas.values()])if((!id||f.id===id)&&(f.estado==='error'||f.estado==='pendiente'))await ficha(f.id,{estado:'pendiente',falla:'',intentos:0});
  return mover();
}

/* ---------- verla ---------- */
const urls=new Map();
async function leer(id){
  await lista;
  const f=fichas.get(id);if(f&&f.borrada)return null;
  const propia=await tx(['fotos'],'readonly',t=>t.objectStore('fotos').get(id)).catch(()=>null);if(propia)return propia;
  try{
    const r=await pedir('?select=datos&id=eq.foto-'+encodeURIComponent(id),{});if(!r.ok)return null;
    const d=((await r.json())[0]||{}).datos;if(!d||d.borrada||!d.foto)return null;
    const b=await fetch(d.foto).then(x=>x.blob());
    await tx(['fotos'],'readwrite',t=>t.objectStore('fotos').put(b,id)).catch(()=>{});
    return b;
  }catch(e){return null;}
}
async function url(id){if(urls.has(id))return urls.get(id);const b=await leer(id);if(!b)return null;if(!urls.has(id))urls.set(id,URL.createObjectURL(b));return urls.get(id);}
async function quitar(id){
  await lista;
  if(urls.has(id)){URL.revokeObjectURL(urls.get(id));urls.delete(id);}
  await ficha(id,{borrada:true,estado:'pendiente',intentos:0,at:(fichas.get(id)||{}).at||new Date().toISOString()});
  await tx(['fotos'],'readwrite',t=>t.objectStore('fotos').delete(id)).catch(()=>{});
  mover();
}
const estado=id=>{const f=fichas.get(id);return f?f.estado:'guardada';};
function resumen(ids){
  const r={total:0,guardadas:0,pendientes:0,errores:0,todas:true};
  (ids||[]).forEach(id=>{r.total++;const e=estado(id);if(e==='guardada')r.guardadas++;else if(e==='error')r.errores++;else r.pendientes++;});
  r.todas=r.guardadas===r.total;return r;
}

/* ---------- al día sola ---------- */
const otra=()=>{for(const f of fichas.values())if(f.estado==='error'&&f.falla==='Sin internet')f.estado='pendiente';mover();};
window.addEventListener('online',otra);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)otra();});
setInterval(()=>{if(!document.hidden)otra();},60000);
setTimeout(mover,2500);

window.AramoFotos={poner,estado,resumen,leer,url,reintentar,quitar,achicar,lista:()=>lista.then(()=>[...fichas.values()])};
})();
