/* ══════════════════════════════════════════════════════════════════════
   ARAMO POS en la web (2026-10-15)
   Es el mismo ARAMO POS de Windows (mismas pantallas y mismas reglas: su
   main.js corre aquí tal cual, sobre sql.js), pero la base vive:
   • en este dispositivo (IndexedDB), para cobrar aunque se caiga el internet, y
   • en la nube de ARAMO, una por local (Moravia y LASR), con contraseña.
   Solo un dispositivo cobra a la vez en cada local ("caja activa"); los demás
   miran en modo lectura o toman la caja. Cada cambio sube solo a la nube.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
const SUCS={moravia:{n:'ARAMO',zona:'Moravia'},angeles:{n:'LASR',zona:'Los Ángeles'}};
const TROZO=256*1024, LATIDO=30000, VENCE=5*60000; // la caja se libera sola si su dispositivo no da señales en 5 min
const LS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d;}catch{return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}},del(k){try{localStorage.removeItem(k);}catch{}}};
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nomSuc=k=>SUCS[k]?SUCS[k].n+' '+SUCS[k].zona:k;
const zona=k=>SUCS[k]?.zona||k;

// ── Este dispositivo ──
function nuevoId(){const a=new Uint8Array(8);crypto.getRandomValues(a);return 'd'+[...a].map(b=>b.toString(16).padStart(2,'0')).join('');}
function autoNombre(){
  const u=navigator.userAgent;
  const nav=/Edg\//.test(u)?'Edge':/OPR\//.test(u)?'Opera':/Firefox\//.test(u)?'Firefox':/Chrome\//.test(u)?'Chrome':/Safari\//.test(u)?'Safari':'Navegador';
  const so=/iPhone/.test(u)?'iPhone':/iPad/.test(u)?'iPad':/Android/.test(u)?'Android':/Windows/.test(u)?'Windows':/Mac OS/.test(u)?'Mac':/Linux/.test(u)?'Linux':'';
  return so?`${nav} · ${so}`:nav;
}
const DISP=LS.get('pos_disp')||(()=>{const d=nuevoId();LS.set('pos_disp',d);return d;})();
let NOMBRE=LS.get('pos_disp_nombre')||autoNombre();

// ── Estado ──
let SUC=null,CLAVE=null,supa=null,POS=null,SQLp=null,BYTES=null;
let version=0,sucio=false,dueno=false,soloLectura=true,info=null,cambios=0,subiendo=false,offline=false,falloRed=0,iniciando=false,nuevos=false,muerto=false;
let tLocal=0,tSubir=0,tMax=0;
let listoRes;const listo=new Promise(r=>{listoRes=r;});
const HANDLERS={},ESCUCHAS={};
const POS_CIERRE_KEY='aramo_pos_cierre_v1_';
const ESCRIBE=new Set(['productos:crear','productos:actualizar','productos:eliminar','productos:ajustar_stock','productos:crear_lote',
  'promociones:crear','promociones:actualizar','promociones:eliminar','caja:abrir','caja:cerrar','ventas:crear','ventas:anular','ventas:devolver_item',
  'config:guardar','facturas:crear','facturas:actualizar_estado','facturas:pedir','facturas:marcar','facturas:quitar','cajeros:crear','cajeros:actualizar','cajeros:eliminar','cajeros:guardarPermisos',
  'inventario:ajustar','inventario:entrada','backup:restaurar','backup:ejecutar','fiados:abonar','fiados:anular_pago',
  'caja:relevo','precios:resolver','registro:nota','efectivo:salida','efectivo:anular_salida']);

// ── Quién entró a ARAMO (dueño, 24 dic 2026: «no se debe poner la contraseña de nuevo para entrar a los pos porque ya la pusieron») ──
// Es la persona del paso «¿Quién entra?» del Inicio (calma-inicio.js), y SOLO si entró a ESTA tienda o a «Las dos» (dueño: «con solo que se
// inicie sesión desde la pantalla 1 ya todo queda registrado hacia ese usuario»). Con la sesión de la otra tienda no vale: pos-entrada.js
// manda a la pantalla 1 a entrar a esta. Sin sesión (solo en las pruebas) devuelve null y todo pide el PIN.
// No da permisos: esos salen de los cajeros de la tienda (cajeroDe, en pos-main.js). Autorizar (anular, devolver…) sigue con PIN de administrador.
const ID_SESION=-1;
function sesionAramo(){
  if(!document.documentElement.classList.contains('calma'))return null;
  try{
    const q=JSON.parse(sessionStorage.getItem('aramo_quien_sesion')||'null'),n=String(q&&q.nombre||'').replace(/\s+/g,' ').trim().slice(0,40);
    return n&&SUC&&(q.k===SUC||q.k==='todas')?{nombre:n,clave:SUC+'|'+n+'|'+(q.at||'')}:null;
  }catch{return null;}
}
// la persona como la ve el POS: su cajero si tiene uno con ese nombre; si no, ella misma (id -1)
function personaPos(){
  const q=sesionAramo();if(!q||!POS||!POS.cajeroDe)return null;
  let c=null;try{c=POS.cajeroDe(q.nombre);}catch{}
  return {rol:'cajero',permisos:{},...(c||{}),id:c&&c.id!=null?c.id:ID_SESION,nombre:c&&c.nombre||q.nombre,color:c&&c.color||'#156334',sesion:q.clave};
}

// ── Quién es responsable de cada cosa (dueño, 25 dic 2026: «siempre bien identificado para cada paso») ──
// La persona que entró a ARAMO es la que hace todo desde ese momento: si salió y entró otra, manda la nueva, nunca la que quedó de antes.
// La plata del cajón es de UNA persona: quien abrió la caja (`cajas.usuario`) o quien la recibió después (`cajas.encargado`, con «Queda a cargo»).
const aparatoPos=()=>document.getElementById('cb')?'POS celular':'POS computadora';
const cajaAbierta=()=>{try{return POS&&POS.prepare("SELECT * FROM cajas WHERE estado='abierta' ORDER BY id DESC LIMIT 1").get()||null;}catch(e){return null;}};
const cargoDe=c=>c&&(c.encargado||c.usuario)||'';
function quienHace(c,a){
  const x=a&&a[0]&&typeof a[0]==='object'?a[0]:{};
  if(c==='caja:abrir'&&x.usuario)return String(x.usuario);              // «Es otra persona» puso su PIN para abrirla
  if(c==='ventas:crear'&&x.vendedor)return String(x.vendedor);
  if(c==='fiados:abonar'&&x.usuario)return String(x.usuario);
  let n='';try{n=window.posQuienHace?window.posQuienHace():'';}catch(e){}  // POS celular: quien está vendiendo en ese teléfono
  if(!n){const p=personaPos();n=p?p.nombre:cargoDe(cajaAbierta());}
  return String(n||'').slice(0,60);
}
// Todo lo que escribe pasa por aquí (lo de este aparato y lo que llega por la fila): se hace y queda anotado con nombre
async function hacerYAnotar(c,a,q){
  // al cerrar el turno se preguntan primero las compras anotadas en otro aparato: si la caja pagó una hace un momento, no sale como faltante
  if(c==='caja:cerrar'&&window.AramoCompras)await Promise.race([Promise.resolve(window.AramoCompras.traer(true)).catch(()=>{}),new Promise(r=>setTimeout(r,2500))]);
  const R=window.PosRegistro,anota=R&&ESCRIBE.has(c);let f=null;
  if(anota)try{f=R.foto(POS,c,a);}catch(e){}
  const res=await HANDLERS[c]({sender:null,quien:q&&q.quien||'',ap:q&&q.ap||''},...a);
  if(anota)try{R.anotar(POS,c,a,res,f,q||{quien:'',ap:''});}catch(e){console.warn('[pos] registro',e);}
  return res;
}
// Lo que dicen los letreros de los dos POS: {caja, abrio, desde, vende, misma, aqui}
function aCargo(){
  const c=cajaAbierta(),p=personaPos();let v='';try{v=window.posQuienHace?window.posQuienHace():'';}catch(e){}
  v=v||(p?p.nombre:cargoDe(c));if(!c&&!v)return null;
  const k=cargoDe(c);
  return{id:c?c.id:0,caja:k,abrio:c?c.usuario:'',desde:c?c.fecha_apertura:'',vende:v||k,misma:!!k&&window.PosRegistro.igual(k,v||k),aqui:!!dueno&&!soloLectura};
}

// ── Al día (dueño, 24 dic 2026: «toda la app debe funcionar así, al día») ──
// Una caja que quedó abierta de otro día es urgente: se avisa en los dos POS, pero NUNCA se cierra sola (la plata la cuenta una persona).
function cajaVieja(){
  if(!POS)return null;
  try{
    const c=POS.prepare(`SELECT id,COALESCE(NULLIF(encargado,''),usuario) AS usuario,fecha_apertura FROM cajas WHERE estado='abierta' ORDER BY id DESC LIMIT 1`).get(),f=String(c&&c.fecha_apertura||'').slice(0,10),h=posFechaISO();
    if(!f||f>=h)return null;
    const [a,m,x]=f.split('-').map(Number),dias=Math.round((new Date(...h.split('-').map((n,i)=>i===1?n-1:+n))-new Date(a,m-1,x))/864e5);
    return{id:c.id,usuario:c.usuario||'',fecha:f,dias,txt:(dias===1?'ayer, ':'el ')+new Date(a,m-1,x).toLocaleDateString('es-CR',{weekday:'long',day:'numeric',month:'long'}).replace(',','')};
  }catch(e){return null;}
}
// Con el POS abierto toda la noche, a medianoche cambia el día solo (ventas de hoy, promociones que valen hoy y el aviso de la caja)
let diaVisto=posFechaISO();
function vigilarDia(){
  const h=posFechaISO();if(h===diaVisto)return;
  diaVisto=h;anotarSinCerrar();try{window.dispatchEvent(new CustomEvent('pos-dia-nuevo',{detail:h}));}catch(e){}
  try{window.posRecargarProductos&&window.posRecargarProductos();}catch(e){}
}
setInterval(vigilarDia,5000);
// Una caja de otro día sin cerrar queda anotada con el nombre de quien la tenía (una vez por día; la anota el aparato que tiene la caja)
function anotarSinCerrar(){try{if(POS&&dueno&&!soloLectura&&window.PosRegistro)window.PosRegistro.sinCerrar(POS,cajaVieja());}catch(e){console.warn('[pos] registro',e);}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')vigilarDia();});

// ── Puente para las pantallas del POS (window.db llama aquí, como el preload de Windows) ──
async function invocar(solo,c,a){
    await listo;
    if(muerto)throw new Error('Este POS se abrió en otra pestaña.');
    if(c==='ventas:crear'&&a[0]){a=[feriaSoltar(a[0]),...a.slice(1)];await feriaPuedeCobrar(a[0]);a=[feriaVenta(a[0]),...a.slice(1)];}
    // la venta (y el pago de un fiado) queda a nombre de quien entró, también en el POS computadora: así llega al Control igual que del celular
    // (lo que se cobró en Pedidos y solo se anota aquí, con origen_id, no: eso no lo cobró esta persona)
    if((c==='ventas:crear'&&a[0]&&!a[0].vendedor&&!a[0].origen_id)||(c==='fiados:abonar'&&a[0]&&!a[0].usuario)){
      const p=personaPos();if(p)a=[{...a[0],[c==='ventas:crear'?'vendedor':'usuario']:p.nombre},...a.slice(1)];
    }
    const conFe=c==='ventas:crear'&&a[0]&&window.PosElectronica;if(conFe)a=[conFe.enVenta(a[0]),...a.slice(1)];   // «Factura electrónica» tocada en la ventana de cobro
    // devolver: primero el PIN de un administrador (así, si va por la fila, ya va autorizado; el PIN no sale de este aparato)
    if(c==='ventas:devolver_item'&&!(soloLectura&&!COLA.lista)){const au=await autorizarDevolucion(a[0],a[1]);if(!au.ok)return au;a=[a[0],a[1],{autorizo:au.nombre}];}
    if(c==='efectivo:anular_salida'&&!(soloLectura&&!COLA.lista)){const au=await autorizarAnularSalida(a[0]);if(!au.ok)return au;a=[a[0],{autorizo:au.nombre}];}
    if(soloLectura&&ESCRIBE.has(c)&&COLA.lista&&!NO_COLA.has(c)){
      return colaEncargar(c,a,solo||quienHace(c,a));
    }
    if(soloLectura&&ESCRIBE.has(c)){
      aviso('👀 Solo lectura: la caja de '+zona(SUC)+' está abierta en '+(info?.dueno_nombre||'otro dispositivo')+'. Tocá el estado de arriba y «Usar la caja aquí».');
      throw new Error('Solo lectura: la caja está abierta en '+(info?.dueno_nombre||'otro dispositivo')+'.');
    }
    if(!HANDLERS[c])throw new Error('Esta función no está disponible en la web: '+c);
    const result=await hacerYAnotar(c,a,{quien:solo||quienHace(c,a),ap:solo?'':aparatoPos()});
    if(conFe&&a[0].fe)conFe.hecha();
    if(/^(ventas|caja|fiados|precios|efectivo):/.test(c)&&ESCRIBE.has(c))guardarLocal();   // la plata se guarda en el aparato de una vez, sin esperar el rato de siempre (si se cierra la página ya está)
    // la barra «Debe haber en caja» se vuelve a contar después de cada movimiento (un instante después, con la pantalla ya al día)
    if(/^(ventas|caja|fiados|efectivo):/.test(c)&&ESCRIBE.has(c))setTimeout(()=>{try{window.dispatchEvent(new CustomEvent('pos-efectivo'));}catch{}},0);
    if(ESCRIBE.has(c)&&window.PosDia){try{window.PosDia.cambio(c,a,result);const p=window.PosDia.enviar&&window.PosDia.enviar();if(p&&p.catch)p.catch(e=>console.warn('[pos] publicar resumen',e));}catch(e){console.warn('[pos] resumen del día',e);}}
    if(c==='ventas:crear'||c==='ventas:anular'||c==='ventas:devolver_item'||c==='fiados:abonar'||c==='fiados:anular_pago'){
      const fecha=result?.fecha?String(result.fecha).slice(0,10):posFechaISO();
      setTimeout(()=>{posPublicarResumen(fecha);},0);
    }
    return result;
}
window.POSWEB={
  tienda:()=>SUC,
  efectivoCaja:()=>{const c=cajaAbierta();return c?window.posEfectivoTurno(c.id):null;},   // el turno abierto: {fondo, ventas, fiados, devoluciones, compras, salidas, total}
  invoke:(c,...a)=>invocar('',c,a),
  aCargo:()=>aCargo(),
  debe:()=>{const c=cajaAbierta(),r=c&&HANDLERS['caja:resumen']({sender:null},c.id);return c?(+c.monto_apertura||0)+(+(r&&r.ventas||{}).efectivo||0):0;},   // lo que debe haber en el cajón ahora
  send(c){if(c==='app:force-close')salirYa();},
  salir:()=>salirYa(),   // «Inicio» de la barra de Pedidos (pos-pedidos.js)
  on(c,cb){(ESCUCHAS[c]=ESCUCHAS[c]||[]).push(cb);},
  off(c){delete ESCUCHAS[c];},
  sesion:()=>sesionAramo(),
  persona:()=>personaPos(),
  cajaVieja:()=>cajaVieja(),
  estado:()=>({SUC,version,sucio,dueno,soloLectura,offline,info,DISP,NOMBRE,compartida:COLA.lista&&!dueno,cola:COLA.lista}),
  compartida:()=>COLA.lista&&!dueno,
  refrescar:()=>latido(),
  subir:()=>subir(),
  latido:()=>latido(),
  listo,
};

// ── SHA-256 síncrono (el POS guarda los PIN de cajeros así: sha256(pin + sal)) ──
const K256=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
  0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
  0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
  0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
function sha256hex(str){
  const b=new TextEncoder().encode(String(str)),l=b.length,n=((l+9+63)>>6)<<6,m=new Uint8Array(n);
  m.set(b);m[l]=0x80;const dv=new DataView(m.buffer),bits=l*8;
  dv.setUint32(n-4,bits>>>0);dv.setUint32(n-8,Math.floor(bits/4294967296));
  const H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19],w=new Uint32Array(64);
  for(let i=0;i<n;i+=64){
    for(let t=0;t<16;t++)w[t]=dv.getUint32(i+t*4);
    for(let t=16;t<64;t++){const x=w[t-15],y=w[t-2];w[t]=(w[t-16]+((x>>>7|x<<25)^(x>>>18|x<<14)^(x>>>3))+w[t-7]+((y>>>17|y<<15)^(y>>>19|y<<13)^(y>>>10)))|0;}
    let [a,bb,c,d,e,f,g,h]=H;
    for(let t=0;t<64;t++){
      const t1=(h+((e>>>6|e<<26)^(e>>>11|e<<21)^(e>>>25|e<<7))+((e&f)^(~e&g))+K256[t]+w[t])|0;
      const t2=(((a>>>2|a<<30)^(a>>>13|a<<19)^(a>>>22|a<<10))+((a&bb)^(a&c)^(bb&c)))|0;
      h=g;g=f;f=e;e=(d+t1)|0;d=c;c=bb;bb=a;a=(t1+t2)|0;
    }
    H[0]=(H[0]+a)|0;H[1]=(H[1]+bb)|0;H[2]=(H[2]+c)|0;H[3]=(H[3]+d)|0;H[4]=(H[4]+e)|0;H[5]=(H[5]+f)|0;H[6]=(H[6]+g)|0;H[7]=(H[7]+h)|0;
  }
  return H.map(x=>(x>>>0).toString(16).padStart(8,'0')).join('');
}
window.POSWEB.sha256hex=sha256hex;

// ── Lo que el main.js de Windows necesita, en versión web ──
const H={
  electron:{
    app:{whenReady:()=>({then(){}}),on(){},getPath:()=>'',isPackaged:true,relaunch(){},exit(){},quit(){}},
    BrowserWindow:function(){},
    ipcMain:{handle:(c,fn)=>{HANDLERS[c]=fn;},on(){}},
    dialog:{showErrorBox(){},showOpenDialog:async()=>({canceled:true,filePaths:[]})},
    shell:{openPath(){}},
  },
  path:{join:(...a)=>a.join('/')},
  fs:{existsSync:()=>false,readFileSync(){throw new Error('sin disco');},writeFileSync(){},mkdirSync(){},copyFileSync(){},readdirSync:()=>[],statSync:()=>({size:0}),unlinkSync(){}},
  https:{get(){throw new Error('sin https');}},
  crypto:{
    randomBytes(n){const a=new Uint8Array(n);crypto.getRandomValues(a);return{toString:()=>[...a].map(b=>b.toString(16).padStart(2,'0')).join('')};},
    createHash(){let d='';const o={update(s){d+=String(s);return o;},digest:()=>sha256hex(d)};return o;},
  },
  process:{env:{},platform:'web',resourcesPath:''},
  sql:()=>SQLp,
  bytes:()=>BYTES,
  cambio(){if(!iniciando)marcarCambio();},
};

// ── IndexedDB: la base de cada local en este dispositivo ──
function idb(){return new Promise((ok,mal)=>{const r=indexedDB.open('aramo-pos',1);r.onupgradeneeded=()=>{r.result.createObjectStore('bases');r.result.createObjectStore('conflictos');};r.onsuccess=()=>ok(r.result);r.onerror=()=>mal(r.error);});}
async function idbOp(store,modo,fn){const d=await idb();return new Promise((ok,mal)=>{const tx=d.transaction(store,modo),st=tx.objectStore(store);const r=fn(st);tx.oncomplete=()=>ok(r?.result);tx.onerror=()=>mal(tx.error);});}
const idbGet=k=>idbOp('bases','readonly',s=>s.get(k)).catch(()=>null);
const idbPut=(k,v)=>idbOp('bases','readwrite',s=>s.put(v,k)).catch(e=>console.warn('[pos] sin guardar local',e));
async function guardarConflicto(rec,motivo){
  if(!rec?.bytes)return;
  const clave=SUC+':'+new Date().toISOString();
  await idbOp('conflictos','readwrite',s=>s.put({...rec,motivo,suc:SUC,fecha:new Date().toISOString()},clave)).catch(()=>{});
  descargar(rec.bytes,`pos-${SUC}-copia-aparte-${new Date().toISOString().slice(0,16).replace(/[:T]/g,'-')}.db`);
}

// ── Utilidades ──
function aB64(u8){let s='';for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s);}
function deB64(b){const s=atob(b),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);return u;}
async function comprimir(u8){
  if(typeof CompressionStream==='undefined')return 'r:'+aB64(u8);
  const r=new Response(new Blob([u8]).stream().pipeThrough(new CompressionStream('gzip')));
  return 'g:'+aB64(new Uint8Array(await r.arrayBuffer()));
}
async function descomprimir(t){
  if(t.startsWith('r:'))return deB64(t.slice(2));
  const r=new Response(new Blob([deB64(t.slice(2))]).stream().pipeThrough(new DecompressionStream('gzip')));
  return new Uint8Array(await r.arrayBuffer());
}
function descargar(datos,nombre){
  const url=URL.createObjectURL(datos instanceof Blob?datos:new Blob([datos],{type:'application/octet-stream'}));
  const a=document.createElement('a');a.href=url;a.download=nombre;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function rpc(fn,args){
  if(!supa)throw Object.assign(new Error('sin internet'),{red:true});
  const {data,error}=await supa.rpc(fn,args);
  if(error){const e=new Error(error.message||String(error));e.codigo=error.code;e.red=/fetch|network|Failed|timeout|ERR_/i.test(error.message||'');throw e;}
  return data;
}
// ── Catálogo de ARAMO: el POS tiene los mismos productos que Surtido y La Feria, y publica sus precios ──
async function conectarCatalogo(){
  if(!window.PosCatalogo||!window.ARAMO_CAT||!POS)return;
  if(!dueno||soloLectura)return;
  try{await Promise.race([window.ARAMO_CAT.cargar(),new Promise(r=>setTimeout(r,5000))]);}catch(e){}
  const r=window.PosCatalogo.sincronizar(POS);
  if(r.agregados||r.unidos)marcarCambio();
  if(r.agregados)aviso('🧺 '+r.agregados+' productos de ARAMO quedaron en el POS (en Inventario). El precio se pone la primera vez que se venden.');
  publicarCatalogo();
  iniciarPrecios();
}
// El costo que se pone en el Cierre de compras actualiza solo los precios de este POS (pos-precios.js)
let _preciosIniciado=false;
function iniciarPrecios(){
  if(_preciosIniciado||!window.PosPrecios||!POS||!SUC)return;
  _preciosIniciado=true;
  try{
    window.PosPrecios.iniciar({
      url:SUPA_URL,key:SUPA_KEY,POS:()=>POS,suc:()=>SUC,
      puede:()=>!!(POS&&dueno&&!soloLectura&&!muerto&&!iniciando),
      compartida:()=>COLA.lista&&!dueno,yo:()=>quienHace('',[]),
      resolver:d=>window.POSWEB.invoke('precios:resolver',d),
      recargar:()=>{try{if(window.posRecargarProductos)window.posRecargarProductos();}catch(e){}},
      marcar:()=>{try{marcarCambio();}catch(e){}},   // guardar y subir: así el catálogo nuevo llega a La Feria y a Inventario
      aviso,
    });
  }catch(e){console.warn('[pos] precios',e);}
}
// ── Resumen del día (pos-dia.js): lo que se cobró hoy, para que el Control llene solo los ingresos ──
function iniciarDia(){
  if(!window.PosDia||!POS||!SUC)return;
  try{window.PosDia.iniciar({url:SUPA_URL,key:SUPA_KEY,POS:()=>POS,suc:()=>SUC,
    puede:()=>!!(POS&&dueno&&!soloLectura&&!muerto&&!iniciando)});}   // solo la caja activa calcula y publica
  catch(e){console.warn('[pos] resumen del día',e);}
}
// ── Cobros del Mostrador → ventas del POS, y la lista de a quién se le hizo el SINPE (pos-mostrador.js) ──
function iniciarMostrador(){
  if(!window.PosMostrador||!POS||!SUC)return;
  try{window.PosMostrador.iniciar({url:SUPA_URL,key:SUPA_KEY,POS:()=>POS,suc:()=>SUC,
    puede:()=>!!(POS&&dueno&&!soloLectura&&!muerto&&!iniciando&&!reiniciando),   // solo la caja activa registra
    invoke:(c,...a)=>invocar(window.PosRegistro?window.PosRegistro.SOLO:'Solo',c,a),lineas:feriaLineas,aviso});}   // esto lo hace la app sola: no se le anota a nadie
  catch(e){console.warn('[pos] cobros del Mostrador',e);}
}
// ── Reinicio a cero (2026-11-26) ──
// El dueño deja "todo en cero, como recién instalada" desde la nube: la tabla aramo_reinicio (id general, columna at) la cambia
// solo su SQL. Aquí solo se LEE. Si `at` es más nuevo que la marca de este aparato (aramo_reinicio_visto_pos_<tienda>):
//   · la caja activa: respaldo completo PRIMERO (sube lo que haya y pos_respaldar + una copia en este equipo), luego borra ventas,
//     items y cajas (y lo que cuelga de ellas), sube la base en cero, limpia lo local, guarda la marca y avisa;
//   · un aparato que no es la caja activa: solo limpia lo local y guarda la marca (la base en cero le llega al bajarla).
// Con la misma marca no se repite. Una tabla que no existe (404) o vacía no hace nada.
const MSG_REINICIO='La caja quedó en cero para empezar a probar. Se guardó una copia.';
function avisoReinicio(){try{if(LS.get('aramo_reinicio_aviso_pos_'+SUC,false)){LS.del('aramo_reinicio_aviso_pos_'+SUC);aviso(MSG_REINICIO);}}catch(e){}}
let reiniciando=false;
async function leerReinicio(espera){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),espera);
  try{
    const r=await fetch(SUPA_URL+'/rest/v1/aramo_reinicio?select=at,que&id=eq.general',{headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY},signal:c.signal});
    if(!r.ok)return null;                       // 404: todavía no existe la tabla
    const a=await r.json();
    return Array.isArray(a)&&a[0]&&a[0].at?a[0]:null;
  }catch(e){return null;}
  finally{clearTimeout(t);}
}
// Hay ventas o cajas desde la hora del reinicio (las fechas de la caja van en hora local, como datetime('now','localtime'))
function reinicioYaHecho(at){
  try{
    const d=new Date(at),p=n=>String(n).padStart(2,'0');
    const desde=`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;
    const n=sql=>+(POS.prepare(sql).get([desde])?.n||0);
    return n('SELECT COUNT(*) AS n FROM ventas WHERE fecha >= ?')+n('SELECT COUNT(*) AS n FROM cajas WHERE fecha_apertura >= ?')>0;
  }catch(e){console.warn('[pos] reinicio ya hecho?',e);return true;}   // si no se puede saber, no se borra nada
}
async function revisarReinicio(enApertura){
  if(reiniciando||!SUC||!POS||muerto||!window.PosDia)return false;
  const fila=await leerReinicio(enApertura?3500:9000);
  if(!fila)return false;
  const at=Date.parse(fila.at);if(!(at>0))return false;
  const marca='aramo_reinicio_visto_pos_'+SUC;
  let visto='';try{visto=String(localStorage.getItem(marca)||'').replace(/^"|"$/g,'');}catch(e){}
  if(!(at>(Date.parse(visto)||0)))return false;      // ya se hizo con esta marca
  const guardarMarca=()=>{try{localStorage.setItem(marca,String(fila.at));}catch(e){}};
  const Dia=window.PosDia;
  if(!(dueno&&!soloLectura)){                         // no es la caja activa: solo lo suyo
    Dia.limpiarLocal(SUC);guardarMarca();return true;
  }
  // ¿Ese reinicio ya se hizo? Si la caja tiene ventas o cajas de DESPUÉS de la hora del reinicio, otro aparato ya la dejó en
  // cero y se siguió vendiendo: NO se vuelve a borrar, solo se guarda la marca. (Antes, un teléfono nuevo o un navegador sin
  // la marca que quedaba como caja activa borraba todas las ventas hechas después del reinicio.)
  if(reinicioYaHecho(at)){guardarMarca();return false;}
  reiniciando=true;
  try{
    if(enApertura)pintarCapa('cargando','Guardando una copia antes de dejar la caja en cero…');
    // 1) PRIMERO el respaldo completo con lo que ya existe
    if(sucio){const ok=await subir();if(!ok&&sucio)throw new Error('sin subir');}
    const rp=await rpc('pos_respaldar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP});
    if(rp&&rp.ok===false&&rp.motivo!=='vacio')throw new Error('respaldo '+(rp.motivo||''));
    if(rp&&rp.ok!==false)info=rp;
    try{await idbOp('conflictos','readwrite',s=>s.put({bytes:POS.exportar(),version,suc:SUC,motivo:'antes de dejar la caja en cero',fecha:new Date().toISOString()},SUC+':reinicio:'+new Date().toISOString()));}catch(e){}
    const fechas=Dia.fechasConDatos(POS,SUC);
    // 2) después se borra: ventas, items, cajas y lo que cuelga de ellas
    if(enApertura)pintarCapa('cargando','Dejando la caja en cero…');
    Dia.reiniciarDatos(POS);
    marcarCambio();await guardarLocal();
    // 3) se sube como siempre, para que otros aparatos bajen la base en cero
    await subir();
    // 4) lo local de este aparato y la marca
    Dia.limpiarLocal(SUC);guardarMarca();
    Dia.publicarFechas(fechas);                       // el resumen de esos días queda en cero (sin esperar la respuesta)
    reiniciando=false;
    LS.set('aramo_reinicio_aviso_pos_'+SUC,true);   // el aviso sale cuando termina de abrir (así no lo pisa otro aviso)
    if(!enApertura){aviso(MSG_REINICIO);setTimeout(()=>location.reload(),1800);}
    return true;
  }catch(e){
    console.warn('[pos] reinicio',e);
    aviso('La caja todavía no se pudo dejar en cero (primero se guarda una copia y hace falta internet). Se intenta de nuevo al volver la conexión.');
    return false;
  }finally{reiniciando=false;}
}
// ── «Como un carro nuevo» (dueño, 28 dic 2026) ──
// aramo-nuevo.js ya limpió este aparato y dejó la marca. La base de la caja la deja como nueva el aparato que la TIENE (o el primero que la
// tome): la marca va dentro de la base, así que da igual cuál sea y nunca se hace dos veces. Primero una copia; los demás la reciben al bajarla.
async function dejarComoNueva(enApertura,recienHecha){
  if(!SUC||!POS||muerto||!window.PosDia||!window.PosDia.comoNueva)return false;
  if(window.AramoNuevo&&await window.AramoNuevo.listo==='limpiando')return true;      // esta página se está recargando
  let at='',hecha='';
  try{at=localStorage.getItem('aramo_como_nueva')||'';hecha=(POS.prepare("SELECT valor FROM configuracion WHERE clave='como_nueva'").get([])||{}).valor||'';}catch(e){return false;}
  const t=Date.parse(at)||0;if(!t||!(t>(Date.parse(hecha)||0)))return false;
  if(reiniciando||!dueno||soloLectura)return false;
  reiniciando=true;
  try{
    if(enApertura)pintarCapa('cargando','Dejando la caja como nueva…');
    if(!recienHecha){
      try{if(sucio)await subir();await rpc('pos_respaldar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP});}catch(e){console.warn('[pos] copia en la nube',e);}   // la nube ya guardó la suya al pegar el archivo
      try{await idbOp('conflictos','readwrite',s=>s.put({bytes:POS.exportar(),version,suc:SUC,motivo:'antes de dejar la caja como nueva',fecha:new Date().toISOString()},SUC+':nueva:'+new Date().toISOString()));}catch(e){}
    }
    window.PosDia.comoNueva(POS,at,recienHecha?Date.now()+1000:t);
    window.PosDia.limpiarLocal(SUC);
    marcarCambio();await guardarLocal();await subir();
    window.PosDia.publicarFechas([posFechaISO()]);
    try{localStorage.setItem('aramo_reinicio_visto_pos_'+SUC,at);}catch(e){}
    if(!enApertura)setTimeout(()=>location.reload(),300);
    return true;
  }catch(e){console.warn('[pos] como nueva',e);aviso('La caja todavía no se pudo dejar como nueva. Se intenta de nuevo al volver a abrir.');return false;}
  finally{reiniciando=false;}
}
let _pubando=false;
async function publicarCatalogo(){
  if(_pubando||!supa||!CLAVE||!SUC||!POS||!dueno||!window.PosCatalogo)return;
  const lista=window.PosCatalogo.lista(POS),f=window.PosCatalogo.firma(lista);
  if(f===LS.get('pos_cat_pub_'+SUC,''))return;
  _pubando=true;
  try{const r=await rpc('pos_publicar_catalogo',{p_suc:SUC,p_clave:CLAVE,p_productos:lista});if(r&&r.ok)LS.set('pos_cat_pub_'+SUC,f);}
  catch(e){/* sin la tabla todavía o sin internet: se vuelve a intentar en la próxima subida */}
  finally{_pubando=false;}
}
// La primera vez que se vende un producto sin precio, el precio que se escribe queda guardado
window.posPrecioRapido=(id,precio)=>{
  if(!POS||(soloLectura&&!COLA.lista)||!(+precio>0))return false;
  window.POSWEB.invoke('productos:actualizar',id,{precio:+precio}).catch(e=>console.warn('[pos] precio',e));   // por el camino de siempre: queda anotado quién lo puso
  return true;
};
const faltaNube=e=>e&&(e.codigo==='PGRST202'||e.codigo==='42883'||/Could not find the function|does not exist/i.test(e.message||''));
const vencido=i=>!i?.dueno||!i.dueno_visto||(Date.parse(i.ahora||new Date().toISOString())-Date.parse(i.dueno_visto))>VENCE;

// ── Bajar y subir la base del local ──
async function bajar(v,partes,silencio){
  let t='';
  for(let n=0;n<partes;n++){
    if(!silencio)pintarCapa('cargando',`Bajando el POS de ${zona(SUC)}… ${Math.round(n/partes*100)}%`);
    const r=await rpc('pos_bajar',{p_suc:SUC,p_clave:CLAVE,p_version:v,p_n:n});
    if(!r?.ok)throw Object.assign(new Error('No se pudo bajar la copia ('+(r?.motivo||'?')+')'),{motivo:r?.motivo});
    t+=r.datos;
  }
  return descomprimir(t);
}
function marcarCambio(){
  cambios++;sucio=true;
  clearTimeout(tLocal);tLocal=setTimeout(guardarLocal,400);
  programarSubida();pintarEstado();
}
function posFechaISO(value){
  const d=value?new Date(value):new Date();
  const p=n=>String(n).padStart(2,'0');
  return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`;
}
function posResumenDia(fecha){
  if(!POS||!SUC)return null;
  let rows=[];
  try{
    rows=POS.prepare(`SELECT v.id,v.numero,v.fecha,v.total,v.metodo_pago,v.estado,v.anulado_por,v.anulado_fecha,v.anulado_motivo,COALESCE(NULLIF(v.vendedor,''),c.usuario) AS cajero,v.pago_efectivo,v.pago_tarjeta,v.pago_sinpe
      FROM ventas v LEFT JOIN cajas c ON c.id=v.caja_id WHERE DATE(v.fecha)=? ORDER BY v.fecha,v.id`).all([fecha]);
  }catch(e){return null;}
  const ventas=rows.map(v=>{
    const p=window.PosDia.partir(v);   // la misma cuenta del cierre: el efectivo sin el vuelto (pago_efectivo lo trae adentro)
    return {id:+v.id||0,numero:String(v.numero||''),fecha:v.fecha,total:+v.total||0,estado:String(v.estado||''),metodo:String(v.metodo_pago||''),efectivo:p.efectivo,tarjeta:p.tarjeta,sinpe:p.sinpe,cajero:String(v.cajero||''),anuladoPor:String(v.anulado_por||''),anuladoFecha:String(v.anulado_fecha||''),anuladoMotivo:String(v.anulado_motivo||'')};
  });
  const completadas=ventas.filter(v=>v.estado==='completada');
  // Bodega se calcula desde los productos vendidos, no se vuelve a digitar
  // en Control. La categoría Bodega/Bebidas es la fuente principal y el
  // nombre del producto funciona como respaldo para jugos, agua, café, etc.
  let bodegaRows=[];
  try{
    bodegaRows=POS.prepare(`SELECT v.id AS venta_id,v.fecha,vi.nombre,vi.cantidad,vi.subtotal,
      COALESCE(c.nombre,'Sin categoría') AS categoria
      FROM venta_items vi JOIN ventas v ON v.id=vi.venta_id
      LEFT JOIN productos p ON p.id=vi.producto_id
      LEFT JOIN categorias c ON c.id=p.categoria_id
      WHERE DATE(v.fecha)=? AND v.estado='completada' ORDER BY v.fecha,vi.id`).all([fecha]);
  }catch(e){bodegaRows=[];}
  // (2026-11-29) la misma regla del departamento que manda el POS al Control (pos-dia.js): la de antes tomaba el tomate,
  // el aguacate, el chayote, el elote y el camote como bodega (por \u00abte\u00bb y \u00abagua\u00bb dentro de la palabra)
  const bodegagg=(name,category)=>{
    if(window.PosDia&&typeof PosDia.departamento==='function')return PosDia.departamento(name,category)==='bodega';
    const s=String((category||'')+' '+(name||'')).toLocaleLowerCase('es-CR').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
    return /\b(bodega|bebidas?|jugos?|agua|refrescos?|cafe|te|powerade|gatorade|kombucha|horchata|gaseosas?|chubby|kerns?)\b/.test(s);
  };
  const bodegaMap=new Map(),departamentoMap=new Map();
  bodegaRows.forEach(r=>{
    const amount=Number(r.subtotal)||0, category=String(r.categoria||'Sin categoría'), name=String(r.nombre||'Producto');
    if(!bodegagg(name,category))return;
    departamentoMap.set(category,(departamentoMap.get(category)||0)+amount);
    const key=category+' · '+name;
    const current=bodegaMap.get(key)||{categoria:category,nombre:name,cantidad:0,total:0};
    current.cantidad+=(Number(r.cantidad)||0);current.total+=amount;bodegaMap.set(key,current);
  });
  const bodegaDetalle=[...bodegaMap.values()].sort((a,b)=>b.total-a.total).slice(0,100);
  const resumen={v:1,sucursal:SUC,fecha,efectivo:completadas.reduce((t,v)=>t+v.efectivo,0),tarjeta:completadas.reduce((t,v)=>t+v.tarjeta,0),sinpe:completadas.reduce((t,v)=>t+v.sinpe,0),total:completadas.reduce((t,v)=>t+(+v.total||0),0),n:completadas.length,ventas,bodega:bodegaDetalle.reduce((t,v)=>t+v.total,0),bodegaDetalle,departamentos:[...departamentoMap.entries()].map(([nombre,total])=>({nombre,total})),generadoEn:new Date().toISOString()};
  try{const fi=HANDLERS['fiados:del_dia']&&HANDLERS['fiados:del_dia']({sender:null},fecha);if(fi){resumen.fiado=fi.fiado;resumen.fiados=fi.ventas;resumen.fiadoCobrado=fi.cobrado;resumen.fiadoPagos=fi.pagos;}}catch(e){}
  resumen.huella=sha256hex(JSON.stringify({fecha,ventas,bodegaDetalle,departamentos:resumen.departamentos}));
  return resumen;
}
async function posPublicarResumen(fecha){
  if(SUC!=='angeles')return null;   // el Control es solo de Los Ángeles (LASR): Moravia no le manda nada
  const resumen=posResumenDia(fecha);if(!resumen)return null;
  try{localStorage.setItem(POS_CIERRE_KEY+SUC,JSON.stringify(resumen));}catch(e){}
  if(!supa||!CLAVE)return resumen;
  try{await rpc('pos_publicar_cierre',{p_suc:SUC,p_clave:CLAVE,p_fecha:fecha,p_resumen:resumen});}
  catch(e){if(!faltaNube(e))console.warn('[pos] no se publicó el resumen diario',e);}
  // (2026-11-30) Este resumen NUNCA se escribe en `aramo_pos_dia`: esa fila es solo de pos-dia.js (PosDia.enviar), con la
  // forma que lee el Control. Escribir aquí esta otra forma (ventas en lista) pisaba la fila segundos después de cada venta
  // y el Control dejaba de ver lo vendido.
  return resumen;
}
// Para el Inicio (v166): qué caja está abierta según la copia de ESTE aparato (el Inicio solo le cree si este aparato tiene la caja)
function anotarCaja(){
  try{const c=cajaAbierta();LS.set('aramo_pos_caja_'+SUC,{id:c?c.id:0,usuario:cargoDe(c),fecha:c?String(c.fecha_apertura||'').slice(0,10):'',at:Date.now()});}catch(e){}
}
async function guardarLocal(){
  clearTimeout(tLocal);
  if(!POS||!SUC)return;
  anotarCaja();
  try{await idbPut(SUC,{bytes:POS.exportar(),version,sucio,guardado:Date.now()});}catch(e){console.warn('[pos]',e);}
}
function programarSubida(){
  // La base y el resumen deben salir prácticamente juntos para que el otro
  // aparato no vea una venta atrasada. El resumen diario además se publica
  // directamente desde PosDia después de cada operación.
  clearTimeout(tSubir);tSubir=setTimeout(subir,COLA.lista?250:1000);
  if(!tMax)tMax=setTimeout(()=>{tMax=0;subir();},COLA.lista?800:1500);
}
async function subir(){
  clearTimeout(tSubir);clearTimeout(tMax);tMax=0;
  if(!sucio||!dueno||subiendo||muerto||!POS)return false;
  if(!supa){offline=true;pintarEstado();return false;}
  subiendo=true;pintarEstado();
  const marca=cambios;
  try{
    const bytes=POS.exportar(),t=await comprimir(bytes),partes=[];
    for(let i=0;i<t.length;i+=TROZO)partes.push(t.slice(i,i+TROZO));
    for(let n=0;n<partes.length;n++){
      const r=await rpc('pos_subir',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_version:version+1,p_n:n,p_datos:partes[n]});
      if(!r?.ok)throw Object.assign(new Error(r?.motivo||'subir'),{motivo:r?.motivo});
    }
    const c=await rpc('pos_confirmar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_base:version,p_partes:partes.length,p_tamano:bytes.length});
    if(!c?.ok)throw Object.assign(new Error(c?.motivo||'confirmar'),{motivo:c?.motivo,estado:c?.estado});
    version=c.version;if(cambios===marca)sucio=false;
    offline=false;falloRed=0;publicarCatalogo();
    await guardarLocal();
    return true;
  }catch(e){
    if(e.motivo==='otro_dueno'||e.motivo==='version')await perderCaja(e.motivo);
    else if(e.motivo==='clave'){LS.del('pos_clave_'+SUC);aviso('La contraseña del POS cambió: volvé a entrar.');}
    else{offline=!!e.red||offline;falloRed++;clearTimeout(tSubir);tSubir=setTimeout(subir,Math.min(60000,5000*falloRed));}
    return false;
  }finally{
    subiendo=false;pintarEstado();
    if(sucio&&dueno&&!tSubir&&!muerto)programarSubida();
  }
}
// Otro dispositivo tomó la caja: lo que no se alcanzó a subir queda aparte (y se descarga)
async function perderCaja(motivo){
  const tenia=sucio;
  dueno=false;soloLectura=true;LS.set('pos_dueno_'+SUC,false);
  if(tenia){
    await guardarConflicto({bytes:POS.exportar(),version},motivo);
    sucio=false;
    alerta('⚠️ Otro dispositivo tomó la caja de '+zona(SUC)+'.','Los últimos cambios de este equipo no alcanzaron a subir: quedaron guardados aparte y se descargó una copia (.db). Esta pantalla pasa a solo lectura.');
  }else if(COLA.lista)aviso('🔗 La caja de '+zona(SUC)+' ahora la lleva '+(info?.dueno_nombre||'otro aparato')+'. Aquí se sigue cobrando igual.');
  else aviso('👀 La caja de '+zona(SUC)+' ahora está en '+(info?.dueno_nombre||'otro dispositivo')+'. Este queda en solo lectura.');
  emitir();
  await idbPut(SUC,{bytes:POS.exportar(),version,sucio:false,guardado:Date.now()});
  pintarEstado();
}
async function latido(){
  if(!SUC||!CLAVE||muerto)return;
  let r=null;
  try{r=await rpc('pos_latido',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP});}
  catch(e){offline=!!e.red||!supa;pintarEstado();return;}
  if(r?.ok===false){if(r.motivo==='clave'){LS.del('pos_clave_'+SUC);aviso('La contraseña del POS cambió.');}return;}
  offline=false;info=r;
  if(dueno&&r.dueno!==DISP)await perderCaja('otro_dueno');
  else if(dueno&&sucio)subir();
  nuevos=!dueno&&r.version>version;
  if(nuevos)refrescarBase(r);
  pintarEstado();
}

// ══════════════ Caja compartida: la compu y el celular cobran al mismo tiempo (2026-11-27) ══════════════
// La copia del POS sigue teniendo UN aparato que la guarda en la nube ("el que tiene la caja"). Los demás ya
// no quedan solo mirando: lo que escriben (una venta, un pago de fiado, anular…) va a una fila en la nube
// (pos_cola, supabase-pos-cola.sql); el que tiene la caja lo hace en su copia, la sube y devuelve el
// resultado. Cada cosa se hace UNA vez: lo hecho queda anotado en la misma copia (pos_cola_hecho).
// Si el que tiene la caja no da señales en 12 s, el aparato que espera la toma solo y lo hace él.
// Sin la fila en la nube todo sigue como antes (un aparato cobra y los demás miran).
const NO_COLA=new Set(['backup:restaurar','backup:ejecutar','inventario:ajustar','cajeros:crear','cajeros:actualizar','cajeros:eliminar','cajeros:guardarPermisos']);
const COLA={lista:false,probada:false,procesando:false,refrescando:false,ultimoLatido:0};
const QUIETO=12000;
const dormir=ms=>new Promise(r=>setTimeout(r,ms));
const sinDueno=i=>!i||!i.dueno||!i.dueno_visto||(Date.parse(i.ahora||new Date().toISOString())-Date.parse(i.dueno_visto))>QUIETO;
function emitir(){try{window.dispatchEvent(new CustomEvent('pos-estado'));}catch{}}
function emitirCambio(origen){try{window.dispatchEvent(new CustomEvent('pos-base-nueva',{detail:{origen:origen||''}}));}catch{}}
async function colaProbar(){
  COLA.lista=false;
  if(supa&&CLAVE){try{const r=await rpc('pos_cola_ver',{p_suc:SUC,p_clave:CLAVE,p_ids:[]});COLA.lista=!!(r&&r.ok===true&&Array.isArray(r.filas));}catch(e){COLA.lista=false;}}
  COLA.probada=true;pintarEstado();emitir();
  return COLA.lista;
}
// Este aparato no tiene la caja: lo manda y espera el resultado
// (el nombre de la persona y del aparato viaja en p_nombre: así la caja anota a quien lo hizo, no a quien la tiene)
async function colaEncargar(c,args,quien){
  const id='q'+nuevoId().slice(1)+Date.now().toString(36);
  let r;
  try{r=await rpc('pos_cola_poner',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_nombre:aparatoPos()+'|'+String(quien||'').slice(0,40),p_id:id,p_c:c,p_args:JSON.parse(JSON.stringify(args||[]))});}
  catch(e){throw new Error(e.red?'Sin internet: solo el aparato que tiene la caja puede cobrar sin conexión.':'No se pudo mandar a la caja: '+(e.message||e));}
  if(!r||r.ok===false)throw new Error(r?.motivo==='clave'?'La contraseña del POS cambió.':'No se pudo mandar a la caja.');
  if(r.estado)info={...(info||{}),...r.estado};
  const t0=Date.now();
  for(;;){
    let v=null;try{v=await rpc('pos_cola_ver',{p_suc:SUC,p_clave:CLAVE,p_ids:[id]});}catch{}
    if(v?.estado)info={...(info||{}),...v.estado};
    const fila=Array.isArray(v?.filas)?v.filas[0]:null;
    if(fila&&fila.estado==='hecho'){latidoPronto();return fila.res;}
    if(fila&&fila.estado==='error')throw new Error(fila.res?.error||'La caja no pudo hacerlo.');
    if(dueno){await colaProcesar();await dormir(150);continue;}       // la caja pasó a este aparato: lo hace él
    if(sinDueno(info)&&Date.now()-t0>1200){await tomarSolo();continue;}
    if(Date.now()-t0>45000){latidoPronto();return {pendiente:true,id};} // queda en la fila: se anota apenas haya caja
    await dormir(250);
  }
}
// un aparato con la versión de antes no manda el nombre: se usa el que venga en la orden
const quienDeFila=fl=>{const x=Array.isArray(fl.args)&&fl.args[0]||{};return String(x.vendedor||x.usuario||'');};
// Este aparato tiene la caja: hace lo que está en la fila
async function colaProcesar(){
  if(!dueno||!COLA.lista||COLA.procesando||muerto||!POS)return;
  COLA.procesando=true;
  try{
    let r;try{r=await rpc('pos_cola_pendientes',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP});}catch(e){offline=!!e.red||offline;return;}
    if(r?.ok===false){if(r.motivo==='otro_dueno'){info=r.estado||info;await perderCaja('otro_dueno');}return;}
    if(r?.estado)info={...(info||{}),...r.estado};
    const filas=Array.isArray(r?.filas)?r.filas:[];
    if(!filas.length)return;
    const hechos=[];let fechas=new Set();
    for(const fl of filas){
      const ya=POS.prepare('SELECT estado,res FROM pos_cola_hecho WHERE id=?').get([fl.id]);
      if(ya){let res=null;try{res=JSON.parse(ya.res||'null');}catch{}hechos.push({id:fl.id,estado:ya.estado,res});continue;}
      let estado='hecho',res=null;
      try{
        if(NO_COLA.has(fl.c)||!ESCRIBE.has(fl.c)||!HANDLERS[fl.c])throw new Error('Eso solo se hace en el aparato que tiene la caja.');
        const [ap,...qn]=String(fl.nombre||'').split('|');
        res=await hacerYAnotar(fl.c,Array.isArray(fl.args)?fl.args:[],{quien:qn.join('|')||quienDeFila(fl),ap:qn.length?ap:''});
        if(/^ventas:|^fiados:/.test(fl.c))fechas.add(res?.fecha?String(res.fecha).slice(0,10):posFechaISO());
        if(window.PosDia){
          try{
            window.PosDia.cambio(fl.c,Array.isArray(fl.args)?fl.args:[],res);
            // Publicar el resumen en paralelo con la subida de la base: el
            // Control no tiene que esperar a que termine el respaldo grande.
            const p=window.PosDia.enviar&&window.PosDia.enviar();
            if(p&&p.catch)p.catch(e=>console.warn('[pos] publicar fila',e));
          }catch(e){console.warn('[pos] resumen de fila',e);}
        }
      }catch(e){estado='error';res={error:String(e?.message||e)};}
      POS.prepare('INSERT OR REPLACE INTO pos_cola_hecho (id,c,estado,res,disp) VALUES (?,?,?,?,?)').run([fl.id,fl.c,estado,JSON.stringify(res??null),fl.disp||'']);
      hechos.push({id:fl.id,estado,res});
    }
    const ok=await asegurarSubida(15000);
    if(!ok)return; // se intenta otra vez en la próxima vuelta (no se repite: quedó en pos_cola_hecho)
    for(const h of hechos){try{await rpc('pos_cola_listo',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_id:h.id,p_estado:h.estado,p_res:h.res??null});}catch{}}
    fechas.forEach(fe=>posPublicarResumen(fe));
    try{const p=window.PosDia&&window.PosDia.enviar&&window.PosDia.enviar();if(p&&p.catch)p.catch(e=>console.warn('[pos] publicar fila',e));}catch(e){}
    emitirCambio('cola');
  }catch(e){console.warn('[pos] fila de la caja',e);}
  finally{COLA.procesando=false;}
}
// Sube ya lo que falta (espera si ya se está subiendo)
async function asegurarSubida(ms){
  const fin=Date.now()+(ms||8000);
  while(Date.now()<fin){
    if(!sucio)return true;
    if(!dueno||muerto)return false;
    if(subiendo){await dormir(120);continue;}
    const ok=await subir();
    if(ok&&!sucio)return true;
    if(!dueno)return false;
    await dormir(400);
  }
  return !sucio;
}
// Nadie tiene la caja (o el que la tenía no responde): este aparato la toma solo
async function tomarSolo(){
  if(dueno||!supa||muerto)return dueno;
  let t;try{t=await rpc('pos_tomar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_nombre:NOMBRE});}catch{return false;}
  if(!t||t.ok===false||t.dueno!==DISP)return false;
  info=t;
  if(+t.version>version&&!(await refrescarBase(t,true)))return false;
  dueno=true;soloLectura=false;nuevos=false;LS.set('pos_dueno_'+SUC,true);
  aviso('💳 La caja de '+zona(SUC)+' pasó a este aparato (el otro no respondía).');
  dejarComoNueva(false).catch(()=>{});
  try{window.PosDia&&window.PosDia.alIniciar();}catch(e){}
  pintarEstado();emitir();
  return true;
}
// Trae la copia nueva de la nube sin recargar la página (para el que no tiene la caja)
async function refrescarBase(r,forzar){
  if(COLA.refrescando||!POS||!r||!(+r.version>version))return false;
  if(dueno&&!forzar)return false;
  if(sucio){if(!forzar)return false;await guardarConflicto({bytes:POS.exportar(),version},'antes de traer la copia nueva');}
  COLA.refrescando=true;
  try{
    const bytes=await bajar(+r.version,+r.partes||+(info&&info.version===r.version&&info.partes)||1,true);
    BYTES=bytes;iniciando=true;await POS.initDB();iniciando=false;
    version=+r.version;sucio=false;nuevos=false;
    await guardarLocal();
    pintarEstado();emitirCambio('nube');
    return true;
  }catch(e){iniciando=false;console.warn('[pos] no se pudo traer la copia nueva',e);return false;}
  finally{COLA.refrescando=false;}
}
let tPronto=0;
function latidoPronto(){clearTimeout(tPronto);tPronto=setTimeout(latido,250);}
// La cola compartida se revisa dos veces por segundo. Así una venta hecha en
// el celular llega al aparato que tiene la caja y al Control en menos de 1 s
// en condiciones normales; Realtime sigue siendo el camino inmediato.
function colaVuelta(){
  if(muerto||!POS||!SUC)return;
  if(dueno){colaProcesar();return;}
  if(document.visibilityState!=='visible')return;
  if(Date.now()-COLA.ultimoLatido<900)return;
  COLA.ultimoLatido=Date.now();latido();
}
window.POSWEB.colaProcesar=()=>colaProcesar();

// ══════════════ «No hay» y devolver con PIN: la MISMA regla en los dos POS (dueño, 24 dic 2026) ══════════════
// «Que sean igual: si no hay no hay, que se bloquee… y pidelo en ambos» (el PIN al devolver).
// REGLA: un producto no se vende si está en «No hay» en ESTA tienda (AramoNube.noHay: la misma lista de La Feria, Pedidos e Inventario).
//   · En kilos, unidades o cajas da igual: se bloquea el producto. Un artículo suelto (sin producto) nunca se bloquea.
//   · Lo que ya está en la cuenta, un pedido de La Feria ya pesado y una venta que viene en la fila se cobran: el cliente ya lo tiene en la mano.
//   · Donde sale el bloqueo sale «Sí hay»: un toque y se sigue vendiendo. Nadie se queda sin poder cobrar.
// Las existencias en 0 ya no bloquean solas (la compu lo hacía y el celular no): el Cierre de compras no las suma y los productos entran en 0,
// así que casi todo salía «Agotado». Si alguien SÍ las lleva (anotó mercadería de ese producto en los últimos 7 días), al llegar a 0 se pone
// solo en «No hay», y al anotar que entró más, vuelve solo.
const nhNube=()=>window.AramoNube&&window.AramoNube.noHay||null;
const nhX=p=>({id:p.catalogo_id||'',n:p.nombre});
const nhEs=p=>{const N=nhNube();return !!(N&&SUC&&p&&p.id&&N.es(SUC,nhX(p)));};
function nhMarcar(p,no,o){
  if(!p||!SUC||!nhNube())return null;
  return window.Calma&&window.Calma.noHay?window.Calma.noHay(SUC,nhX(p),!!no,o):nhNube().marcar(SUC,nhX(p),!!no);
}
const nhBuscar=nombre=>POS?POS.prepare('SELECT id,nombre,catalogo_id,stock FROM productos WHERE activo=1 AND TRIM(nombre)=? ORDER BY id').get([String(nombre||'').trim()])||null:null;
window.POSWEB.noHay={es:nhEs,marcar:nhMarcar,buscar:nhBuscar,tienda:()=>SUC};
// La pantalla de vender de la compu (compilada: no se toca) bloquea con `stock<=0`. Aquí se le presenta cada producto con esa misma llave:
// 0 si está en «No hay»; si no, sus existencias, o «sin contar» cuando no se llevan. Es solo lo que VE esa pantalla: lo guardado no cambia,
// y en Inventario del POS salen las existencias de verdad.
const SIN_CONTAR={valueOf:()=>1e9,toString:()=>''};
const nhVendiendo=()=>!document.getElementById('cb')&&/^#?\/?$/.test(location.hash);
function nhPresentar(p){
  const real=+p.stock||0,escondido=p.origen==='catalogo'&&!(real>0),q={...p};let mira=false;
  // los que ARAMO agregó y la tienda no ha usado no salen en los cuadritos (se encuentran buscando), igual que antes: esa pantalla lo decide
  // preguntando `origen==="catalogo"&&stock<=0`, y solo a esa pregunta se le contesta 0
  delete q.origen;Object.defineProperty(q,'origen',{get(){mira=escondido;return escondido?'catalogo':'';}});
  Object.defineProperty(q,'stock',{enumerable:true,get(){if(mira){mira=false;return 0;}return nhEs(p)?0:real>0?real:SIN_CONTAR;}});
  return q;
}
// Existencias que alguien lleva de verdad: qué productos (y cuándo se anotaron) y cuáles puso en «No hay» la cuenta
const NH_CLAVE='nohay_cuenta',NH_DIAS=7,NH_CUENTA=['ventas:crear','ventas:anular','ventas:devolver_item','inventario:entrada','inventario:ajustar','productos:actualizar','productos:ajustar_stock','productos:crear','productos:crear_lote'];
function nhCuentaLeer(){try{const r=POS.prepare('SELECT valor FROM configuracion WHERE clave=?').get([NH_CLAVE]),o=JSON.parse(r&&r.valor||'{}');return{c:o.c||{},a:o.a||{}};}catch{return{c:{},a:{}};}}
const nhFoto=()=>new Map(POS.prepare('SELECT id,nombre,catalogo_id,stock FROM productos WHERE activo=1').all().map(p=>[p.id,p]));
function nhCuadrar(c,antes){
  const K=nhCuentaLeer(),vence=posFechaISO(Date.now()-NH_DIAS*864e5),era=JSON.stringify(K),se=[],hay=[];
  Object.keys(K.c).forEach(i=>{if(K.c[i]<vence)delete K.c[i];});
  nhFoto().forEach((p,id)=>{
    const x=antes.get(id),a=x?+x.stock||0:0,b=+p.stock||0;if(a===b)return;
    if(c==='ventas:crear'){if(a>0&&b<=0&&K.c[id]&&!nhEs(p)){se.push(p);K.a[id]=1;}return;}
    if(c==='ventas:anular'||c==='ventas:devolver_item'){if(b>0&&K.a[id]){delete K.a[id];if(nhEs(p))hay.push(p);}return;}
    const contaba=K.c[id];   // cambiarle el precio y dejar las existencias en 0 no es decir que se acabó, si nadie las llevaba
    if(b>0)K.c[id]=posFechaISO();else delete K.c[id];
    delete K.a[id];
    if((b>0||(c==='inventario:entrada'&&b>a))&&nhEs(p))hay.push(p);else if(a>0&&b<=0&&(contaba||c!=='productos:actualizar')&&!nhEs(p))se.push(p);
  });
  if(JSON.stringify(K)!==era){POS.prepare('INSERT OR REPLACE INTO configuracion (clave, valor) VALUES (?, ?)').run([NH_CLAVE,JSON.stringify(K)]);marcarCambio();}
  const N=nhNube();if(!N||!(se.length||hay.length))return;
  se.forEach(p=>N.marcar(SUC,nhX(p),true));hay.forEach(p=>N.marcar(SUC,nhX(p),false));
  const n=L=>L.slice(0,3).map(p=>p.nombre).join(', ')+(L.length>3?' y '+(L.length-3)+' más':'');
  if(window.Calma&&window.Calma.avisar)window.Calma.avisar(se.length?'Se acabó '+n(se)+': no hay en '+zona(SUC):n(hay)+': sí hay en '+zona(SUC),{ms:9000,fn(){se.forEach(p=>N.marcar(SUC,nhX(p),false));hay.forEach(p=>N.marcar(SUC,nhX(p),true));}});
}
function envolverNoHay(){
  const listar=HANDLERS['productos:listar'];
  HANDLERS['productos:listar']=(...a)=>{const L=listar(...a);return nhVendiendo()?L.map(nhPresentar):L;};
  NH_CUENTA.forEach(c=>{const f=HANDLERS[c];if(!f)return;
    HANDLERS[c]=(...a)=>{let antes=null;try{antes=nhFoto();}catch(e){}const r=f(...a);try{if(antes)nhCuadrar(c,antes);}catch(e){console.warn('[pos] no hay',e);}return r;};});
  // lo que se marcó en otro aparato (o en La Feria, Pedidos o Inventario) se ve aquí de una
  const N=window.AramoNube;if(!N||!N.noHay||envolverNoHay.oye)return;envolverNoHay.oye=true;
  let era=N.noHay.lista(SUC).sort().join();
  N.on(t=>{if(t!=='tienda'||!SUC)return;const es=N.noHay.lista(SUC).sort().join();if(es===era)return;era=es;
    try{window.dispatchEvent(new CustomEvent('pos-nohay'));}catch{}try{window.posRecargarProductos&&window.posRecargarProductos();}catch{}});
}
// Devolver un artículo pide SIEMPRE el PIN de un administrador, en los dos POS y lo cobre quien lo cobre. La pregunta la hace este puente, no
// la pantalla: la de la compu solo confirma, y aun así sin PIN no se devuelve nada. El motor tampoco lo hace sin saber quién autorizó.
async function autorizarDevolucion(venta,item){
  let quien='',it=null;try{it=POS.prepare('SELECT nombre FROM venta_items WHERE id=? AND venta_id=?').get([item,venta]);}catch(e){}
  await (window.posPedirPin||pinCompu)({titulo:'Devolver '+(it&&it.nombre||'este artículo'),sub:'PIN de administrador para autorizar la devolución.',
    verificar:async pin=>{const r=await HANDLERS['cajeros:verificarAdmin']({sender:null},String(pin||''));if(r&&r.ok){quien=r.nombre||'Administrador';return r;}return null;}});
  return quien?{ok:true,nombre:quien}:{ok:false,cancelado:true,error:'Hace falta el PIN de administrador para devolver.'};
}
// Anular una salida de efectivo pide el PIN de un administrador, como las otras anulaciones
async function autorizarAnularSalida(id){
  let quien='',m=null;try{m=POS.prepare('SELECT monto,motivo FROM caja_efectivo WHERE id=?').get([id]);}catch(e){}
  await (window.posPedirPin||pinCompu)({titulo:'Anular la salida'+(m?' de ₡'+Math.round(+m.monto||0).toLocaleString('es-CR'):''),sub:'PIN de administrador para anularla.',boton:'Anular',
    verificar:async pin=>{const r=await HANDLERS['cajeros:verificarAdmin']({sender:null},String(pin||''));if(r&&r.ok){quien=r.nombre||'Administrador';return r;}return null;}});
  return quien?{ok:true,nombre:quien}:{ok:false,cancelado:true,error:'Hace falta el PIN de administrador para anular.'};
}
function envolverDevolucion(){
  const dev=HANDLERS['ventas:devolver_item'];
  HANDLERS['ventas:devolver_item']=(ev,venta,item,aut)=>aut&&aut.autorizo?dev(ev,venta,item,aut):{ok:false,error:'Hace falta el PIN de administrador para devolver.'};
}
// El cuadro del PIN en la compu (el celular pone el suyo, con teclado grande, en window.posPedirPin)
function pinCompu(o){
  return new Promise(fin=>{
    const v=document.createElement('div');v.className='pw-pin';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label',o.titulo);
    v.innerHTML=`<form class="pw-pin-c" autocomplete="off"><h2>${esc(o.titulo)}</h2><p id="pwPinS">${esc(o.sub)}</p><input id="pwPin" type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN de administrador" aria-describedby="pwPinS"><div><button type="button">Cancelar</button><button type="submit">${esc(o.boton||'Devolver')}</button></div></form>`;
    document.body.appendChild(v);
    const i=v.querySelector('input'),s=v.querySelector('p');let ocupado=false;
    const cerrar=r=>{v.remove();fin(r);};
    const probar=async()=>{
      if(ocupado||!/^\d{4}$/.test(i.value))return;ocupado=true;
      let r=null;try{r=await o.verificar(i.value);}catch(e){}ocupado=false;
      if(r)return cerrar(r);
      i.value='';s.textContent='Ese PIN no es de un administrador. Probá otra vez.';s.classList.add('mal');i.focus();
    };
    i.addEventListener('input',()=>{i.value=i.value.replace(/\D/g,'');probar();});
    v.querySelector('form').addEventListener('submit',e=>{e.preventDefault();probar();});
    v.querySelector('button').addEventListener('click',()=>cerrar(null));
    v.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')cerrar(null);});
    i.focus();setTimeout(()=>i.focus(),60);
  });
}

// ── Lo que en Windows usaba disco, impresora y ventanas ──
function fechaNombre(iso){const d=new Date(iso||Date.now()),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}_${p(d.getHours())}${p(d.getMinutes())}`;}
function sobreescribir(){
  // quien ya entró a ARAMO sale de primero en la lista y no vuelve a poner su clave; los demás siguen con su PIN
  const listar=HANDLERS['cajeros:listar'],verificar=HANDLERS['cajeros:verificarPin'];
  HANDLERS['cajeros:listar']=(...a)=>{const L=listar(...a),p=personaPos();return p?[p,...L.filter(c=>c.id!==p.id)]:L;};
  // Una promoción con fechas vale solo esos días, también en el POS computadora (el celular ya lo hacía: la compu cobraba con las vencidas).
  // En la pantalla «Promociones» se ven todas como están.
  const promos=HANDLERS['promociones:listar'];
  HANDLERS['promociones:listar']=(...a)=>{
    const L=promos(...a);if(/^#\/promociones/.test(location.hash))return L;
    const h=posFechaISO(),dia=x=>String(x||'').slice(0,10);
    return L.map(p=>p.activo&&((dia(p.fecha_inicio)&&dia(p.fecha_inicio)>h)||(dia(p.fecha_fin)&&dia(p.fecha_fin)<h))?{...p,activo:0}:p);
  };
  HANDLERS['cajeros:verificarPin']=(ev,id,pin)=>{const p=personaPos();return p&&String(p.id)===String(id)?true:id===ID_SESION?false:verificar(ev,id,pin);};
  HANDLERS['app:abrir_datos']=()=>{aviso('En la web, los datos de este POS están en la nube de ARAMO (local '+zona(SUC)+').');return true;};
  HANDLERS['backup:seleccionar_carpeta']=async()=>{aviso('En la web los respaldos ya se guardan solos en la nube.');return null;};
  HANDLERS['backup:listar']=async()=>{
    try{const r=await rpc('pos_latido',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP});if(r?.ok!==false)info=r;}catch{}
    return (info?.respaldos||[]).map(x=>({nombre:`nube_${fechaNombre(x.creado)}_v${x.version}`,tamano:+x.tamano||0}));
  };
  HANDLERS['backup:ejecutar']=async()=>{
    await subir();
    const nombre=`pos_${SUC}_${fechaNombre()}.db`;
    descargar(POS.exportar(),nombre);
    if(sucio||!supa)return{ok:true,nombre:nombre+' (en este equipo; sube a la nube cuando vuelva el internet)'};
    try{const r=await rpc('pos_respaldar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP});if(r?.ok!==false)info=r;}catch(e){}
    return{ok:true,nombre:nombre+' · también en la nube'};
  };
  HANDLERS['backup:restaurar']=async(_,nombre,pin)=>{
    if(!pinAdmin(pin))return{ok:false,error:'PIN de administrador incorrecto.'};
    const m=String(nombre).match(/_v(\d+)$/);if(!m)return{ok:false,error:'Respaldo no encontrado.'};
    const v=+m[1],r=(info?.respaldos||[]).find(x=>+x.version===v);
    if(!r)return{ok:false,error:'Ese respaldo ya no está en la nube.'};
    try{
      const tam=Math.ceil(r.tamano||0);// solo informativo
      const bytes=await bajarRespaldo(v);
      await reemplazarBase(bytes,'Restaurado el respaldo del '+String(r.fecha));
      return{ok:true,tamano:tam};
    }catch(e){return{ok:false,error:'No se pudo restaurar: '+(e.message||e)};}
  };
  HANDLERS['cabys:buscar']=async(_,termino)=>{
    if(!termino||String(termino).trim().length<2)return[];
    const res=await fetch(`https://api.hacienda.go.cr/fe/cabys?q=${encodeURIComponent(String(termino).trim())}&top=10`);
    if(!res.ok)throw new Error('La búsqueda CABYS de Hacienda no respondió');
    const data=await res.json(),items=Array.isArray(data)?data:(data.cabys||data.data||[]);
    return items.map(it=>({codigo:it.codigo||'',descripcion:it.descripcion||'',impuesto:typeof it.impuesto==='object'&&it.impuesto!==null?(it.impuesto.tarifa??it.impuesto.tasa??0):(it.impuesto??0)}));
  };
  HANDLERS['tiquete:imprimir']=(_,html)=>new Promise(ok=>{
    const f=document.createElement('iframe');
    f.style.cssText='position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    f.setAttribute('sandbox','allow-same-origin allow-modals'); // el tiquete se imprime, pero sin correr scripts
    f.srcdoc=html;
    f.onload=()=>{setTimeout(()=>{try{f.contentWindow.focus();f.contentWindow.print();ok({ok:true,reason:''});}catch(e){ok({ok:false,reason:String(e.message||e)});}setTimeout(()=>f.remove(),60000);},150);};
    document.body.appendChild(f);
  });
  HANDLERS['tiquete:guardar']=async(_,texto,numero)=>{
    try{   // la misma factura en PDF que se manda por WhatsApp (dueño, 27 dic 2026)
      const f=POS.prepare('SELECT id FROM ventas WHERE numero=?').get([String(numero||'')]),v=f&&await HANDLERS['ventas:obtener'](null,f.id);
      if(v&&window.PosFactura){const F=window.PosFactura,a=F.pdf(F.datos(v,{cfg:await HANDLERS['config:obtener_todo'](null),suc:SUCS[SUC]?SUCS[SUC].zona:''}));F.guardar(a);return{ok:true,archivo:a.name};}
    }catch(e){console.warn('[factura] pdf',e);}
    const nombre=String(numero||'tiquete').replace(/[:/\\?*|"<>]/g,'-')+'.txt';
    descargar(new Blob([texto],{type:'text/plain;charset=utf-8'}),nombre);
    return{ok:true,archivo:nombre};
  };
  envolverResponsables();envolverDevolucion();envolverNoHay();   // PIN al devolver y «No hay», iguales en los dos POS
}
// La caja se muestra a nombre de quien la tiene a cargo AHORA; `abrio` guarda quién la abrió
function envolverResponsables(){
  const ver=c=>c?{...c,abrio:c.usuario,usuario:cargoDe(c)}:c;
  const act=HANDLERS['caja:actual'],res=HANDLERS['caja:resumen'],his=HANDLERS['caja:historial'],nom=HANDLERS['cajeros:porNombre'],max=HANDLERS['caja:descuentoMax'];
  HANDLERS['caja:actual']=(...a)=>ver(act(...a));
  HANDLERS['caja:historial']=(...a)=>his(...a).map(ver);
  HANDLERS['caja:resumen']=(...a)=>{const r=res(...a);return r&&r.caja?{...r,caja:ver(r.caja)}:r;};
  // La pantalla de la compu pide los permisos de «la caja»: valen los de quien entró, si tiene su cajero (antes un cajero entraba con los
  // permisos del administrador que había abierto la caja). Quien no está en la lista de cajeros queda como siempre.
  const suyo=()=>{let n='';try{n=window.posQuienHace?window.posQuienHace():'';}catch(e){}if(!n){const p=personaPos();n=p?p.nombre:'';}const c=n?POS.cajeroDe(n):null;return c&&c.id!=null?c:null;};
  HANDLERS['cajeros:porNombre']=(ev,n)=>{const p=!document.getElementById('cb')&&suyo();return p&&window.PosRegistro.igual(n,cargoDe(cajaAbierta()))?nom(ev,p.nombre):nom(ev,n);};
  HANDLERS['caja:descuentoMax']=(...a)=>{const p=suyo();return p&&cajaAbierta()?(p.rol==='administrador'?100:p.desc_max_pct??10):max(...a);};
  // Recibir la caja de otra persona: cambia quién responde por la plata. Queda anotado cuánto debía haber.
  HANDLERS['caja:relevo']=(ev,d)=>{
    const c=cajaAbierta(),a=String(d&&d.a||'').trim().slice(0,40);if(!c||!a)return{ok:false,error:'No hay caja abierta.'};
    const r=res(ev,c.id),debe=(+c.monto_apertura||0)+(+(r&&r.ventas||{}).efectivo||0),de=cargoDe(c);
    POS.prepare('UPDATE cajas SET encargado=? WHERE id=?').run([a,c.id]);
    return{ok:true,id:c.id,de,a,debe};
  };
  HANDLERS['registro:nota']=(ev,d)=>({ok:!!(d&&d.detalle)});
  HANDLERS['precios:resolver']=(ev,d)=>window.PosPrecios?window.PosPrecios.aplicarRespuesta(POS,d,ev&&ev.quien,ev&&ev.ap):{ok:false};
}
function pinAdmin(pin){
  const admins=POS.prepare(`SELECT pin_hash, pin_salt FROM cajeros WHERE rol = 'administrador' AND estado = 'activo'`).all();
  return admins.some(a=>POS.pinHash(pin,a.pin_salt)===a.pin_hash);
}
async function bajarRespaldo(v){
  // los trozos del respaldo siguen en la nube con su número de versión
  let t='';
  for(let n=0;;n++){
    const r=await rpc('pos_bajar',{p_suc:SUC,p_clave:CLAVE,p_version:v,p_n:n});
    if(!r?.ok){if(n>0&&r?.motivo==='falta')break;throw new Error(r?.motivo||'respaldo');}
    t+=r.datos;
  }
  return descomprimir(t);
}
// Reemplaza la base del local (respaldo o POS de Windows) y la sube como versión nueva
async function reemplazarBase(bytes,motivo){
  if(!dueno)throw new Error('Solo la caja activa puede reemplazar la base. Tomá la caja primero.');
  const prueba=new (await SQLp).Database(bytes);
  try{prueba.exec('SELECT COUNT(*) FROM ventas');prueba.exec('SELECT COUNT(*) FROM productos');}
  catch(e){prueba.close();throw new Error('Ese archivo no es una base del ARAMO POS.');}
  prueba.close();
  BYTES=bytes;iniciando=true;await POS.initDB();iniciando=false;
  // un respaldo de antes de dejar todo como nuevo se restaura porque alguien quiere volver a eso: no se vuelve a limpiar solo
  try{const at=localStorage.getItem('aramo_como_nueva');if(at)POS.prepare("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('como_nueva', ?)").run([at]);}catch(e){}
  sucio=true;cambios++;
  await guardarLocal();
  pintarCapa('cargando','Subiendo a la nube…');
  const ok=await subir();
  aviso((ok?'✅ ':'💾 ')+motivo+(ok?' y subido a la nube.':' · se sube cuando vuelva el internet.'));
  setTimeout(()=>location.reload(),1200);
}

// ── Entrar ──
function elegirSucursal(){
  let q=new URLSearchParams(location.search).get('suc');
  if(!q){try{const s=JSON.parse(sessionStorage.getItem('aramo_quien_sesion')||'null');if(s&&SUCS[s.k])q=s.k;}catch{}}   // sin tienda en la dirección: la de quien entró
  if(q&&SUCS[q]){try{sessionStorage.setItem('pos_suc',q);}catch{}return q;}
  try{const s=sessionStorage.getItem('pos_suc');if(s&&SUCS[s])return s;}catch{}
  const l=LS.get('aramo_local',null);if(l&&SUCS[l])return l;
  return null;
}
function crearSupa(){
  try{return window.supabase?.createClient?window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{persistSession:false,autoRefreshToken:false,storageKey:'aramo-pos-auth'}}):null;}catch{return null;}
}
// La llave del POS ya no se escribe: si este aparato tiene permiso de personal, la nube se la da (aramo-nube.js: llavePOS).
// Devuelve la llave, 'sin' (tiene permiso, pero todavía no está guardada en la nube) o null (sin permiso, sin internet o sin el archivo 6).
async function llaveDeLaNube(){
  const N=window.AramoNube;if(!N||!N.llavePOS)return null;
  const tope=(p,ms)=>Promise.race([p,new Promise(r=>setTimeout(()=>r(null),ms))]);
  try{await tope(N.conectar(),9000);if(!N.authEstado().personal)return null;return await tope(N.llavePOS(SUC),9000)||'sin';}catch{return null;}
}
// Un teléfono nuevo sin permiso: se pide desde ARAMO con un toque (calma-aparato.js) y al darlo se vuelve solo a este POS. «?clave=1» = escribirla a mano.
async function pedirPermiso(){
  if(/[?&]clave=1/.test(location.search)||!sesionAramo())return false;
  try{const r=await rpc('aramo_aparatos_listo',{});if(r!==true)return false;}catch{return false;}
  location.replace('../APP.html?permiso=1&volver='+(/cobrar\.html/.test(location.pathname)?'celular':'compu')+'&suc='+SUC);
  return true;
}
function guardarLlave(){const N=window.AramoNube;if(N&&N.llavePOS)Promise.resolve(N.conectar()).then(()=>N.llavePOS(SUC)).catch(()=>{});}
async function arrancar(){
  if(window.__aramoAEntrar)return;
  montarUI();
  SUC=elegirSucursal();
  if(!SUC)return pintarCapa('elegir');
  document.title='ARAMO POS · '+zona(SUC);
  if(!(await unaPestana()))return;
  pintarCapa('cargando','Abriendo el POS de '+zona(SUC)+'…');
  supa=crearSupa();
  SQLp=window.initSqlJs({locateFile:f=>'./sql/'+f});
  CLAVE=LS.get('pos_clave_'+SUC,null);
  const local=await idbGet(SUC);
  let r=null;
  if(CLAVE&&supa){
    try{r=await rpc('pos_entrar',{p_suc:SUC,p_clave:CLAVE});}
    catch(e){if(faltaNube(e))return pintarCapa('falta-nube');r=null;}
    if(r&&r.ok===false){
      if(r.motivo==='sin_local')return pintarCapa('falta-nube');
      const bloq=r.motivo==='bloqueado',vieja=CLAVE;
      LS.del('pos_clave_'+SUC);CLAVE=null;
      const k=bloq?null:await llaveDeLaNube();   // la contraseña del POS cambió: la nueva llega sola si otro aparato ya la usó
      if(k&&k!=='sin'&&k!==vieja){
        try{const r2=await rpc('pos_entrar',{p_suc:SUC,p_clave:k});if(r2&&r2.ok!==false){CLAVE=k;LS.set('pos_clave_'+SUC,k);try{await abrir(r2,local);}catch(e){console.error(e);pintarCapa('error',e.message||String(e));}return;}}catch{}
        LS.del('pos_clave_'+SUC);
      }
      return pedirClave(bloq?'Demasiados intentos: esperá 15 minutos.':'La contraseña cambió: escribila de nuevo.');
    }
  }else if(!CLAVE){
    if(!supa)return pintarCapa('sin-internet');
    try{await rpc('pos_entrar',{p_suc:SUC,p_clave:''});}catch(e){if(faltaNube(e))return pintarCapa('falta-nube');}
    const k=await llaveDeLaNube();
    if(k&&k!=='sin'){try{r=await rpc('pos_entrar',{p_suc:SUC,p_clave:k});}catch{r=null;}
      if(r&&r.ok!==false){CLAVE=k;LS.set('pos_clave_'+SUC,k);}else{LS.del('pos_clave_'+SUC);r=null;}}
    if(!CLAVE){if(!k&&await pedirPermiso())return;return pedirClave();}
  }
  try{await abrir(r,local);if(r)guardarLlave();}
  catch(e){console.error(e);pintarCapa('error',e.message||String(e));}
}
async function abrir(r,local){
  let bytes=null;
  if(r){
    info=r;offline=false;
    const V=+r.version||0;
    if(local&&local.sucio){
      if(+local.version===V&&(r.dueno===DISP||vencido(r))){bytes=local.bytes;version=V;sucio=true;}
      else{
        await guardarConflicto(local,'al abrir');
        alerta('⚠️ Había cambios sin subir en este equipo','Mientras tanto otro dispositivo usó la caja. Esos cambios quedaron aparte y se descargó una copia (.db). Se abre lo último de la nube.');
        bytes=V?await bajar(V,r.partes):null;version=V;sucio=false;
      }
    }else if(local&&+local.version===V&&V>0){bytes=local.bytes;version=V;}
    else if(V>0){bytes=await bajar(V,r.partes);version=V;}
    else{bytes=local?.bytes||null;version=0;sucio=true;}
    if(r.dueno===DISP||vencido(r)){
      try{const t=await rpc('pos_tomar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_nombre:NOMBRE});if(t?.ok!==false){info=t;dueno=t.dueno===DISP;}}catch{dueno=false;}
    }else dueno=false;
  }else{
    if(!local)return pintarCapa('sin-internet');
    bytes=local.bytes;version=+local.version||0;sucio=!!local.sucio;offline=true;
    dueno=!!LS.get('pos_dueno_'+SUC,false);
  }
  soloLectura=!dueno;LS.set('pos_dueno_'+SUC,dueno);
  BYTES=bytes;
  iniciando=true;
  POS=window.POS_MAIN(H);sobreescribir();
  await POS.initDB();
  iniciando=false;
  if(!bytes){sucio=true;cambios++;}
  await guardarLocal();
  iniciarDia();
  iniciarMostrador();
  try{if(!(await dejarComoNueva(true,!bytes)))await revisarReinicio(true);}catch(e){console.warn('[pos] reinicio',e);}
  pintarCapa(null);
  if(window.PosRegistro)window.PosRegistro.iniciar({POS:()=>POS,tienda:()=>zona(SUC)});
  anotarSinCerrar();
  if(!dueno)iniciarPrecios();   // el que no tiene la caja también ve «Precios que cambiaron» (el dueño de la caja, después del catálogo)
  SESION_AL_ABRIR=(sesionAramo()||{}).clave||'';
  listoRes();
  try{if(window.PosDia)window.PosDia.alIniciar();}catch(e){}
  posPublicarResumen(posFechaISO());
  montarPedidoWeb();
  if(window.PosPedidos&&!document.getElementById('cb')){try{window.PosPedidos.iniciar({boton:true,conectar:true});}catch(e){console.warn('[pos] pedidos',e);}}
  conectarCatalogo().catch(e=>console.warn('[pos] catálogo',e)).finally(avisoReinicio);
  pintarEstado();
  if(sucio&&dueno)programarSubida();
  colaProbar().then(si=>{if(!si&&!dueno&&info?.dueno)aviso('👀 La caja de '+zona(SUC)+' está abierta en '+(info.dueno_nombre||'otro dispositivo')+'. Aquí podés mirar; para cobrar, tocá el estado y «Usar la caja aquí».');});
  setInterval(latido,LATIDO);
  setInterval(colaVuelta,500);
  window.addEventListener('online',()=>{if(!supa)supa=crearSupa();latido();setTimeout(()=>revisarReinicio(false).catch(()=>{}),1500);});
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden'){guardarLocal();subir();if(window.PosDia)window.PosDia.vaciar();}else latido();});
  window.addEventListener('pagehide',()=>{guardarLocal();subir();if(window.PosDia)window.PosDia.vaciar();});
}
async function pedirClave(msg){
  pintarCapa('clave',msg||'');
  const f=document.getElementById('pwClaveF'),inp=document.getElementById('pwClave');
  setTimeout(()=>inp?.focus(),60);
  f.onsubmit=async e=>{
    e.preventDefault();
    const c=inp.value;if(!c)return;
    const b=f.querySelector('button');b.disabled=true;b.textContent='Revisando…';
    let r=null;
    try{r=await rpc('pos_entrar',{p_suc:SUC,p_clave:c});}
    catch(err){b.disabled=false;b.textContent='Entrar';
      if(faltaNube(err))return pintarCapa('falta-nube');
      document.getElementById('pwClaveMsg').textContent=err.red?'Sin internet: la primera vez necesitás conexión.':'No se pudo entrar: '+err.message;return;}
    if(r?.ok===false){
      b.disabled=false;b.textContent='Entrar';
      if(r.motivo==='sin_local')return pintarCapa('falta-nube');
      document.getElementById('pwClaveMsg').textContent=r.motivo==='bloqueado'?'Demasiados intentos: esperá 15 minutos.':'Contraseña incorrecta.';
      inp.select();return;
    }
    CLAVE=c;LS.set('pos_clave_'+SUC,c);
    pintarCapa('cargando','Abriendo el POS de '+zona(SUC)+'…');
    try{await abrir(r,await idbGet(SUC));guardarLlave();}catch(err){console.error(err);pintarCapa('error',err.message||String(err));}
  };
}
// Volver con «atrás» a esta página ya abierta, con otra persona adentro: se abre de nuevo a nombre de quien entró
let SESION_AL_ABRIR=null;
window.addEventListener('pageshow',e=>{if(e.persisted&&SESION_AL_ABRIR!==null&&((sesionAramo()||{}).clave||'')!==SESION_AL_ABRIR)location.reload();});
// Una sola pestaña del POS por local en este dispositivo
let canal=null;
function unaPestana(){
  return new Promise(ok=>{
    if(!('BroadcastChannel' in window))return ok(true);
    canal=new BroadcastChannel('aramo-pos-'+SUC);
    let otra=false;
    canal.onmessage=e=>{
      if(e.data==='hola'&&!muerto)canal.postMessage('aqui');
      if(e.data==='aqui')otra=true;
      if(e.data==='cedeme'&&!muerto){
        muerto=true;
        Promise.resolve(subir()).then(guardarLocal).finally(()=>{canal.postMessage('cedido');pintarCapa('otra-pestana-cerrada');});
      }
    };
    canal.postMessage('hola');
    setTimeout(()=>{
      if(!otra)return ok(true);
      pintarCapa('otra-pestana');
      document.getElementById('pwAquiIgual').onclick=()=>{
        pintarCapa('cargando','Pasando el POS a esta pestaña…');
        const fin=()=>{canal.removeEventListener('message',esp);ok(true);};
        const esp=e=>{if(e.data==='cedido')fin();};
        canal.addEventListener('message',esp);canal.postMessage('cedeme');setTimeout(fin,15000);
      };
    },350);
  });
}

// ── Salir al menú de ARAMO ──
// Volver al menú no cierra el turno (es como cambiar de app): guarda, sube, suelta la caja y va a ARAMO.
// El turno se cierra cuando quieran desde 💰 Caja del POS.
function salir(){salirYa();}
async function salirYa(){
  pintarCapa('cargando','Guardando el POS de '+(SUC?zona(SUC):'ARAMO')+'…');
  try{
    if(POS)await guardarLocal();
    if(sucio&&dueno)await Promise.race([subir(),new Promise(r=>setTimeout(r,15000))]);
    if(dueno&&!sucio&&supa)await Promise.race([rpc('pos_soltar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP}),new Promise(r=>setTimeout(r,4000))]).catch(()=>{});
  }catch{}
  // si el POS se abrió desde el menú en otra pestaña, se cierra y vuelve a esa
  try{if(window.opener&&!window.opener.closed&&window.opener.location.origin===location.origin){window.opener.focus();window.close();}}catch{}
  setTimeout(()=>{location.href='../APP.html';},250);
}
async function usarAqui(){
  pintarCapa('cargando','Tomando la caja de '+zona(SUC)+'…');
  try{
    const r=await rpc('pos_tomar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_nombre:NOMBRE});
    if(r?.ok===false)throw new Error(r.motivo);
    LS.set('pos_dueno_'+SUC,true);
    location.reload();
  }catch(e){pintarCapa(null);aviso('No se pudo tomar la caja: '+(e.red?'sin internet':e.message));}
}
function importarWindows(){
  if(!dueno){aviso('Primero tomá la caja en este dispositivo.');return;}
  const inp=document.createElement('input');inp.type='file';inp.accept='.db,.sqlite,application/octet-stream';
  inp.onchange=async()=>{
    const f=inp.files?.[0];if(!f)return;
    const ok=confirm(`¿Reemplazar el POS de ${nomSuc(SUC)} en la nube por «${f.name}»?\n\nTodo lo de este POS web se cambia por lo que tiene ese archivo (productos, ventas, cajas, cajeros…). Lo de ahora queda en el respaldo del día.`);
    if(!ok)return;
    try{pintarCapa('cargando','Leyendo '+f.name+'…');await reemplazarBase(new Uint8Array(await f.arrayBuffer()),'Importado «'+f.name+'»');}
    catch(e){pintarCapa(null);alerta('No se pudo importar',e.message||String(e));}
  };
  inp.click();
}

// ══════════════ Pantallas propias (entrar, estado y menú) ══════════════
function montarUI(){
  if(document.getElementById('pwCapa'))return;
  const capa=document.createElement('div');capa.id='pwCapa';capa.className='pw-capa';document.body.appendChild(capa);
  const pill=document.createElement('button');pill.type='button';pill.id='pwPill';pill.className='pw-pill';pill.hidden=true;document.body.appendChild(pill);
  const menu=document.createElement('div');menu.id='pwMenu';menu.className='pw-menu';menu.hidden=true;document.body.appendChild(menu);
  const t=document.createElement('div');t.id='pwToast';t.className='pw-toast';t.setAttribute('role','status');document.body.appendChild(t);
  pill.addEventListener('click',e=>{e.stopPropagation();pintarMenu();menu.hidden=!menu.hidden;});
  document.addEventListener('click',e=>{if(!menu.hidden&&!menu.contains(e.target))menu.hidden=true;});
  menu.addEventListener('click',e=>{
    const b=e.target.closest('[data-pw]');if(!b)return;menu.hidden=true;
    const a=b.dataset.pw;
    if(a==='salir')salir();
    if(a==='usar')usarAqui();
    if(a==='actualizar')location.reload();
    if(a==='subir'){subir().then(ok=>aviso(ok?'☁️ Todo subido a la nube':'Sin conexión: se sube apenas vuelva el internet'));}
    if(a==='importar')importarWindows();
    if(a==='copia'&&POS)descargar(POS.exportar(),`pos_${SUC}_${fechaNombre()}.db`);
    if(a==='nombre'){const n=prompt('Nombre de este dispositivo (así lo ven los demás):',NOMBRE);if(n&&n.trim()){NOMBRE=n.trim().slice(0,40);LS.set('pos_disp_nombre',NOMBRE);if(dueno)rpc('pos_tomar',{p_suc:SUC,p_clave:CLAVE,p_disp:DISP,p_nombre:NOMBRE}).then(r=>{if(r?.ok!==false)info=r;pintarEstado();}).catch(()=>{});aviso('Listo: «'+NOMBRE+'»');}}
    if(a==='olvidar'){if(confirm('¿Cerrar la sesión del POS de '+zona(SUC)+' en este dispositivo? Te va a pedir la contraseña otra vez.')){LS.del('pos_clave_'+SUC);salirYa();}}
  });
}
function pintarCapa(tipo,msg){
  const c=document.getElementById('pwCapa');if(!c)return;
  if(!tipo){c.hidden=true;c.innerHTML='';return;}
  c.hidden=false;
  const cab=`<div class="pw-logo">🧾</div><h1>ARAMO POS${SUC?` <span>${esc(zona(SUC))}</span>`:''}</h1>`;
  const volver='<a class="pw-link" href="../APP.html">‹ Volver al menú de ARAMO</a>';
  const html={
    cargando:`${cab}<div class="pw-spin"></div><p>${esc(msg||'Cargando…')}</p>`,
    elegir:`${cab}<p>¿De cuál local es este POS?</p><div class="pw-sucs">${Object.entries(SUCS).map(([k,s])=>`<a class="pw-btn" href="?suc=${k}">📍 ${esc(s.zona)}<small>Tienda ${esc(s.n)}</small></a>`).join('')}</div>${volver}`,
    clave:`${cab}<form id="pwClaveF" class="pw-form" autocomplete="off"><label>Contraseña del POS de ${esc(nomSuc(SUC))}<input id="pwClave" type="password" autocomplete="current-password" enterkeyhint="go"></label><button class="pw-btn" type="submit">Entrar</button><p id="pwClaveMsg" class="pw-err">${esc(msg||'')}</p></form><p class="pw-nota">Se escribe una sola vez. Después este aparato entra solo.</p>${volver}`,
    'falta-nube':`${cab}<p><b>Falta preparar la nube del POS.</b></p><p class="pw-nota">En Supabase → SQL Editor, pegá el archivo <b>supabase-pos.sql</b> (con tus contraseñas) y dale Run. Después recargá esta página.</p><button class="pw-btn" onclick="location.reload()">Ya lo hice · Recargar</button>${/Windows/.test(navigator.userAgent)?'<a class="pw-link" href="aramo-pos://abrir">🖥️ Mientras tanto: abrir el POS de Windows</a><br>':''}${volver}`,
    'sin-internet':`${cab}<p><b>Sin internet.</b></p><p class="pw-nota">La primera vez que abrís el POS de un local en este dispositivo necesitás conexión. Después funciona aunque se caiga el internet.</p><button class="pw-btn" onclick="location.reload()">Reintentar</button>${volver}`,
    'otra-pestana':`${cab}<p><b>El POS ya está abierto en otra pestaña de este equipo.</b></p><p class="pw-nota">Para no cobrar dos veces, solo una pestaña puede tener la caja.</p><button class="pw-btn" id="pwAquiIgual">Usar esta pestaña</button>${volver}`,
    'otra-pestana-cerrada':`${cab}<p><b>El POS se pasó a otra pestaña.</b></p><p class="pw-nota">Todo quedó guardado. Podés cerrar esta.</p>${volver}`,
    error:`${cab}<p><b>No se pudo abrir el POS.</b></p><p class="pw-nota">${esc(msg||'')}</p><button class="pw-btn" onclick="location.reload()">Reintentar</button>${volver}`,
  }[tipo]||'';
  c.innerHTML=`<div class="pw-caja">${html}</div>`;
}
function pintarEstado(){
  const p=document.getElementById('pwPill');if(!p||!SUC||!POS)return;
  p.hidden=false;
  const [cls,ico,txt]=muerto?['mal','✖️','Cerrado']:soloLectura&&COLA.lista?['ok','🔗','Cobrando junto con '+(info?.dueno_nombre||'la caja')]:soloLectura?['lee','👀','Solo lectura']:offline?['off','📴','Sin internet · guardado aquí']:subiendo?['sube','⏳','Guardando…']:sucio?['sube','⏳','Por subir']:['ok','☁️','Guardado'];
  p.className='pw-pill '+cls+(nuevos?' nuevo':'');
  p.title=zona(SUC)+' · '+txt;
  p.innerHTML=`<b>${esc(zona(SUC))}</b><i>${ico}</i><span>${txt}</span>${nuevos?'<em>🔄 Hay datos nuevos</em>':''}`;
  if(!document.getElementById('pwMenu').hidden)pintarMenu();
}
function pintarMenu(){
  const m=document.getElementById('pwMenu');
  const d=info?.dueno&&info.dueno!==DISP?info.dueno_nombre||'otro dispositivo':null;
  m.innerHTML=`<p class="pw-m-t">🧾 POS de ${esc(nomSuc(SUC))}</p>
    <p class="pw-m-s">${dueno?`💳 La caja está en <b>este dispositivo</b> (${esc(NOMBRE)}).`:`👀 Solo lectura.${d?` La caja está en <b>${esc(d)}</b>.`:''}`}<br>${offline?'📴 Sin internet: todo queda guardado aquí y sube al volver.':sucio?'⏳ Hay cambios por subir.':'☁️ Todo está en la nube.'}${version?` · versión ${version}`:''}</p>
    ${nuevos?'<button type="button" data-pw="actualizar">🔄 Ver los datos nuevos</button>':''}
    ${!dueno?'<button type="button" data-pw="usar">💳 Usar la caja aquí</button>':''}
    ${dueno&&sucio?'<button type="button" data-pw="subir">☁️ Subir ahora</button>':''}
    <button type="button" data-pw="copia">💾 Descargar copia (.db)</button>
    ${dueno?'<button type="button" data-pw="importar">📥 Traer datos del POS de Windows</button>':''}
    <button type="button" data-pw="nombre">✏️ Nombre de este dispositivo</button>
    <button type="button" data-pw="olvidar">🔒 Cerrar sesión del local</button>
    <button type="button" data-pw="salir" class="pw-m-salir">⌂ Volver al menú de ARAMO</button>`;
}
// ── Pedidos de La Feria en el POS ──
// "Abrir este pedido en POS" (Mostrador) lo monta como un tiquete del POS con el nombre del cliente.
// "Guardar y volver al Mostrador" devuelve la cotización (aramo_pos_cotizacion_<id>) y cierra esta pestaña;
// el tiquete queda montado (aramo_pos_feria_<tienda>) para cobrarlo con F12 cuando el cliente confirme.
// Al cobrarlo, la venta lleva el nombre del cliente y el Mostrador ve el número (aramo_pos_venta_<id>).
const feriaClave=()=>'aramo_pos_feria_'+SUC;
const sinCanasta=s=>String(s||'').replace(/^🧺\s*/,'');
function feriaPendientes(){return (LS.get(feriaClave(),[])||[]).filter(x=>x&&x.id&&Date.now()-(+x.t||0)<4*864e5);}
function feriaGuardar(L){LS.set(feriaClave(),L.slice(-20));}
function feriaProducto(it){
  const cat=window.ARAMO_CAT;let cid='';
  try{const c=cat&&cat.deFeria?cat.deFeria(it.k):null;cid=c?c.id:(cat?cat.idDe(it.n):'');}catch(e){}
  const q=(sql,arg)=>{try{return POS.prepare(sql).get([arg])||null;}catch(e){return null;}};
  const campos=c=>`SELECT id,nombre,unidad,precio,tasa_impuesto${c?',cabys_codigo':''} FROM productos WHERE activo=1 AND `;
  const buscar=c=>(cid&&q(campos(c)+'catalogo_id=? LIMIT 1',cid))||q(campos(c)+'lower(nombre)=lower(?) LIMIT 1',String(it.n||''));
  return buscar(true)||buscar(false);
}
function feriaLineas(d){
  return (d.items||[]).filter(it=>it&&it.estado!=='nohay').map(it=>{
    // si el POS lo vende en otra unidad (kilo contra unidad), va como línea suelta con la unidad y el precio del pedido
    let pr=feriaProducto(it);const cant=(it.qr!=null&&it.qr!=='')?+it.qr:+it.q||0;
    if(pr&&((pr.unidad==='kg')!==(it.u==='kg')))pr=null;
    return{k:it.k,pid:pr?pr.id:null,nombre:pr?pr.nombre:it.n,precio:+it.p>0?+it.p:+it.pr>0?+it.pr:(pr?+pr.precio||0:0),cantidad:cant,
      unidad:pr?pr.unidad:(it.u==='kg'?'kg':'unidad'),tasa:pr?+pr.tasa_impuesto||0:0,cabys:(pr&&pr.cabys_codigo)||it.cabys||''};
  });
}
// El envío y el premio de hojas del pedido también van en el tiquete (24 dic 2026): antes la compu cobraba solo los productos y le
// quedaba distinto al celular, a Pedidos y a lo que ve el cliente. El premio se guarda como descuento de la venta, igual que en el celular.
const FE='__envio',FPR='__premio',PREMIO='Premio de hojas',feriaExtra=k=>k===FE||k===FPR;
const feriaCostoEnvio=o=>Math.round(+(o&&o.retiro&&o.retiro.envio&&o.retiro.envio.costo)||0);
const feriaValorPremio=o=>Math.round(+(o&&o.premio&&o.premio.valor)||0);
const feriaLineaEnvio=c=>({k:FE,pid:null,nombre:'Envío',precio:c,cantidad:1,unidad:'unidad',tasa:0,cabys:''});
const feriaLineaPremio=v=>({k:FPR,pid:null,nombre:PREMIO,precio:-v,cantidad:1,unidad:'unidad',tasa:0,cabys:''});
function feriaCuenta(d){
  const L=feriaLineas(d),e=feriaCostoEnvio(d),v=feriaValorPremio(d);
  if(e>0)L.push(feriaLineaEnvio(e));if(v>0)L.push(feriaLineaPremio(v));
  return L;
}
const feriaDe=datos=>{const m=/^La Feria (\S+)/.exec(String(datos&&datos.notas||'')),n=NUBE();return m&&!datos.origen_id&&n&&window.posTiquetes?(n.lista()||[]).find(x=>x&&x.ref===n.codigo(m[1])&&window.posTiquetes.tiene(x.id))||null:null;};
// Al cobrar un pedido, su tiquete queda vacío pero sigue diciendo de quién era: la venta del siguiente cliente en ese tiquete salía
// como «ese pedido ya se cobró» y no se guardaba. Lo que ya se cobró aquí se suelta: la que sigue es una venta corriente.
function feriaSoltar(v){
  const m=/^La Feria (.+)$/.exec(String(v.notas||''));
  return m&&!v.origen_id&&[...FP.hechos.values()].includes(m[1])?{...v,notas:''}:v;
}
function feriaVenta(v){
  if(!/^La Feria /.test(String(v.notas||''))||v.origen_id)return v;
  const o=feriaDe(v),tel=String(o&&o.cliente&&o.cliente.tel||'').replace(/\D/g,'').slice(-8),r={...v};
  if(!r.cliente_tel&&tel.length===8)r.cliente_tel=tel;
  const P=(r.items||[]).filter(i=>!i.producto_id&&i.nombre===PREMIO&&+i.precio_unitario<0);
  if(P.length){
    const quita=P.reduce((t,i)=>t-(+i.subtotal||0),0),bruto=P.reduce((t,i)=>t-i.precio_unitario*(+i.cantidad||0),0);
    r.items=r.items.filter(i=>!P.includes(i));r.subtotal=(+r.subtotal||0)+bruto;r.descuento_total=Math.max(0,r.subtotal-(+r.total||0));r.desc_global_monto=(+r.desc_global_monto||0)+quita;
  }
  return r;
}
function feriaMontarPendientes(){
  if(!window.posTiquetes)return 0;let n=0;
  feriaPendientes().forEach(p=>{if(!window.posTiquetes.tiene(p.id)){window.posTiquetes.montar({id:p.id,ref:p.ref,nombre:p.nombre,lineas:p.lineas});n++;}});
  return n;
}
function montarPedidoWeb(){
  const id=new URLSearchParams(location.search).get('encargo'),d=LS.get('aramo_pos_encargo',null);
  let vueltas=0;
  const listo=()=>{
    if(!window.posTiquetes){setTimeout(listo,++vueltas<80?250:1000);return;} // espera a que el cajero abra su turno, aunque tarde
    const n=feriaMontarPendientes();setTimeout(()=>feriaPanelIniciar(),400);
    if(id&&d&&d.id===id){
      window.posTiquetes.montar({id,ref:d.ref||'',nombre:'🧺 '+((d.cliente&&d.cliente.nombre)||'Cliente'),lineas:feriaCuenta(d)});
      const oN=NUBE()&&NUBE().get(id);
      feriaGuardar([...feriaPendientes().filter(x=>x.id!==id),{id,ref:d.ref||'',nombre:'🧺 '+((d.cliente&&d.cliente.nombre)||'Cliente'),t:Date.now(),lineas:feriaCuenta(d),
        visto:oN&&oN.ultimoCambio&&oN.ultimoCambio.at||'',pedQ:Object.fromEntries(((oN&&oN.items)||d.items||[]).map(it=>[it.k||it.n,+it.q||0]))}]);
      feriaPanelIniciar(id);
    }else if(n)aviso('🧺 '+(n===1?'Hay 1 pedido de La Feria listo':'Hay '+n+' pedidos de La Feria listos')+' para cobrar: elegí su tiquete y tocá F12.');
  };
  listo();
  // si otra pestaña deja un pedido listo, aparece aquí también
  window.addEventListener('storage',e=>{if(e.key!==feriaClave())return;if(feriaMontarPendientes())aviso('🧺 Llegó un pedido de La Feria: elegí su tiquete.');feriaPanelIniciar();});
}
// ── El cuadro «Pedidos de La Feria»: cada pedido que está como tiquete en este POS y qué le falta (2026-11-27) ──
// Si el tiquete cambió (peso, precio, productos), primero se le manda el total nuevo al cliente; F12 no lo cobra hasta que
// el cliente lo confirma en La Feria o la tienda marca «Ya me dijo que sí». Es la misma regla del POS celular (pos-cotizacion.js).
const NUBE=()=>window.AramoNube||null,COTZ=()=>window.PosCotizacion||null;
const FP={hechos:new Map(),ids:[],firma:'',chico:false,conectado:false,t:0,ocupado:false};
function feriaIds(){
  const s=new Set(FP.ids);const enc=new URLSearchParams(location.search).get('encargo');if(enc)s.add(enc);
  feriaPendientes().forEach(p=>s.add(p.id));
  return [...s].filter(id=>!FP.hechos.has(id)&&window.posTiquetes&&window.posTiquetes.tiene(id));
}
function feriaLineasTk(id){
  const t=window.posTiquetes&&window.posTiquetes.leer(id);
  return t?(t.cart||[]).filter(c=>!feriaExtra(c.feriaK)).map(c=>({k:c.feriaK||'',n:c.nombre,q:+c.cantidad||0,p:+c.precio_cobrado||0,u:c.unidad==='kg'?'kg':'unid',pid:c.productoId||null})):null;
}
// Si el cliente cambia su pedido en La Feria mientras su tiquete está aquí: lo nuevo entra al tiquete, lo que quitó sale y lo que
// cambió de cantidad queda con la cantidad nueva (hay que pesarlo). Lo que se sabe de cada pedido se guarda en su fila de pendientes.
function feriaSincCambios(id){
  const n=NUBE(),o=n&&n.get(id),t=window.posTiquetes&&window.posTiquetes.leer(id);if(!o||!t)return;
  const P=feriaPendientes(),p=P.find(x=>x.id===id)||{id,ref:n.refLargo(o),nombre:t.nombre,t:Date.now(),lineas:[]};
  const uc=o.ultimoCambio&&o.ultimoCambio.at||'',env=feriaCostoEnvio(o),le=(t.cart||[]).find(c=>c.feriaK===FE);
  const comoLinea=c=>({k:c.feriaK||'',pid:c.productoId||null,nombre:c.nombre,precio:+c.precio_cobrado||0,cantidad:+c.cantidad||0,unidad:c.unidad==='kg'?'kg':'unidad',tasa:+c.tasa_impuesto||0,cabys:c.cabys_codigo||''});
  // el costo del envío puede llegar o cambiar después: el tiquete lleva siempre el del pedido, como en el celular. El premio se pone una vez (se puede quitar, pero no repetir).
  const prem=feriaValorPremio(o),lp=(t.cart||[]).find(c=>c.feriaK===FPR),ponPremio=prem>0&&!lp&&!p.premio,malPremio=!!lp&&Math.round(lp.precio_cobrado*lp.cantidad)!==-prem;
  if((t.cart||[]).length&&(ponPremio||malPremio||env>0&&!(le&&Math.round(le.precio_cobrado*le.cantidad)===env))){
    const L=(t.cart||[]).filter(c=>!feriaExtra(c.feriaK)).map(comoLinea);
    if(env>0)L.push(feriaLineaEnvio(env));if(prem>0&&(lp||ponPremio))L.push(feriaLineaPremio(prem));
    if(prem>0)p.premio=1;p.lineas=L;feriaGuardar([...P.filter(x=>x.id!==id),p]);window.posTiquetes.montar({id,ref:n.refLargo(o),nombre:t.nombre,lineas:L});return;
  }
  if(p.visto===undefined||!p.pedQ){p.visto=uc;p.pedQ=Object.fromEntries((o.items||[]).map(it=>[it.k||it.n,+it.q||0]));feriaGuardar([...P.filter(x=>x.id!==id),p]);return;}
  if(!uc||uc===p.visto)return;
  const claves=new Set((o.items||[]).map(it=>it.k||it.n));
  let L=(t.cart||[]).filter(c=>!c.feriaK||feriaExtra(c.feriaK)||claves.has(c.feriaK)).map(comoLinea);
  for(const it of o.items||[]){
    const k=it.k||it.n,l=L.find(x=>x.k===k);
    if(!l){if(it.estado!=='nohay')L.push(...feriaLineas({items:[{...it,qr:null}]}));continue;}
    if(Math.abs((+it.q||0)-(+p.pedQ[k]||0))>1e-9)l.cantidad=+it.q||0;
  }
  p.visto=uc;p.pedQ=Object.fromEntries((o.items||[]).map(it=>[it.k||it.n,+it.q||0]));p.lineas=L;
  feriaGuardar([...P.filter(x=>x.id!==id),p]);
  window.posTiquetes.montar({id,ref:NUBE().refLargo(o),nombre:t.nombre,lineas:L});
  aviso('✏️ '+((o.cliente&&o.cliente.nombre)||'El cliente')+' cambió su pedido: '+((o.ultimoCambio.lineas||[]).slice(0,3).join(' · ')||'revisalo'));
}
function feriaEstado(id){
  try{feriaSincCambios(id);}catch(e){console.warn('[feria] cambios del cliente',e);}
  const n=NUBE(),C=COTZ(),o=n&&n.get(id),L=feriaLineasTk(id);
  if(!o||!L||!C)return{id,o,L,st:o?'cobrar':'sin'};
  return{id,o,L,st:C.estado(o,L)};
}
function feriaPanelIniciar(id){
  if(id&&!FP.ids.includes(id))FP.ids.push(id);
  const n=NUBE();
  if(n&&!FP.conectado){FP.conectado=true;try{n.on(()=>feriaPanel());n.conectar().then(()=>feriaPanel()).catch(()=>{});}catch(e){}}
  if(!FP.t)FP.t=setInterval(()=>feriaPanel(),1500);
  feriaPanel();
}
function feriaPanel(forzar){
  const ids=feriaIds();let box=document.getElementById('pwFeria');
  if(!ids.length){if(box)box.remove();FP.firma='';FP.pide='';return;}
  const E=ids.map(feriaEstado);
  // Con la ventana de cobrar abierta el cuadro se esconde (tapaba el botón «COBRAR» en una pantalla de 1366×768); solo se queda si a ESE pedido le falta algo (FP.pide)
  if(FP.pide&&(!document.querySelector('.pm-overlay')||!E.some(e=>e.id===FP.pide&&/^(precio|mandar|esperando|cobrado)$/.test(e.st))))FP.pide='';
  const firma=JSON.stringify([FP.chico,FP.pide||'',E.map(e=>[e.id,e.st,e.o&&e.o.updated,e.o&&e.o.v,e.L&&e.L.map(l=>[l.k,l.q,l.p])])]);
  if(!forzar&&box&&firma===FP.firma)return;
  if(!forzar&&box&&box.contains(document.activeElement)&&document.activeElement.tagName==='INPUT')return; // no le borra lo que está escribiendo
  FP.firma=firma;
  if(!box){box=document.createElement('aside');box.id='pwFeria';box.setAttribute('role','region');box.setAttribute('aria-label','Pedidos de La Feria');document.body.appendChild(box);box.addEventListener('click',feriaClick);
    box.addEventListener('input',ev=>{const i=ev.target.closest('[data-fr-uber]');if(i)(FP.uber=FP.uber||{})[i.dataset.frUber]=i.value;});}   // lo que corrigió no se pierde si el cuadro se vuelve a pintar
  box.className='pw-feria'+(FP.chico?' chico':'')+(FP.pide?' pide':'');
  const falta=E.some(e=>e.st==='precio')?' · falta un precio':E.some(e=>e.st==='mandar')?' · falta mandar el total':E.some(e=>e.st==='esperando')?' · esperando al cliente':'';
  if(FP.chico){box.innerHTML=`<button type="button" class="pw-feria-pill" data-fr="abrir">🧺 ${ids.length===1?'1 pedido':ids.length+' pedidos'} de La Feria${falta}</button>`;return;}
  box.innerHTML=`<div class="pw-feria-cab"><b>🧺 Pedidos de La Feria en este POS</b><button type="button" data-fr="chico" aria-label="Achicar este cuadro">–</button></div>`
    +E.map(feriaFila).join('')+`<button type="button" class="pw-feria-volver" data-fr="volver">🧺 Abrir Pedidos</button>`;
}
function feriaFila(e){
  const n=NUBE(),C=COTZ(),o=e.o,col=v=>n?n.colones(v):'₡'+Math.round(+v||0);
  const nom=esc(o&&o.cliente&&o.cliente.nombre||'Cliente'),uno=esc(String(o&&o.cliente&&o.cliente.nombre||'el cliente').trim().split(' ')[0]),ref=esc(o&&o.ref||'');
  let tx='',bt='';
  if(e.st==='sin')tx='Cargando el pedido…';
  else if(e.st==='cobrado')tx=`Este pedido ya se cobró${o.cobro&&o.cobro.porPOS?' en el POS':' en Pedidos'}. Descartá este tiquete para no cobrarlo dos veces.`;
  else if(e.st==='cancelado')tx=o.rechazo&&o.rechazo.por==='cliente'?`<b>${uno} no aceptó el total nuevo</b>${o.rechazo.motivo?' («'+esc(o.rechazo.motivo)+'»)':''}. No lo cobrés como pedido.`:'<b>El pedido se canceló.</b> No lo cobrés como pedido.';
  else if(e.st==='precio'){
    const f=C.sinPrecio(e.L);
    tx=`<b>Falta el precio de ${esc(f.n)}.</b> Ponelo y seguí: sin precio no se manda el total ni se cobra.`;
    bt=`<button type="button" class="pw-feria-p" data-fr="precio" data-id="${esc(e.id)}">Poner el precio de ${esc(f.n)}</button>`;
  }else if(e.st==='mandar'){
    const tot=C.totalCon(o,e.L),dif=C.diferencias(o,e.L);
    tx=`<b>Cambió lo que pidió:</b> ${dif.slice(0,3).map(c=>esc(C.cambioTxt(c,col))).join(' · ')}${dif.length>3?' · …':''}. Mandale el total nuevo: se cobra cuando lo confirme.`;
    bt=(C.necesitaUber(o)?`<label class="pw-feria-uber">Uber ₡<input type="text" inputmode="numeric" data-fr-uber="${esc(e.id)}" placeholder="costo" value="${esc((FP.uber&&FP.uber[e.id])??(NUBE()?.propuestaUber?.(o)||''))}" title="Ya calculado con la tarifa de Uber: corregilo si es otro" autocomplete="off"></label>`:'')
      +`<button type="button" class="pw-feria-p" data-fr="mandar" data-id="${esc(e.id)}">📲 Mandarle el total nuevo · ${col(tot)}${C.necesitaUber(o)?' + Uber':''}</button>`;
  }else if(e.st==='esperando'){
    tx=`⏳ Esperando que ${uno} confirme <b>${col(n.totalDe(o))}</b> en La Feria. F12 lo cobra cuando lo confirme.`;
    bt=`<button type="button" class="pw-feria-p" data-fr="si" data-id="${esc(e.id)}">Ya me dijo que sí</button>`
      +(o.cliente&&o.cliente.tel?`<button type="button" class="pw-feria-s" data-fr="wa" data-id="${esc(e.id)}">💬 Avisarle por WhatsApp</button>`:'');
  }else{
    const c=C&&C.confirmado(o);
    tx=c?`✅ ${c.por==='cliente'?uno+' confirmó':'Le dijo que sí a'} <b>${col(c.total)}</b>. Cobralo con F12.`:`Sin cambios: se cobra lo que pidió. Si cambiás un peso o un precio, ${uno} lo confirma antes de cobrar.`;
  }
  return `<div class="pw-feria-f st-${e.st}"><div class="pw-feria-t"><small>${ref}</small><b>${nom}</b></div><p>${tx}</p>${bt?`<div class="pw-feria-b">${bt}</div>`:''}</div>`;
}
// Pone en el tiquete el precio que falta (el cliente pidió una medida que no tiene precio, como «2 cajas»)
async function feriaPonerPrecio(id){
  const C=COTZ(),f=C&&C.sinPrecio(feriaLineasTk(id));if(!f)return feriaPanel(true);
  const de=/\(por ([^)]+)\)/.exec(f.n||''),etq='Precio '+(f.u==='kg'?'por kg':de?'por '+de[1]:'por unidad')+' (₡)';
  const v=window.AramoUI&&AramoUI.pedir?await AramoUI.pedir({titulo:'Falta el precio de '+f.n,texto:'Lleva '+C.qTxt(f.q,f.u)+'.',etiqueta:etq,tipo:'decimal',si:'Guardar precio'}):prompt('Falta el precio de '+f.n+' · '+etq,'');
  if(v==null)return;
  const p=Math.round(+String(v).trim().replace(/[.,]\d{1,2}$/,'').replace(/\D/g,''));if(!(p>0)){aviso('Falta el precio de '+f.n);return;}
  const t=window.posTiquetes.leer(id);if(!t)return;
  let puesto=false;
  const L=(t.cart||[]).map(c=>{
    const l={k:c.feriaK||'',pid:c.productoId||null,nombre:c.nombre,precio:+c.precio_cobrado||0,cantidad:+c.cantidad||0,unidad:c.unidad==='kg'?'kg':'unidad',tasa:+c.tasa_impuesto||0,cabys:c.cabys_codigo||''};
    if(!puesto&&!(l.precio>0)&&l.cantidad>0&&l.nombre===f.n&&l.k===f.k){l.precio=p;puesto=true;}
    return l;});
  const P=feriaPendientes(),q=P.find(x=>x.id===id);if(q){q.lineas=L;feriaGuardar(P);}
  window.posTiquetes.montar({id,ref:NUBE().refLargo(NUBE().get(id)),nombre:t.nombre,lineas:L});
  setTimeout(()=>feriaPanel(true),60);
}
async function feriaClick(ev){
  const b=ev.target.closest('[data-fr]');if(!b||FP.ocupado)return;
  const a=b.dataset.fr,id=b.dataset.id,n=NUBE(),C=COTZ();
  if(a==='chico'){FP.chico=true;return feriaPanel(true);}
  if(a==='abrir'){FP.chico=false;return feriaPanel(true);}
  if(a==='volver'){if(window.PosPedidos&&window.PosPedidos.abrir())return;try{window.close();}catch(e){}setTimeout(()=>{if(!document.hidden)location.href='../APP.html';},500);return;}
  if(!n||!C||!id)return;
  if(a==='precio')return feriaPonerPrecio(id);
  if(a==='wa'){const o=n.get(id);if(o&&o.cliente&&o.cliente.tel){if(window.AramoWA)window.AramoWA.mandar({tel:o.cliente.tel,nombre:o.cliente.nombre,texto:C.waTexto(o)});else window.open(n.wa(o.cliente.tel,C.waTexto(o)),'_blank');}return;}
  FP.ocupado=true;b.disabled=true;
  try{
    let uber=0;
    if(a==='mandar'){const i=document.querySelector('[data-fr-uber="'+(window.CSS&&CSS.escape?CSS.escape(id):id)+'"]');uber=Math.round(+String(i&&i.value||'').replace(/[^0-9]/g,''));}
    await n.refrescarPedido(id).catch(()=>null);
    const e=feriaEstado(id);
    if(a==='mandar'){
      if(e.st!=='mandar')return;
      if(C.necesitaUber(e.o)){if(!(uber>0)){aviso('🛵 Falta el costo del Uber (miralo en la app de Uber)');return;}await n.costoRealUber(id,uber);if(FP.uber)delete FP.uber[id];}
      const o=await C.mandar(id,e.L,'ARAMO POS computadora',NOMBRE||'');
      aviso(o&&n.faseDe(o)==='confirmacion'?'📲 Total nuevo enviado a '+((o.cliente&&o.cliente.nombre)||'el cliente')+' · esperando su confirmación':'⚠️ El pedido cambió en otro lado: revisalo');
    }else if(a==='si'){
      if(e.st!=='esperando')return;
      await C.confirmarTienda(id,NOMBRE||'','ARAMO POS computadora');
      aviso('✅ Confirmado: ya se puede cobrar con F12');
    }
  }catch(err){console.warn('[feria]',err);aviso('⚠️ No se pudo: revisá el internet y probá otra vez.');}
  finally{FP.ocupado=false;feriaPanel(true);}
}
// F12 / Cobrar de un tiquete de La Feria: solo si el cliente ya aceptó lo que tiene el tiquete
// (los cobros que vienen del Mostrador traen origen_id y ya pasaron por su cotización: no se tocan)
async function feriaPuedeCobrar(datos){
  const m=/^La Feria (\S+)/.exec(String(datos&&datos.notas||''));if(!m||datos.origen_id)return;
  const n=NUBE(),C=COTZ();if(!n||!C||!window.posTiquetes)return;
  const o=(n.lista()||[]).find(x=>x&&x.ref===n.codigo(m[1])&&window.posTiquetes.tiene(x.id));if(!o)return;
  await n.refrescarPedido(o.id).catch(()=>null);
  const e=feriaEstado(o.id),uno=String(o.cliente&&o.cliente.nombre||'el cliente').trim().split(' ')[0];
  if(e.st==='precio'||e.st==='mandar'||e.st==='esperando'||e.st==='cobrado'){FP.chico=false;FP.pide=o.id;feriaPanelIniciar(o.id);feriaPanel(true);}
  if(e.st==='precio')throw new Error('falta el precio de '+C.sinPrecio(e.L).n+'. Ponelo en el cuadro «Pedidos de La Feria» y seguí.');
  if(e.st==='mandar')throw new Error('cambió el pedido de '+uno+'. Primero mandale el total nuevo (en el cuadro «Pedidos de La Feria»): se cobra cuando lo confirme.');
  if(e.st==='esperando')throw new Error(uno+' todavía no confirmó el total nuevo. Esperá su confirmación o tocá «Ya me dijo que sí».');
  if(e.st==='cobrado')throw new Error('ese pedido ya se cobró. Descartá este tiquete.');
}
// La venta de un pedido de La Feria: el Mostrador la ve y el tiquete deja de estar pendiente.
window.posVentaHecha=(t,v,se)=>{
  if(!t||!t.encargo||FP.hechos.has(t.encargo))return;
  FP.hechos.set(t.encargo,String(t.ref||''));
  const cli=sinCanasta(t.nombre);
  LS.set('aramo_pos_venta_'+t.encargo,{numero:(v&&v.numero)||'',total:+se.total||0,metodo:se.metodo_pago||'',sinpe:+se.pago_sinpe||0,efectivo:+se.pago_efectivo||0,tarjeta:+se.pago_tarjeta||0,at:new Date().toISOString(),cliente:cli});
  feriaGuardar(feriaPendientes().filter(x=>x.id!==t.encargo));
  aviso('🧺 Venta '+((v&&v.numero)||'')+' de '+cli+' registrada · La Feria');
  const n=NUBE(),C=COTZ();
  if(n&&C&&n.get(t.encargo)){
    const num=(v&&v.numero)||'',tot=+se.total||0,met=se.metodo_pago||'efectivo',p=window.PosDia.partir(se);
    const L=(t.cart||[]).filter(c=>!feriaExtra(c.feriaK)).map(c=>({k:c.feriaK||'',n:c.nombre,q:+c.cantidad||0,p:+c.precio_cobrado||0}));
    n.cambiar(t.encargo,x=>{
      // Pedidos (en la otra pestaña) puede haber anotado ya esta misma venta sin los detalles: se completa. Un cobro de otra venta no se toca.
      const corto=s=>String(s||'').replace(/^.*-/,'');
      if(x.cobro&&!(x.cobro.porPOS&&corto(x.cobro.venta)===corto(num)))return;
      C.cerrar(x,L,{metodo:met,total:tot,recibido:se.monto_recibido,vuelto:se.cambio,efectivo:p.efectivo,tarjeta:p.tarjeta,sinpe:p.sinpe,venta:num,vendedor:v&&v.vendedor||''});
    },'tienda','Cobrado ₡'+Math.round(tot).toLocaleString('es-CR')+' ('+({efectivo:'Efectivo',sinpe:'SINPE',tarjeta:'Tarjeta',fiado:'Fiado',mixto:'En dos partes'}[met]||met)+')'+(num?' · '+num:'')+' · ARAMO POS computadora').catch(e=>console.warn('[feria] marcar cobrado',e));
  }
  setTimeout(()=>feriaPanel(true),300);
};
window.posTiqueteDescartado=t=>{if(t&&t.encargo){feriaGuardar(feriaPendientes().filter(x=>x.id!==t.encargo));FP.ids=FP.ids.filter(i=>i!==t.encargo);setTimeout(()=>feriaPanel(true),300);}};
let _tt=0;
function aviso(m){const t=document.getElementById('pwToast');if(!t)return;t.textContent=m;t.classList.add('show');clearTimeout(_tt);_tt=setTimeout(()=>t.classList.remove('show'),5200);}
function alerta(t,m){setTimeout(()=>alert(t+'\n\n'+m),50);}

// el mismo service worker de ARAMO: así el POS abre aunque no haya internet
try{if('serviceWorker' in navigator&&location.protocol==='https:')navigator.serviceWorker.register('../service-worker.js',{scope:'../'}).catch(()=>{});}catch{}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',arrancar);else arrancar();
})();
