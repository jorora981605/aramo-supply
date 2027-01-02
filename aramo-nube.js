/* ══════════════════════════════════════════════════════════════════════
   ARAMO · Nube de encargos — una sola fuente de verdad para
   🧺 Canasta (clientes) y 🛎️ Mostrador (tienda).

   Con nube: tabla Supabase `encargos` (crearla con supabase-encargos.sql),
   en vivo entre todos los teléfonos.
   Sin nube: el encargo queda guardado en este dispositivo y se sube solo
   cuando la conexión vuelva. La tienda lo verá al conectarse.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';

const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';
const TABLE='encargos',TIENDA_ID='__tienda__';
const LKEY='aramo_encargos_v1',PKEY='aramo_encargos_pend',CKEY='aramo_encargos_changes',TKEY='aramo_tienda_v1',NKEY='aramo_tienda_nube_v1',NHKEY='aramo_nohay_pend';

const read=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d;}catch{return d;}};
const write=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch{}};
const clone=o=>JSON.parse(JSON.stringify(o));
const now=()=>new Date().toISOString();

// ── El código del pedido (dueño, 23 dic 2026: «algo tan simple, no quiero A-WNCYQ») ──
// En toda la app el pedido se llama con 3 números: «482» (3 y no 4, para que nadie lo confunda con el código de retiro).
// En la nube se guarda «482 del 23 dic»: así no se repite aunque el 482 vuelva a salir otro día (la nube cambia los repetidos).
// Un pedido viejo (A-WNCYQ) también se ve con 3 números, siempre los mismos en todos los aparatos.
// o.ref = lo que se ve; o.refNube = lo que está en la nube y con lo que se vuelve a subir.
function codigo(r){
  const s=String(r||'').trim(),m=/^(\d{3})(?!\d)/.exec(s);if(m)return m[1];
  if(!/^A-[A-Z0-9]{4,5}$/i.test(s))return s;
  let h=7;for(const c of s.slice(2).toUpperCase())h=(h*31+c.charCodeAt(0))%900;
  return String(100+h);
}
function conCodigo(o){if(!o||!o.ref||o.refNube)return o;const c=codigo(o.ref);return c===o.ref?o:{...o,ref:c,refNube:o.ref};}
// El número con su fecha («482 del 23 dic»): lo usa la caja del POS, porque el 482 solo vuelve a salir otro día y confundiría dos ventas
const refLargo=o=>String(o?.refNube||o?.ref||'');
function sinCodigo(o){if(!o||!o.refNube)return o;const {refNube,...x}=o;x.ref=refNube;return x;}
const leerStore=()=>{const s=read(LKEY,{});Object.keys(s).forEach(k=>{s[k]=conCodigo(s[k]);});return s;};
let store=leerStore(),pend=new Set(read(PKEY,[])),pendCambios=new Set(read(CKEY,[])),tiendaLocal=read(TKEY,null),tiendaNube=read(NKEY,null); // la ficha de la nube de la vez anterior: así La Feria abre con los precios, el envío y el SINPE de siempre y no "se acomoda" cuando la nube contesta
let supa=null,modo='local',motivo='conectando…',solo=null,canal=null,reintento=0,conectando=null;
const envios=new Map();
let authUser=null,authSession=null,authHook=false,authCambio=0,authPersonal=false;
const subs=new Set();
// Este aparato (esta pestaña) y quién atiende: cada movimiento de un pedido queda con hora, quién y cuánto.
const DEV='d'+Math.random().toString(36).slice(2,9);let quienFn=null;
const bc=('BroadcastChannel' in window)?new BroadcastChannel('aramo-encargos'):null;

function persist(){write(LKEY,store);write(PKEY,[...pend]);write(CKEY,[...pendCambios]);}
function emit(tipo,id){subs.forEach(f=>{try{f(tipo,id);}catch(e){console.warn('[nube]',e);}});}
function ts(o){return Date.parse(o?.updated||0)||0;}
function isNewer(a,b){if(!b)return true;if((a.v||0)!==(b.v||0))return (a.v||0)>(b.v||0);return ts(a)>ts(b);}
function take(o,quiet){
  if(!o?.id||o.id===TIENDA_ID)return false;
  if(!isNewer(o,store[o.id]))return false;
  store[o.id]=conCodigo(o);
  if(!quiet){persist();emit('encargo',o.id);}
  return true;
}
function prune(){
  const lim=Date.now()-45*864e5;
  Object.values(store).forEach(o=>{if(Date.parse(o.created||0)<lim&&!pend.has(o.id))delete store[o.id];});
}
prune();

// ── En vivo entre pestañas del mismo dispositivo ──
if(bc)bc.onmessage=e=>{
  const m=e.data||{};
  if(m.t==='encargo')take(m.o);
  if(m.t==='tienda'){tiendaLocal=m.d;write(TKEY,tiendaLocal);emit('tienda');}
  if(m.t==='nohay'){nhPend=nhLeer();nhV++;emit('tienda');}
};
else window.addEventListener('storage',e=>{
  if(e.key===LKEY){store=leerStore();emit('encargo');}
  if(e.key===TKEY){tiendaLocal=read(TKEY,null);emit('tienda');}
});
function avisar(o){try{bc&&bc.postMessage({t:'encargo',o});}catch{}}

// ── Nube (Supabase) ──
function timeout(p,ms){return Promise.race([p,new Promise((_,r)=>setTimeout(()=>r(new Error('la nube no respondió')),ms))]);}
function rowOf(o){return{id:o.id,data:o,estado:o.estado||null,sucursal:o.sucursal||null,updated_at:o.updated||now()};}
function authTel(t){const d=String(t||'').replace(/\D/g,'').replace(/^506/,'');return d.length===8?'+506'+d:'';}
function authEmail(e){return String(e||'').trim().toLowerCase();}
// Una cuenta creada con confirmación de correo todavía no tiene sesión. No debe
// desbloquear pedidos ni esconder el formulario hasta que el cliente inicie sesión.
function authEstado(){return{user:authUser,session:authSession,email:authUser?.email||'',verificado:!!authUser&&!!authSession,personal:authPersonal,disponible:!!supa};}
async function refrescarAuth(){
  if(!supa?.auth)return authEstado();
  // getSession() de la librería devuelve {data:{session}}: la persona viene DENTRO de la sesión (antes se leía data.user, que no existe, y la cuenta «se perdía» al recargar)
  const antes=authUser?.id;
  try{const r=await supa.auth.getSession();authSession=r.data?.session||null;authUser=r.data?.session?.user||r.data?.user||null;}catch{}
  // la misma cuenta no deja de ser del personal mientras se vuelve a preguntar, ni porque una pregunta falló por la señal
  if(!authUser||authUser.id!==antes)authPersonal=false;
  if(authUser){try{const r=await supa.rpc('aramo_es_personal');if(!r.error)authPersonal=r.data===true;}catch{}}
  return authEstado();
}
function validarCorreo(email,password){
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(authEmail(email)))throw new Error('Escribí un correo válido');
  if(String(password||'').length<8)throw new Error('La contraseña debe tener al menos 8 caracteres');
}
async function aplicarSesion(data){
  authSession=data?.session||null;authUser=data?.user||null;authPersonal=false;
  if(authUser){try{const r=await supa.rpc('aramo_es_personal');authPersonal=r.data===true;}catch{} }
  authCambio++;emit('auth');
  if(authUser){conectando=null;conectar({ids:[]});}
  return authEstado();
}
async function registrarCorreo(email,password,meta={}){
  if(!supa?.auth)throw new Error('La nube todavía no está disponible');
  email=authEmail(email);validarCorreo(email,password);
  const r=await supa.auth.signUp({email,password,options:{data:meta||{}}});
  if(r.error)throw new Error(r.error.message);
  await aplicarSesion(r.data);
  return{...authEstado(),confirmacion:!!r.data?.user&&!r.data?.session};
}
async function entrarCorreo(email,password){
  if(!supa?.auth)throw new Error('La nube todavía no está disponible');
  email=authEmail(email);validarCorreo(email,password);
  const r=await supa.auth.signInWithPassword({email,password});
  if(r.error)throw new Error(r.error.message);
  return aplicarSesion(r.data);
}
async function recuperarCorreo(email){
  if(!supa?.auth)throw new Error('La nube todavía no está disponible');
  email=authEmail(email);if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))throw new Error('Escribí un correo válido');
  const r=await supa.auth.resetPasswordForEmail(email,{redirectTo:location.href.split('#')[0]});
  if(r.error)throw new Error(r.error.message);return true;
}
async function enviarCodigo(tel){
  if(!supa?.auth)throw new Error('La nube todavía no está disponible');
  const phone=authTel(tel);if(!phone)throw new Error('El teléfono debe tener 8 números');
  const r=await supa.auth.signInWithOtp({phone,options:{shouldCreateUser:true}});
  if(r.error)throw new Error(r.error.message);return true;
}
async function verificarCodigo(tel,token){
  if(!supa?.auth)throw new Error('La nube todavía no está disponible');
  const phone=authTel(tel),code=String(token||'').replace(/\D/g,'');
  if(!phone||code.length<4)throw new Error('Escribí el código que recibiste');
  const r=await supa.auth.verifyOtp({phone,token:code,type:'sms'});
  if(r.error)throw new Error(r.error.message);
  authSession=r.data?.session||null;authUser=r.data?.user||null;authCambio++;
  emit('auth');conectando=null;conectar({ids:[]});return authEstado();
}
// ── Teléfonos de la tienda (archivo 6 de la nube, 24 dic 2026) ──
async function pedirANube(fn,args){
  if(!supa)await conectar();
  if(!supa)throw new Error('sin nube');
  const r=await timeout(supa.rpc(fn,args||{}),9000);
  if(!r||r.error)throw new Error(r?.error?.message||'la nube no contestó');
  return r.data;
}
// La llave del POS de una tienda: si este aparato ya la tiene, la guarda en la nube (una vez); si no, la recibe. Solo con permiso de personal.
// Así nadie vuelve a escribir la contraseña del POS. Una llave que la nube no aceptó no se vuelve a mandar (10 seguidas bloquean el POS).
async function llavePOS(suc){
  if(!authPersonal||!['moravia','angeles'].includes(suc))return null;
  const K='pos_clave_'+suc,G='aramo_llave_ok_'+suc,suma=t=>{let h=5381;for(const c of String(t))h=(h*33+c.charCodeAt(0))>>>0;return h+'.'+String(t).length;};
  const c=read(K,null);
  if(c){
    const m=suma(c),g=read(G,null);
    if(g!==m&&g!=='no:'+m){try{const r=await pedirANube('aramo_pos_llave_guardar',{p_suc:suc,p_clave:c});if(r===true)write(G,m);else if(r===false)write(G,'no:'+m);}catch{}}
    return c;
  }
  try{const k=await pedirANube('aramo_pos_llave',{p_suc:suc});if(typeof k==='string'&&k){write(K,k);write(G,suma(k));return k;}}catch{}
  return null;
}
async function salir(){if(supa?.auth)await supa.auth.signOut();authUser=null;authSession=null;authPersonal=false;emit('auth');}
// ¿La nube dijo que NO (una regla suya: «ya hiciste 5 pedidos hoy», «ya pagó», cantidad no válida…) o simplemente no hubo
// señal? Un «no» se guarda en `rechazos` para mostrárselo al cliente y no se reintenta para siempre; sin señal, lo hecho
// queda en el teléfono y se manda solo cuando vuelve el internet. (P0001 = raise exception de las reglas; 22xxx/23xxx =
// dato no válido, menos 23505 «ya existe», que en un reintento quiere decir que sí llegó.)
const rechazos=new Map();
const esRechazo=e=>{const c=String(e?.code||'');return c==='P0001'||(/^2[23]\d{3}$/.test(c)&&c!=='23505');};
const errNube=r=>{const e=new Error(r.error.message||'La nube no respondió bien');e.code=r.error.code||'';return e;};
// Si ese número ya estaba tomado hoy, la nube le pone otro: el teléfono del cliente se queda con el mismo que ve la tienda
async function mismoCodigo(id){
  const n=await leerUno(id),o=store[id];if(!n?.ref||!o||n.ref===refLargo(o))return;
  const {refNube,...x}=o;store[id]=conCodigo({...x,ref:n.ref});persist();emit('encargo',id);
}
async function subir(o){
  if(modo!=='nube'||!supa){pend.add(o.id);persist();return false;}
  try{
    const r=await timeout(supa.rpc('aramo_guardar_encargo',{p_data:sinCodigo(o)}),9000);
    if(r.error)throw errNube(r);
    pend.delete(o.id);rechazos.delete(o.id);persist();if(o.v===1)mismoCodigo(o.id);return true;
  }catch(e){
    if(esRechazo(e)){
      // La tienda nunca lo va a recibir: queda cancelado en el teléfono con el motivo, en vez de «sincronizando» para siempre
      const m=String(e.message||e);rechazos.set(o.id,m);pend.delete(o.id);
      if(store[o.id])store[o.id]={...store[o.id],estado:'cancelado',motivo:'No llegó a la tienda: '+m,rechazoNube:m,updated:now()};
      persist();emit('encargo',o.id);console.warn('[nube] la nube no aceptó el pedido',o.id,m);return false;
    }
    pend.add(o.id);persist();console.warn('[nube] no se pudo subir',o.id,e.message||e);return false;
  }
}
async function subirCambio(o){
  if(modo!=='nube'||!supa){pend.add(o.id);pendCambios.add(o.id);persist();return false;}
  try{
    const r=await timeout(supa.rpc('aramo_cambiar_encargo',{p_id:o.id,p_data:sinCodigo(o)}),9000);
    if(r.error)throw errNube(r);
    pend.delete(o.id);pendCambios.delete(o.id);rechazos.delete(o.id);persist();return true;
  }catch(e){
    ultimoError=String(e.message||e);if(esRechazo(e))rechazos.set(o.id,ultimoError);
    pend.add(o.id);pendCambios.add(o.id);persist();console.warn('[nube] no se pudo enviar el cambio',o.id,e.message||e);return false;
  }
}
// El «no» de la nube para ese pedido ('' si no hubo): La Feria lo muestra y vuelve a lo que dice la nube
const rechazo=id=>rechazos.get(id)||'';
// Si la nube rechazó un cambio del cliente (ya pagó, el pedido ya avanzó…) se suelta el cambio y se vuelve a lo que dice la nube
let ultimoError='';
async function restaurarDeNube(id){
  pend.delete(id);pendCambios.delete(id);rechazos.delete(id);persist();
  const o=await leerUno(id);if(o){store[id]=conCodigo(o);persist();emit('encargo',id);}
  return store[id]||null;
}
async function leerUno(id){
  if(modo!=='nube'||!supa)return null;
  try{
    if(!authUser||!authSession){
      const local=store[id];
      if(!local?.pin||!local?.cliente?.tel)return null;
      const r=await timeout(supa.rpc('aramo_leer_encargo',{p_id:id,p_pin:local.pin,p_phone:local.cliente.tel}),7000);
      return r.data||null;
    }
    if(!authPersonal&&solo&&!solo.has(id))return null;
    const r=await timeout(supa.from(TABLE).select('data').eq('id',id).maybeSingle(),7000);
    return r.data?.data||null;
  }catch{return null;}
}
async function refrescarPedido(id){
  const o=await leerUno(id);
  if(o){take(o);emit('encargo',id);return conCodigo(o);}
  return store[id]||null;
}
// La ficha de la tienda que llegó de la nube se guarda en este teléfono (cuando cambia de verdad)
function guardarNube(d){if(!d)return;tiendaNube=d;const {acceso,...sinClaves}=d,nuevo=JSON.stringify(sinClaves); // las claves de acceso del Mostrador nunca se guardan aparte en el teléfono
  try{if(localStorage.getItem(NKEY)!==nuevo)localStorage.setItem(NKEY,nuevo);}catch{}}
// Si la librería de la nube todavía está bajando (se pide sin frenar la pantalla), se espera un poco en vez de rendirse
function esperarLib(ms){return new Promise(r=>{const t0=Date.now();(function p(){if(window.supabase?.createClient||Date.now()-t0>ms)return r();setTimeout(p,60);})();});}
function onRealtime(p){
  const row=p.new&&p.new.id?p.new:null;
  if(!row)return;
  if(row.id===TIENDA_ID){guardarNube(row.data);emit('tienda');return;}
  if(!authUser||!authSession)return;
  if(authUser&&!authPersonal&&row.owner_id&&row.owner_id!==authUser.id)return;
  if(authUser&&!authPersonal&&!row.owner_id)return;
  // Un cliente con cuenta sigue TODOS sus pedidos (los de su cuenta, aunque los haya hecho en otro teléfono).
  // Antes, al entrar con la cuenta, `solo` quedaba vacío y se botaban todas las novedades de sus pedidos.
  if(authUser&&!authPersonal){if(solo)solo.add(row.id);}
  else if(solo&&solo.size&&!solo.has(row.id))return; // un cliente solo sigue sus propios encargos (vacío: el personal, que los sigue todos)
  take(row.data);
}
// Hora de la nube: si el reloj del teléfono está corrido más de un minuto, el Taller usa la de la
// nube para horarios y hora de retiro (canasta.js: ahora()). Sin aramo_ahora() en la nube, nada cambia.
let desfase=0;
async function medirHora(){
  try{const t0=Date.now(),r=await timeout(supa.rpc('aramo_ahora'),5000),t1=Date.now();
    if(!r.error&&r.data){const d=Date.parse(r.data)-(t0+t1)/2;desfase=Math.abs(d)>60000?d:0;}}catch{}
}
function conectar(opts){
  if(opts&&opts.ids)solo=new Set(opts.ids);
  if(conectando)return conectando;
  conectando=(async()=>{
    try{
      if(!window.supabase?.createClient)await esperarLib(12000);
      if(!window.supabase?.createClient)throw new Error('sin librería de nube');
      supa=supa||window.supabase.createClient(SUPA_URL,SUPA_KEY,{auth:{persistSession:true,autoRefreshToken:true,storageKey:'aramo-nube-auth'}});
      if(!authHook){
        authHook=true;
        supa.auth.onAuthStateChange((_event,session)=>{authSession=session||null;authUser=session?.user||null;authCambio++;emit('auth');if(authUser)setTimeout(()=>{conectando=null;conectar({ids:[]});},0);});
      }
      await refrescarAuth();
      emit('auth');
      let q=supa.from(TABLE).select('id,data,owner_id');
      if(solo&&solo.size)q=q.in('id',[...solo,TIENDA_ID]);
      else if(authUser&&authSession&&!authPersonal)q=q.eq('owner_id',authUser.id);
      else if(authUser&&authSession)q=q.neq('id',TIENDA_ID).gte('updated_at',new Date(Date.now()-45*864e5).toISOString());   // el personal: los de los últimos 45 días (lo de antes no se guarda en el aparato igual, ver prune)
      else q=q.eq('id',TIENDA_ID);
      // el personal y el cliente con cuenta piden SOLO pedidos: la ficha de la tienda (precios, «No hay») se lee aparte. Antes no se leía, y al
      // abrir se volvía a subir la copia vieja de este aparato encima de lo que otro había cambiado.
      const fichaAparte=!(solo&&solo.size)&&authUser&&authSession?leerFicha():null;
      const r=await timeout(q,9000);
      if(r.error)throw new Error(r.error.message);
      modo='nube';motivo='';
      medirHora();
      (r.data||[]).forEach(row=>{if(row.id===TIENDA_ID)guardarNube(row.data);else{take(row.data,true);if(solo&&authUser&&!authPersonal)solo.add(row.id);}});
      persist();
      if(fichaAparte)await fichaAparte;
      for(const id of [...pend])if(store[id])await (pendCambios.has(id)?subirCambio(store[id]):subir(store[id]));
      if(tiendaLocal&&(!tiendaNube||ts(tiendaLocal)>ts(tiendaNube)))await subirTienda(tiendaLocal);
      nhSubir();
      if(!canal)canal=supa.channel('encargos-live').on('postgres_changes',{event:'*',schema:'public',table:TABLE},onRealtime).subscribe();
    }catch(e){
      modo='local';
      const m=String(e?.message||e);
      motivo=/permission denied.*aramo_es_personal/i.test(m)?'falta actualizar el permiso de aramo_es_personal (ejecutá la línea indicada en supabase-encargos.sql)':/fetch|network|resolve|no respondió|Failed/i.test(m)?'la nube está en pausa':/relation|does not exist|schema cache|not find/i.test(m)?'falta crear la tabla de encargos':m;
      clearTimeout(reintento);reintento=setTimeout(()=>{conectando=null;conectar();},60000);
    }
    conectando=null;
    emit('modo');emit('encargo');emit('tienda');
    return modo;
  })();
  return conectando;
}
window.addEventListener('online',()=>{if(modo!=='nube'){conectando=null;conectar();}});
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible'&&modo==='nube'&&solo)solo.forEach(async id=>{const o=await leerUno(id);if(o)take(o);});});
// Pedidos en vivo para todos: además del canal en vivo (que el cliente sin cuenta no tiene), cada pocos
// segundos se revisa lo que cambió. El Mostrador lee los últimos pedidos; el cliente, solo los suyos que siguen en curso.
let _sync=0,_ultAct=null,_completa=0;
async function sincronizar(forzar){
  if(modo!=='nube'||!supa||document.visibilityState!=='visible')return;
  if(!forzar&&Date.now()-_sync<8000)return;
  _sync=Date.now();
  try{
    if(authUser&&authSession&&authPersonal){
      // Solo lo que cambió desde la última vuelta (antes bajaba los últimos 80 pedidos COMPLETOS, con la foto del
      // comprobante, cada 12 s). Cada 10 min, o si se pide, una vuelta completa por si algo se escapó.
      if(forzar||!_ultAct||Date.now()-_completa>10*60e3){_ultAct=null;_completa=Date.now();}
      let q=supa.from(TABLE).select('id,data,updated_at').neq('id',TIENDA_ID);
      if(_ultAct)q=q.gte('updated_at',_ultAct);
      const r=await timeout(q.order('updated_at',{ascending:false}).limit(80),9000);
      (r.data||[]).forEach(x=>{if(x.updated_at&&(!_ultAct||Date.parse(x.updated_at)>Date.parse(_ultAct)))_ultAct=x.updated_at;if(x.data?.id)take(x.data);});
    }else{
      const ids=Object.values(store).filter(o=>!o.borrado&&!['entregado','cancelado'].includes(o.estado)&&(!solo||solo.has(o.id))).slice(0,6).map(o=>o.id);
      for(const id of ids){const o=await leerUno(id);if(o)take(o);}
    }
  }catch{}
}
setInterval(()=>sincronizar(),12000);
// El cliente que espera algo de la tienda (que lo reciba, que le mande el total) se entera casi al instante, no cada 12 segundos
setInterval(()=>{
  if(authPersonal||modo!=='nube'||document.visibilityState!=='visible')return;
  if(Object.values(store).some(o=>!o.borrado&&!o.comprobante&&(!solo||solo.has(o.id))&&(o.estado==='nuevo'||(o.estado==='alistando'&&['recibido','confirmacion'].includes(faseDe(o))))))sincronizar(true);
},5000);

// ── Encargos ──
function crear(o){
  const t=now();
  o={...conCodigo(o),fase:o.fase||'enviado',v:1,created:o.created||t,updated:t,log:[...(o.log||[]),{t,s:o.fase||'enviado',by:'cliente',m:'Pedido enviado'}],
    tiempos:{entro:horaBuena(),...(o.tiempos||{})}};
  take(o);avisar(o);
  const envio=subir(o);envios.set(o.id,envio);envio.finally(()=>envios.delete(o.id));
  if(solo)solo.add(o.id);
  return o;
}
async function esperarEnvio(id){const p=envios.get(id);if(p)await p;return modo==='nube'&&!pend.has(id);}
function estadoEnvio(id){return pend.has(id)?'pendiente':'enviado';}
// La persona que entró en la pantalla 1 de este aparato ('' si nadie)
function personaAqui(){try{return String(JSON.parse(sessionStorage.getItem('aramo_quien_sesion')||'null')?.nombre||'').replace(/\s+/g,' ').trim();}catch{return '';}}
// Quién recibió (aceptó) el pedido en la tienda: {por:'Ana', at}. por '' = no quedó anotado; null = nadie lo ha aceptado
function recibioDe(o){
  if(!o||o.estado==='nuevo')return null;
  const L=o.log||[],l=L.find(x=>x.tipo==='aceptado')||L.find(x=>x.by!=='cliente'&&['recibido','alistando','confirmacion','listo','entregado'].includes(x.s));
  if(!o.acepto&&!l)return o.estado==='cancelado'?null:{por:'',at:''};
  const n=String(o.acepto?.por||l?.q||'').split(' · ')[0].trim();
  return{por:/^(Pedidos|Mostrador|Tienda)\b/.test(n)?'':n,at:o.acepto?.at||l?.t||''};
}
// ── Las horas de cada paso del pedido (dueño, 28 dic 2026: cronómetro y tiempos) ──
// Viajan DENTRO del pedido (o.tiempos): un aparato con la versión vieja copia el pedido entero y no las borra.
//   entro · abierto · prep (empezaron a prepararlo) · listo · entregado · pidio (se espera al cliente desde) · espera (ms esperados)
// La hora es la del aparato corregida con la de la nube (aramo_ahora) cuando el reloj anda mal.
const horaBuena=()=>new Date(Date.now()+desfase).toISOString();
const quienToca=()=>{try{return personaAqui()||(quienFn?quienFn():'')||'';}catch{return '';}};
const yaListo=o=>o.estado==='listo'||o.estado==='entregado'||(!!o.cobro&&o.estado!=='cancelado');
const esperaCliente=o=>o.fase==='confirmacion'&&!yaListo(o)&&o.estado!=='cancelado';
const lineas=o=>JSON.stringify((o.items||[]).map(i=>[i.estado||'',i.qr??'']));
function marcarTiempos(o,cur,quien){
  const t={...(o.tiempos||{})},h=horaBuena(),tienda_=(quien||'tienda')!=='cliente',q=tienda_?quienToca():'';
  // empezaron a prepararlo: sale de «Nuevo» por la tienda, o ya se anota el peso de algún producto
  if(tienda_&&!t.prep&&cur.estado==='nuevo'&&o.estado!=='cancelado'&&(o.estado!=='nuevo'||lineas(o)!==lineas(cur))){t.prep=h;if(q)t.prepPor=q;}
  if(yaListo(o)&&!yaListo(cur)){t.listo=h;if(q)t.listoPor=q;}
  else if(!yaListo(o)&&yaListo(cur)){delete t.listo;delete t.listoPor;}
  if(o.estado==='entregado'&&cur.estado!=='entregado')t.entregado=h;
  else if(o.estado!=='entregado')delete t.entregado;
  // lo que se espera a que el cliente confirme el total no es demora de la tienda
  if(esperaCliente(o)&&!esperaCliente(cur))t.pidio=h;
  else if(!esperaCliente(o)&&t.pidio){
    const a=Date.parse(t.pidio),c=Date.parse(o.confirmacion?.at||''),fin=c>=a?Math.min(c,Date.parse(h)):Date.parse(h);
    t.espera=(+t.espera||0)+Math.max(0,fin-a);delete t.pidio;
  }
  if(Object.keys(t).length)o.tiempos=t;
}
// «Lo abrieron»: solo la primera vez y solo si sigue «Nuevo». No pasa por cambiar(): es nada más una hora, así que si no hay señal
// no se deja en la cola (una copia vieja mandada después podría pisar lo que otro aparato ya hizo con el pedido).
const abriendo=new Set();
async function marcarAbierto(id){
  const ya=()=>{const o=store[id];return !o||o.borrado||o.estado!=='nuevo'||!!o.tiempos?.abierto;};
  if(ya()||abriendo.has(id))return;
  abriendo.add(id);
  try{
    if(modo==='nube'&&!pend.has(id)){const fresco=await leerUno(id);if(!fresco)return;take(fresco,true);}
    if(ya())return;
    const cur=store[id],o=clone(cur),q=quienToca();
    o.tiempos={...(o.tiempos||{}),abierto:horaBuena(),...(q?{abrioPor:q}:{})};
    o.v=(cur.v||0)+1;o.updated=now();
    take(o);avisar(o);
    if(modo==='nube'&&supa&&!pend.has(id))await timeout(supa.rpc('aramo_cambiar_encargo',{p_id:id,p_data:sinCodigo(o)}),9000);
  }catch(e){console.warn('[nube] no se anotó la hora en que se abrió',id,e.message||e);}
  finally{abriendo.delete(id);}
}
// ── Correcciones de un pedido ya enviado (dueño, 30 dic 2026: quién las hizo y la versión vigente) ──
// Quedan en o.correcciones cuando cambian productos, cantidades o unidades: quién, cuándo y antes → después.
// Lo que el cliente cambia con «Cambiar mi pedido» ya queda en o.cambiosCliente: aquí no se repite. Pesar no es corregir.
// APARATO no cambia al recargar (DEV sí): sirve para no avisarle a un teléfono de lo que se cambió en él mismo.
// (la clave es propia: 'aramo_aparato' es el permiso del aparato de calma-aparato.js y no se toca ni se manda a ningún lado)
const APARATO=(()=>{let a=read('aramo_marca_aparato','');if(typeof a!=='string'||!a){a='a'+Math.random().toString(36).slice(2,9);write('aramo_marca_aparato',a);}return a;})();
const cantTxt=(q,u)=>(Number.isInteger(+q)?String(+q):String(+(+q).toFixed(2)).replace('.',','))+(u==='kg'?' kg':!u||u==='unid'?' unid.':' '+u.replace('ó',+q===1?'ó':'o')+(+q===1?'':/n$/.test(u)?'es':'s'));
function llevaTxt(it){
  if(it.estado==='nohay')return 'no hay';
  if(it.pide)return cantTxt(it.pide.q,it.pide.u);
  // en kilos lo que marcó la balanza no es una corrección: cuenta lo que se pidió (q0 lo guarda la caja al pesar)
  return cantTxt(it.u==='kg'?(+it.q0>0?+it.q0:+it.q||0):(it.qr!=null&&it.qr!==''?+it.qr:+it.q||0),it.u);
}
function diferencias(antes,despues){
  const quedan=[...(antes||[])],L=[];
  (despues||[]).forEach(d=>{
    const i=quedan.findIndex(a=>a.k===d.k);
    if(i<0){L.push({k:d.k,n:d.n,antes:'',despues:llevaTxt(d),...(d.enVezDeN?{enVez:d.enVezDeN}:{})});return;}
    const a=quedan.splice(i,1)[0],x=llevaTxt(a),y=llevaTxt(d);
    if(x!==y)L.push({k:d.k,n:d.n,antes:x,despues:y});
  });
  quedan.forEach(a=>L.push({k:a.k,n:a.n,antes:llevaTxt(a),despues:''}));
  return L;
}
function anotarCorreccion(cur,o,quien,ev){
  if(o.ultimoCambio?.at!==cur.ultimoCambio?.at)return;
  const L=diferencias(cur.items,o.items);if(!L.length)return;
  const q=quien==='cliente'?'cliente':'tienda',por=q==='cliente'?'':String((ev&&ev.q)||quienToca()||'Tienda');
  const R=[...(o.correcciones||[])],u=R[R.length-1],at=horaBuena(),prep=cur.estado==='alistando'||cur.estado==='listo';
  // tocar varias veces lo mismo en pocos minutos es UNA corrección (y lo que volvió a como estaba no cuenta)
  if(u&&u.quien===q&&u.por===por&&u.dev===APARATO&&Date.parse(at)-Date.parse(u.at)<3*60e3){
    const T=u.lineas.map(x=>({...x}));
    L.forEach(l=>{const t=T.find(x=>x.k===l.k&&x.n===l.n);if(t)t.despues=l.despues;else T.push(l);});
    const lineas=T.filter(x=>x.antes!==x.despues);
    if(lineas.length)R[R.length-1]={...u,at,lineas,...(prep?{enPrep:true}:{})};else R.pop();
  }else R.push({at,quien:q,por,dev:APARATO,lineas:L,...(prep?{enPrep:true}:{})});
  o.correcciones=R.slice(-30);
}
// Todo lo que cambió de un pedido (lo del cliente y lo de la tienda), lo más nuevo primero
function historialCambios(o){
  const nom=String(o?.cliente?.nombre||'').split(' ')[0];
  const linea=l=>l.antes===''?`agregó ${l.n} ${l.despues}`+(l.enVez?` (en lugar de ${l.enVez})`:''):l.despues===''?`quitó ${l.n} (${l.antes})`:`${l.n}: ${l.antes} → ${l.despues}`;
  return [
    ...(o?.cambiosCliente||[]).map(c=>({at:c.at,quien:'cliente',por:nom,dev:'',enPrep:!!c.enPrep,lineas:c.lineas||[]})),
    ...(o?.correcciones||[]).map(c=>({at:c.at,quien:c.quien,por:c.quien==='cliente'?nom:c.por,dev:c.dev,enPrep:!!c.enPrep,lineas:(c.lineas||[]).map(linea)}))
  ].sort((a,b)=>(Date.parse(b.at)||0)-(Date.parse(a.at)||0));
}
async function cambiar(id,fn,quien,nota){
  const fresco=await leerUno(id);
  if(fresco)take(fresco,true);
  const cur=store[id];
  if(!cur||cur.borrado)return null;
  const o=clone(cur);
  const antes=o.estado;
  fn(o);
  repartirOtraVez(o);
  marcarTiempos(o,cur,quien);
  // Promos (aramo-promos.js): al entregar, la tienda pone las hojas dobles que ganó el cliente en su raspadita
  if((quien||'tienda')!=='cliente'&&o.estado==='entregado'&&antes!=='entregado'){try{window.AramoPromos?.alEntregar?.(o,Object.values(store));}catch(e){console.warn('[promos] al entregar',e);}}
  // fn puede dejar o._ev={tipo,monto,metodo,q}: queda en la bitácora con la hora y quién lo hizo.
  const ev=o._ev;delete o._ev;
  anotarCorreccion(cur,o,quien,ev);
  o.v=(cur.v||0)+1;o.updated=now();
  if(antes==='nuevo'&&(quien||'tienda')==='tienda'&&['alistando','listo','entregado'].includes(o.estado)&&!o.acepto)o.acepto={at:o.updated,por:personaAqui()||(quienFn?quienFn():'')};
  if(nota||ev||o.estado!==antes||(o.fase||'')!==(cur.fase||'')){
    const l={t:o.updated,s:o.fase||o.estado,by:quien||'tienda',m:nota||'',dev:DEV};
    const q=(ev&&ev.q)||((quien||'tienda')==='tienda'?(quienFn?quienFn():personaAqui()):'');
    if(q)l.q=q;
    if(ev)Object.keys(ev).forEach(k=>{if(k!=='q'&&ev[k]!=null&&ev[k]!=='')l[k]=ev[k];});
    (o.log=o.log||[]).push(l);
  }
  take(o);avisar(o);
  const envio=pend.has(id)&&!pendCambios.has(id)?subir(o):subirCambio(o);
  await envio;
  return o;
}
// El enlace que se le manda al cliente no lleva el texto de WhatsApp ni las correcciones: que abrirlo no los borre
function conPropios(o,viejo){if(!viejo)return o;const x={...o};['textoOriginal','correcciones'].forEach(k=>{if(x[k]===undefined&&viejo[k]!==undefined)x[k]=viejo[k];});return x;}
function importar(o){
  if(!o?.id)return false;
  o=conPropios(o,store[o.id]);
  const nuevo=take(o);
  if(nuevo){avisar(o);subirSiSigue(o);}
  if(solo)solo.add(o.id);
  return nuevo;
}

// Un link viejo de WhatsApp no revive un pedido que se borró al reiniciar el Mostrador.
async function subirSiSigue(o){
  const f=await leerUno(o.id);
  if(f&&f.borrado&&!isNewer(o,f)){take(f);return;}
  subir(conPropios(o,f));
}
// Reiniciar: borra todos los encargos en este equipo y en la nube (los ajustes de la tienda no se tocan).
// La llave pública no puede borrar filas de la nube: cada una se vacía y queda marcada como borrada,
// con una versión tan alta que ningún equipo atrasado la puede revivir.
// borrarTodo() borra los pedidos de las dos tiendas; borrarTodo('moravia') o ('angeles') solo los de esa tienda (la otra queda igual).
async function borrarTodo(sucursal){
  if(modo==='nube'&&(!authUser||!authPersonal)){console.warn('[nube] reinicio requiere sesion de personal');return 0;}
  const t=now(),viejos={},de=o=>!sucursal||o?.sucursal===sucursal;
  Object.values(store).forEach(o=>{if(de(o))viejos[o.id]=o.v||0;});
  if(modo==='nube'&&supa){
    try{const r=await timeout(supa.from(TABLE).select('id,data').neq('id',TIENDA_ID),15000);(r.data||[]).forEach(x=>{if(de(x.data))viejos[x.id]=Math.max(viejos[x.id]||0,x.data?.v||0);});}catch(e){console.warn('[nube] reinicio sin leer la nube',e.message||e);}
  }
  delete viejos[TIENDA_ID];
  const tumbas=Object.keys(viejos).map(id=>({id,borrado:t,estado:'borrado',v:viejos[id]+1e9,created:t,updated:t}));
  tumbas.forEach(o=>{store[o.id]=o;pend.add(o.id);if(sucursal)pendCambios.add(o.id);avisar(o);});
  persist();emit('encargo');
  if(modo==='nube'&&supa){
    if(authUser&&authPersonal){
      if(sucursal){for(const o of tumbas){try{const r=await timeout(supa.rpc('aramo_cambiar_encargo',{p_id:o.id,p_data:o}),9000);if(r.error)throw new Error(r.error.message);pend.delete(o.id);pendCambios.delete(o.id);}catch(e){console.warn('[nube] reinicio de una tienda: no subió',o.id,e.message||e);}}}
      else{try{const r=await timeout(supa.rpc('aramo_borrar_pedidos'),15000);if(r.error)throw new Error(r.error.message);tumbas.forEach(o=>pend.delete(o.id));}catch(e){console.warn('[nube] reinicio seguro falló',e.message||e);}}
    }
    else console.warn('[nube] reinicio requiere sesión de personal');
    persist();
  }
  return tumbas.length;
}
function restaurar(lista){
  if(modo==='nube'&&!authPersonal){console.warn('[nube] restauracion requiere sesion de personal');return;}
  (lista||[]).forEach(o=>{if(!o?.id)return;const r={...clone(o),v:(o.v||0)+2e9,updated:now(),borrado:false};store[r.id]=r;avisar(r);if(modo==='nube'&&supa&&authUser&&authPersonal)supa.rpc('aramo_cambiar_encargo',{p_id:r.id,p_data:r});else subir(r);});
  persist();emit('encargo');
}

// ── Ajustes de la tienda ──
// La tarifa es la que publicó Uber Envíos para Costa Rica: ₡400 de base, ₡240 por km, ₡40 por minuto y ₡855 como mínimo.
const ENVIO_DEF={activa:true,zona:'Moravia y alrededores',radioKm:8,tarifaBase:400,tarifaKm:240,tarifaMin:40,minPorKm:2.5,uberMinimo:855,factorCalle:1.35,minimo:0,repartoMin:10000,repartoPct:50,historial:[]};
// Lo guardado antes de la tarifa de Uber no trae tarifaMin. Si son los números de fábrica de aquel entonces (800/380/1800), vale la
// tarifa nueva; si la tienda los había cambiado a mano, se respetan tal cual (sin cobro por minuto).
function tarifaAlDia(c){
  if(!c||c.tarifaMin!=null)return c||{};
  const z={...c},igual=(k,v)=>z[k]==null||+z[k]===v;
  if(igual('tarifaBase',800)&&igual('tarifaKm',380)&&igual('uberMinimo',1800)){delete z.tarifaBase;delete z.tarifaKm;delete z.uberMinimo;}
  else z.tarifaMin=0;
  return z;
}
function tienda(){
  const base=clone(window.ARAMO_CANASTA?.tienda||{});
  const usar=(tiendaLocal&&(!tiendaNube||ts(tiendaLocal)>=ts(tiendaNube)))?tiendaLocal:tiendaNube;
  if(!usar)return nhPoner(base);
  const t={...base,...usar,sinpe:{...base.sinpe,...(usar.sinpe||{})}};
  if(!String(t.sinpe.numero||'').replace(/\D/g,''))t.sinpe.numero=base.sinpe?.numero||''; // sin número guardado, vale el de fábrica
  t.envioConfig={...ENVIO_DEF,...tarifaAlDia(base.envioConfig),...tarifaAlDia(usar.envioConfig)};
  t.sucursales=(base.sucursales||[]).map(s=>({...s,...((usar.sucursales||[]).find(x=>x.k===s.k)||{})}));
  if(!authPersonal&&modo==='nube')delete t.acceso; // nunca le entregamos al cliente hashes de acceso del Mostrador
  return nhPoner(t);
}
// ── Catálogo único: fábrica + productos nuevos de la tienda + cambios de la tienda ──
// Cambiar aquí precio, unidad o nombre se refleja solo en el Taller, las recetas,
// el Mostrador y la Caja. Los pedidos ya sellados conservan lo que se vendió.
function pasoDe(u){return u==='kg'?.5:1;}
function catalogo(sucursal){
  const t=tienda(),base=window.ARAMO_CANASTA?.productos||[],bs=(t.sucursales||[]).find(s=>s.k===sucursal)||{};
  const ed={...(t.prods||{}),...(bs.prods||{})},precios={...(t.precios||{}),...(bs.precios||{})},ocultos=new Set([...(t.ocultos||[]),...(bs.ocultos||[])]),agot=nhLista(sucursal);
  // Un producto oculto globalmente se puede volver a mostrar solo en una sucursal.
  (bs.visibles||[]).forEach(k=>ocultos.delete(k));
  const vistos=new Set();
  // ARAMO conectado (2026-11-25): además de La Feria de fábrica y lo que agregó la tienda, TODOS los productos
  // de ARAMO (Surtido y el POS de esta tienda) en su pasillo. Si el POS de esta tienda tiene precio, manda el POS.
  const CAT=window.ARAMO_CAT,pos=CAT&&sucursal?CAT.posDe(sucursal):{},conectados=[];
  if(CAT){
    const propios=[...base,...(t.nuevos||[])],ks=new Set(propios.map(p=>p&&p.k)),ids=new Set(propios.map(p=>p&&CAT.idDe(p.n)));
    CAT.todos(sucursal).forEach(x=>{const k=CAT.claveFeria(x.id);if(ks.has(k)||ids.has(x.id))return;conectados.push({k,n:x.n,d:'',e:x.e,c:x.c,u:x.u,s:pasoDe(x.u),p:0,conectado:1});});
  }
  const out=[...base,...(t.nuevos||[]),...conectados].filter(p=>p&&p.k&&!vistos.has(p.k)&&vistos.add(p.k)).map(p=>{
    const e=ed[p.k]||{};let u=e.u||p.u;
    let s=+e.s||(e.u&&e.u!==p.u?pasoDe(u):+p.s)||pasoDe(u),precio=+precios[p.k]||+e.p||+p.p||0;
    const q=pos[p.k],dePos=!!(q&&+q.p>0);
    if(dePos){precio=+q.p;if(q.u==='kg'&&u!=='kg'){u='kg';s=pasoDe('kg');}else if(q.u!=='kg'&&u==='kg'){u='unid';s=1;}}
    return{...p,...e,u,s,p:precio,pos:dePos,agotado:nhTiene(agot,p),oculto:ocultos.has(p.k),propio:!p.conectado&&!base.some(b=>b.k===p.k)};
  });
  return out.map((p,i)=>({...p,__orden:i})).sort((a,b)=>((+a.orden||999999)-(+b.orden||999999))||a.__orden-b.__orden).map(({__orden,...p})=>p);
}
// ══ «NO HAY» (dueño, 24 dic 2026: «si no hay no hay, que se bloquee… súper simple y rápido desde cualquier parte de la app») ══
// UNA sola lista por tienda: sucursales[<tienda>].agotados de la ficha. La leen La Feria («Agotado»), Pedidos, los dos POS e Inventario.
// Moravia y Los Ángeles nunca se mezclan. (La lista vieja sin tienda contaba para las dos: se reparte igual a cada una y no se usa más.)
// Un cambio se ve de una en este aparato, queda anotado en NHKEY y se sube encima de la ficha FRESCA de la nube (así no pisa lo de otro
// aparato). Sin internet o sin la cuenta del personal espera ahí hasta 24 horas y sube solo.
const nhLeer=()=>{const o=read(NHKEY,{}),lim=Date.now()-864e5;Object.keys(o).forEach(x=>{if(!(o[x]&&o[x].at>lim))delete o[x];});return o;};
let nhPend=nhLeer(),nhUlt={},nhV=0,nhCache={},nhCola=Promise.resolve(true);
const fichaDe=()=>tiendaLocal&&(!tiendaNube||ts(tiendaLocal)>=ts(tiendaNube))?tiendaLocal:tiendaNube;
// La clave de un producto: la de La Feria. x = {k} de La Feria o de un pedido, o {id,n} del POS (catalogo_id y nombre) o de Inventario (solo n).
// Un producto que agregó la tienda en La Feria se guarda con sus dos claves, para que el POS lo reconozca por el nombre.
function nhClaves(x){
  const C=window.ARAMO_CAT,o=typeof x==='string'?{k:x}:x||{},k=String(o.k||'').split('~')[0];
  if(k&&(!C||C.deFeria(k)||k.startsWith('c_')||(window.ARAMO_CANASTA?.productos||[]).some(p=>p.k===k)))return[k];
  const suyo=k&&(fichaDe()?.nuevos||[]).find(p=>p&&p.k===k),n=suyo?suyo.n:o.n,c=C&&(o.id||n)?C.claveFeria(o.id||C.idDe(n)):'';
  return[...new Set([k,c].filter(Boolean))];
}
const nhTiene=(L,x)=>L.size>0&&nhClaves(x).some(k=>L.has(k));
function nhLista(suc){
  if(!suc)return new Set();
  const f=fichaDe(),m=nhCache[suc];if(m&&m.f===f&&m.v===nhV)return m.L;
  const L=new Set([...(f?.agotados||[]),...((f?.sucursales||[]).find(s=>s.k===suc)?.agotados||[])]);
  Object.entries(nhPend).forEach(([c,p])=>{const i=c.indexOf('|');if(c.slice(0,i)!==suc)return;const k=c.slice(i+1);p.no?L.add(k):L.delete(k);});
  nhCache[suc]={f,v:nhV,L};return L;
}
function nhPoner(t){if((t.sucursales||[]).length){t.sucursales=t.sucursales.map(s=>({...s,agotados:[...nhLista(s.k)]}));t.agotados=[];}return t;}
// Marcar («No hay») o quitar la marca («Sí hay»): sale en la pantalla de una; la promesa dice si ya quedó en la nube (true) o si espera (false)
function nhMarcar(suc,x,no){
  const ks=nhClaves(x);if(!suc||!ks.length)return Promise.resolve(false);
  ks.forEach(k=>{nhPend[suc+'|'+k]={no:no?1:0,at:nhUlt[suc+'|'+k]=Math.max(Date.now(),(nhUlt[suc+'|'+k]||0)+1)};});nhGuardar();
  return nhSubir();
}
function nhGuardar(){nhV++;write(NHKEY,nhPend);try{bc&&bc.postMessage({t:'nohay'});}catch{}emit('tienda');}
function nhSubir(){nhCola=nhCola.then(nhSubirYa,nhSubirYa);return nhCola;}
async function nhSubirYa(){
  const van=Object.entries(nhPend);if(!van.length)return true;
  if(modo!=='nube'||!supa||!authUser||!authPersonal)return false;
  if(!(await leerFicha()))return false;                       // sin la ficha fresca no se escribe: se intenta de nuevo al volver la conexión
  const f=fichaDe(),d=clone(f);
  const todas=[...new Set(['moravia','angeles',...(d.sucursales||[]).map(s=>s.k)])];
  d.sucursales=todas.map(k=>({...((d.sucursales||[]).find(s=>s.k===k)||{k}),agotados:[...nhLista(k)]}));
  d.agotados=[];d.updated=now();if(tiendaLocal?.acceso&&!d.acceso)d.acceso=tiendaLocal.acceso;
  if(!(await subirTienda(d)))return false;
  tiendaLocal=d;write(TKEY,d);guardarNube(d);
  van.forEach(([c,p])=>{if(nhPend[c]&&nhPend[c].at===p.at)delete nhPend[c];});
  nhV++;write(NHKEY,nhPend);try{bc&&bc.postMessage({t:'tienda',d});bc&&bc.postMessage({t:'nohay'});}catch{}
  emit('tienda');nhRepasar(van,ts(d),0);return true;
}
// Si dos aparatos marcan en el mismo segundo, el segundo sube encima sin haber visto lo del primero: al ratito se mira, y si lo de este
// aparato se perdió así, se vuelve a poner. (Si alguien lo cambió después a propósito, o aquí mismo se deshizo, se respeta.)
function nhRepasar(van,mia,n){
  setTimeout(async()=>{
    if(!(await leerFicha()))return;
    const f=fichaDe(),dif=ts(f)-mia;if(dif>0){emit('tienda');}
    if(dif===0||Math.abs(dif)>3000||n>3)return;
    let falta=false;van.forEach(([c,p])=>{if(nhUlt[c]!==p.at||nhPend[c])return;const i=c.indexOf('|'),esta=nhLista(c.slice(0,i)).has(c.slice(i+1));if(esta!==!!p.no){nhPend[c]=p;falta=true;}});
    if(falta){nhGuardar();nhSubir();}
  },1500+Math.random()*1500);
}
// La ficha de la tienda, leída ahora de la nube. true = se leyó (haya cambiado o no)
async function leerFicha(){
  if(!supa)return false;
  try{const r=await timeout(supa.from(TABLE).select('data').eq('id',TIENDA_ID).maybeSingle(),7000);if(r.error||!r.data?.data)return false;
    if(!tiendaNube||ts(r.data.data)>=ts(tiendaNube)){guardarNube(r.data.data);nhV++;}return true;
  }catch{return false;}
}
// El aviso en vivo no le llega a todos (el cliente sin cuenta, un teléfono que estaba dormido): al volver a la pantalla, y cada minuto con
// ella abierta, se pregunta la hora de la ficha (unas letras); solo si cambió se baja completa.
let _ficha=0,_fichaAt='';
async function fichaAlDia(ya){
  if(modo!=='nube'||!supa||document.visibilityState!=='visible'||Date.now()-_ficha<(ya?8000:55000))return;
  _ficha=Date.now();const antes=ts(tiendaNube);
  try{
    const r=await timeout(supa.from(TABLE).select('updated_at').eq('id',TIENDA_ID).maybeSingle(),7000),at=r.data?.updated_at||'';
    if(!r.error&&at&&at!==_fichaAt&&await leerFicha()){_fichaAt=at;if(ts(tiendaNube)!==antes)emit('tienda');}
  }catch{}
  if(Object.keys(nhPend).length)nhSubir();
}
setInterval(()=>fichaAlDia(),20000);
document.addEventListener('visibilitychange',()=>fichaAlDia(true));
const noHay={
  es:(suc,x)=>nhTiene(nhLista(suc),x),
  marcar:nhMarcar,
  lista:suc=>[...nhLista(suc)],
  sinSubir:()=>Object.keys(nhPend).length,
  espera:()=>modo!=='nube'?'internet':!authPersonal?'cuenta':'',   // por qué no ha subido
};
function recetas(){
  const t=tienda(),fuera=new Set(t.recetasOcultas||[]);
  return [...(window.ARAMO_CANASTA?.recetas||[]),...(t.recetas||[])].filter(r=>r&&!fuera.has(r.k));
}
function waDe(k){const t=tienda(),s=(t.sucursales||[]).find(x=>x.k===k);return s?.whatsapp||t.whatsapp||'';}
// SINPE Móvil de cada local (si un local no tiene el suyo, se usa el de la tienda).
function sinpeDe(k){const t=tienda(),s=(t.sucursales||[]).find(x=>x.k===k);return s?.sinpe?.numero?s.sinpe:(t.sinpe||{});}
// A quién se le hizo el SINPE: la lista (nombre y número) que se arma en Ajustes → Pagos y SINPE. El POS de la tienda la lee.
// Sin lista guardada trae UNA entrada: «ARAMO · 8584-8428» (el SINPE que usa La Feria).
function sinpeDestinosDe(k){
  const t=tienda(),s=(t.sucursales||[]).find(x=>x.k===k)||{};
  const bruta=Array.isArray(s.sinpeDestinos)&&s.sinpeDestinos.length?s.sinpeDestinos:(Array.isArray(t.sinpeDestinos)?t.sinpeDestinos:[]);
  const L=bruta.map(d=>({nombre:String(d?.nombre||'').replace(/\s+/g,' ').trim(),numero:String(d?.numero||'').replace(/\D/g,'')})).filter(d=>d.nombre||d.numero).map(d=>({...d,nombre:d.nombre||'SINPE'}));
  return L.length?L:[{nombre:'ARAMO',numero:String(sinpeDe(k).numero||'').replace(/\D/g,'')||'85848428'}];
}

// ── Envío con Uber: estimado, reparto y aprendizaje del historial ──
// Todo se calcula en el aparato (sin mapas ni servicios externos). La Feria y el Mostrador usan lo mismo.
//   km por calle = km en línea recta × factorCalle
//   Uber aprox.  = máx(uberMinimo, tarifaBase + km por calle × (tarifaKm + tarifaMin × minPorKm)), redondeado hacia arriba a ₡100
//   ₡ por km     = se mezcla con el promedio real de los últimos Ubers anotados (historial): con 5 o más, manda el real
//   Reparto      = pedido < repartoMin → el cliente paga todo el envío; si no, el cliente paga repartoPct % y ARAMO el resto
const envioCfg=()=>tienda().envioConfig||{...ENVIO_DEF}; // sin la tienda cargada (p. ej. el POS) valen las reglas de fábrica
const esNum=v=>v!==null&&v!==''&&v!==undefined&&Number.isFinite(+v);
function distKm(a,b){
  if(!a||!b||!esNum(a.lat)||!esNum(a.lng)||!esNum(b.lat)||!esNum(b.lng))return null;
  const R=6371,rad=x=>x*Math.PI/180,da=rad(b.lat-a.lat),dl=rad(b.lng-a.lng);
  return 2*R*Math.asin(Math.sqrt(Math.sin(da/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dl/2)**2));
}
// La tienda: sus coordenadas y si son las exactas (guardadas estando ahí) o las aproximadas de fábrica
function ubiSuc(s){
  if(!s||!esNum(s.lat)||!esNum(s.lng))return{lat:null,lng:null,exacta:false};
  const f=(window.ARAMO_CANASTA?.tienda?.sucursales||[]).find(x=>x.k===s.k)||{};
  return{lat:+s.lat,lng:+s.lng,exacta:s.aprox===false||!(esNum(f.lat)&&+f.lat===+s.lat&&+f.lng===+s.lng)};
}
const sube100=x=>Math.ceil(Math.max(0,x)/100-1e-9)*100;
const sube5=x=>Math.ceil(Math.max(0,x)/5-1e-9)*5;
// ₡ por km según la tarifa, con los minutos adentro (minPorKm: lo que se dura por km en calle, con presas)
const porKm=c=>Math.max(0,+c.tarifaKm||0)+Math.max(0,+c.tarifaMin||0)*(+c.minPorKm||ENVIO_DEF.minPorKm);
// ₡ por km que ya se aprendió de los Ubers reales (promedio de los últimos 10; con 5 o más, pesa todo)
function tarifaKmAprendida(c=envioCfg()){
  const f=Math.max(1,+c.factorCalle||1),H=(c.historial||[]).filter(h=>+h.km>=.3&&+h.costo>0).slice(-10);
  if(!H.length)return{tk:porKm(c),n:0,real:null};
  const km=H.reduce((t,h)=>t+h.km*f,0),extra=H.reduce((t,h)=>t+Math.max(0,h.costo-(+c.tarifaBase||0)),0);
  const real=km>0?extra/km:null,w=Math.min(1,H.length/5);
  return{tk:real==null?porKm(c):Math.max(0,(1-w)*porKm(c)+w*real),n:H.length,real};
}
// Quién paga cuánto del Uber: pedido chico → todo el cliente; pedido grande → mitad y mitad (o el % que se ponga)
function repartoEnvio(productos,uber,c=envioCfg()){
  uber=Math.max(0,Math.round(+uber||0));
  const min=Math.max(0,+c.repartoMin||0),bajo=(+productos||0)<min;
  const pct=bajo?100:Math.min(100,Math.max(0,+c.repartoPct>=0?+c.repartoPct:50));
  const cliente=Math.min(uber,sube5(uber*pct/100)); // se redondea hacia arriba: ARAMO nunca pone de más
  return{uber,cliente,tienda:uber-cliente,pct,bajo,min};
}
// El envío se pacta ANTES de pagar: el cliente ve un rango (el Uber puede salir 15 % más barato o 30 % más caro que el estimado)
// y la tienda confirma el monto exacto junto con el total. rango = lo que pagaría el cliente en cada extremo, a la centena.
function rangoEnvio(e,productos,c=envioCfg()){
  const bajo=Math.max(+c.uberMinimo||0,sube100(e.uber*.85)),alto=sube100(e.uber*1.3);
  const a=repartoEnvio(productos,bajo,c).cliente,b=repartoEnvio(productos,alto,c).cliente;
  return{min:Math.min(Math.floor(a/100)*100,e.cliente),max:Math.max(Math.ceil(b/100)*100,e.cliente)};
}
const uberPorKm=(km,c,tk)=>sube100(Math.max(+c.uberMinimo||0,(+c.tarifaBase||0)+(+km||0)*Math.max(1,+c.factorCalle||1)*tk));
function estimarEnvio(s,u,productos){
  const c=envioCfg(),a=ubiSuc(s),km=a.lat==null?null:distKm(a,u),ap=tarifaKmAprendida(c);
  const fuera=km!=null&&+c.radioKm>0&&km>+c.radioKm,kmCalle=km==null?null:km*Math.max(1,+c.factorCalle||1);
  const uber=uberPorKm(km,c,ap.tk);
  return{km,kmCalle,fuera,aprendidos:ap.n,tarifaKm:ap.tk,exacta:a.exacta,...repartoEnvio(productos,uber,c)};
}
// Total de productos de un pedido (sin envío ni premio), con el peso real si ya se pesó
const productosDe=o=>redondear5((o?.items||[]).reduce((t,it)=>t+qtyItem(it)*(it.pr!=null&&it.pr!==''?+it.pr:+it.p||0),0));
// Con el costo del Uber ya aceptado y la cotización sin mandar, si al pesar los productos pasan (o dejan de pasar) de repartoMin se
// vuelve a sacar cuánto paga cada uno. Ya mandada la cotización no se toca.
function repartirOtraVez(x){
  const e=x?.retiro?.envio;
  if(!e||e.fijo||e.gratis||!(+e.costoUber>0)||!['nuevo','alistando'].includes(x.estado)||x.confirmacion?.at||x.comprobante||x.cobro||['reportado','verificado'].includes(x.pago?.estado)||faseDe(x)==='confirmacion')return;
  const rp=repartoEnvio(productosDe(x),+e.costoUber);e.costo=rp.cliente;e.tienda=rp.tienda;e.pct=rp.pct;
}
// El costo que sale ya puesto en el pedido para que la tienda solo lo acepte o lo corrija. 0 = no se sabe dónde es
function propuestaUber(o){
  const e=o?.retiro?.envio;if(!e)return 0;
  const c=envioCfg(),s=(tienda().sucursales||[]).find(x=>x.k===o.sucursal),km=esNum(e.km)?+e.km:distKm(ubiSuc(s),e);
  return km!=null?uberPorKm(km,c,tarifaKmAprendida(c).tk):Math.max(0,Math.round(+e.uberEst||0));
}
// La tienda anota cuánto costó de verdad el Uber: se recalcula la parte del cliente con la misma regla y se guarda en el historial
// Si solo aceptó el costo calculado (e.calculado) no va al historial: el estimado aprende de Ubers de verdad, no de sí mismo.
async function costoRealUber(id,costo){
  costo=Math.max(0,Math.round(+costo||0));
  const o0=store[id];if(!o0?.retiro?.envio)return null;
  const c=envioCfg(),e0=o0.retiro.envio,s=(tienda().sucursales||[]).find(x=>x.k===o0.sucursal);
  const km=esNum(e0.km)?+e0.km:distKm(ubiSuc(s),e0);
  // Después de que el cliente confirmó el total (o pagó) el envío ya no cambia: si el Uber sale distinto al pedirlo,
  // la diferencia la pone la tienda y solo se anota (difTienda: positivo = la tienda pone de más).
  const frozen=!!(o0.confirmacion?.at||o0.comprobante||o0.cobro||['reportado','verificado'].includes(o0.pago?.estado)||faseDe(o0)==='confirmacion');   // con la cotización en manos del cliente el envío ya no cambia su total
  const calculado=!frozen&&costo>0&&(+e0.costoUber>0?!!e0.calculado&&costo===+e0.costoUber:costo===propuestaUber(o0));
  const r=await cambiar(id,x=>{
    const e=x.retiro.envio;
    if(frozen){const pactado=+e.costoUber||+e.uberEst||0;e.uberPedido=costo;e.difTienda=costo-pactado;x._ev={tipo:'uber-real',monto:costo};return;}
    if(calculado)e.calculado=true;else delete e.calculado;
    // Envío gratis por una promo (primer pedido o raspadita): todo el Uber lo pone ARAMO, el cliente sigue en ₡0
    if(e.gratis){e.costoUber=costo;e.costo=0;e.tienda=costo;e.pct=0;e.estimado=false;if(km!=null&&!esNum(e.km))e.km=+km.toFixed(2);return;}
    const rp=repartoEnvio(productosDe(x),costo,c);
    e.costoUber=costo;e.costo=rp.cliente;e.tienda=rp.tienda;e.pct=rp.pct;e.estimado=false;
    if(km!=null&&!esNum(e.km))e.km=+km.toFixed(2);
  },'tienda',frozen?'Uber pedido: ₡'+costo+' (el total del cliente ya estaba confirmado: la diferencia la pone la tienda)':(calculado?'Costo del Uber aceptado: ₡':'Uber real: ₡')+costo);
  if(!calculado&&costo>0&&km!=null&&km>=.3){
    const hist=(c.historial||[]).filter(h=>h.id!==id);
    hist.push({id,km:+(+km).toFixed(2),costo,t:now(),s:o0.sucursal});
    await guardarTienda({envioConfig:{...(tienda().envioConfig||{}),historial:hist.slice(-30)}});
  }
  return r;
}

// ── El cliente cambia un pedido ya enviado: el MISMO pedido, el MISMO Uber ──
// Reglas (las mismas que aplica la nube en aramo_aplicar_cambio_cliente): solo en Nuevo o Alistando y antes de pagar;
// lo que no cambió guarda su peso; lo cambiado se vuelve a pesar; la cotización o confirmación anterior queda sin efecto;
// si hay envío, la parte del cliente se recalcula con la regla de siempre (menos de ₡10.000 todo el cliente, desde ahí mitad).
const puedeCambiar=o=>!!o&&!o.borrado&&['nuevo','alistando'].includes(o.estado)&&!o.comprobante&&!o.cobro&&!['reportado','verificado'].includes(o.pago?.estado);
function qTxtCamb(it,conU){const q=it.pide?+it.pide.q:+it.q,u=it.pide?it.pide.u:it.u,n=Number.isInteger(q)?String(q):String(+q.toFixed(2)).replace('.',',');
  // «tomate~ca» (2 cajas) convive con «tomate» (kilos): aquí siempre se dice la unidad para no confundirlos
  return n+(u==='kg'?' kg':!conU&&!String(it.k||'').includes('~')?'':u==='unid'?' unid.':' '+u.replace('ó',q===1?'ó':'o')+(q===1?'':/n$/.test(u)?'es':'s'));}
const mismaQ=(a,b)=>Math.abs((+a.q||0)-(+b.q||0))<1e-9&&(a.u||'')===(b.u||'')&&JSON.stringify(a.pide||null)===JSON.stringify(b.pide||null);
// Aplica el cambio a x (una copia del pedido). Devuelve {hay, txt, lineas}; si no hay diferencias no toca nada.
function aplicarCambioCliente(x,nuevos){
  const viejos=x.items||[],mapV=new Map(viejos.map(i=>[i.k,i])),ks=new Set(nuevos.map(i=>i.k));
  const quito=[],cambio=[],agrego=[],items=[];
  nuevos.forEach(n=>{
    const v=mapV.get(n.k);
    if(!v){items.push({...n,cambio:'nuevo'});agrego.push('agregó '+n.n+' '+qTxtCamb(n));return;}
    if(mismaQ(v,n)){items.push(v);return;}
    const nv={...v,q:n.q,u:n.u||v.u,mad:n.mad||'',nota:n.nota||'',cambio:v.cambio==='nuevo'?'nuevo':'cant'};
    if(v.cambio!=='nuevo')nv.qAntes=+v.q;
    if(n.pide)nv.pide=n.pide;else delete nv.pide;
    ['qr','pr','estado','q0','p0','subPropuesta','subAceptada','subRechazada','sub'].forEach(k=>delete nv[k]);
    const otraU=(v.pide?v.pide.u:v.u)!==(n.pide?n.pide.u:n.u); // si cambió la unidad, se dicen las dos
    cambio.push(v.n+' '+qTxtCamb(v,otraU)+' → '+qTxtCamb(n,otraU));items.push(nv);
  });
  viejos.forEach(v=>{if(!ks.has(v.k))quito.push('quitó '+v.n);});
  const lineas=[...quito,...cambio,...agrego];
  if(!lineas.length)return{hay:false,txt:'',lineas:[]};
  const totalAntes=totalDe(x),envioAntes=+x.retiro?.envio?.costo||0;
  x.items=items;
  if(x.estado==='alistando'&&(x.fase==='confirmacion'||x.fase==='alistando'||x.cotizacion||x.confirmacion))x.fase='recibido';
  ['cotizacion','confirmacion','totalFinal'].forEach(k=>delete x[k]);
  const e=x.retiro?.envio;
  if(e){const uber=+e.costoUber>0?+e.costoUber:+e.uberEst||0;if(uber>0){const prod=redondear5(items.reduce((t,i)=>t+(i.estado==='nohay'?0:(+i.q||0)*(+i.p||0)),0)),rp=repartoEnvio(prod,uber);e.costo=rp.cliente;e.tienda=rp.tienda;e.pct=rp.pct;}}
  const nombre=String(x.cliente?.nombre||'').split(' ')[0],hora=new Date().toLocaleTimeString('es-CR',{hour:'numeric',minute:'2-digit',timeZone:'America/Costa_Rica'});
  const txt='Cambios de '+nombre+' ('+hora+'): '+lineas.join(' · ');
  x.totalEst=totalDe(x);
  // enPrep: llegó cuando ya lo alistaban. Así se avisa aunque el reloj del teléfono del cliente ande atrasado.
  const reg={at:now(),por:'cliente',txt,lineas,totalAntes,total:totalDe(x),envioAntes,envio:+e?.costo||0,...(x.estado!=='nuevo'?{enPrep:true}:{})};
  x.cambiosCliente=[...(x.cambiosCliente||[]),reg].slice(-10);x.ultimoCambio=reg;
  return{hay:true,txt,lineas};
}
// Vista previa para el cliente (no toca el pedido): qué dice el resumen, cuánto queda el total y el envío
function simularCambio(o,nuevos){const y=clone(o),r=aplicarCambioCliente(y,nuevos);return{...r,total:totalDe(y),totalAntes:totalDe(o),envio:+y.retiro?.envio?.costo||0,envioAntes:+o.retiro?.envio?.costo||0};}

// ── Avisos en el teléfono (notificación del sistema) ──
const avisos={
  soportado:()=>'Notification' in window,
  permiso:()=>('Notification' in window)?Notification.permission:'denied',
  async pedir(){if(!('Notification' in window))return 'denied';if(Notification.permission!=='default')return Notification.permission;try{return await Notification.requestPermission();}catch{return 'denied';}},
  async mostrar(titulo,cuerpo,o={}){
    try{
      if(window.aramoPOS?.avisar){if(!o.callado)window.aramoPOS.avisar(titulo,cuerpo);return true;} // dentro de ARAMO POS: aviso de Windows
      if(!('Notification' in window)||Notification.permission!=='granted')return false;
      const opts={body:cuerpo,tag:o.tag||'aramo',renotify:true,icon:new URL('icon.png',location.href).href,badge:new URL('icon.png',location.href).href,requireInteraction:!!o.fijo,vibrate:[160,80,160,80,240],data:{url:o.url||location.href,...(o.datos||{})}};
      if(o.callado){opts.renotify=false;opts.silent=true;delete opts.vibrate;}   // se ve, pero no suena: ya sonó la campana
      const reg=navigator.serviceWorker&&await Promise.race([navigator.serviceWorker.getRegistration(),new Promise(r=>setTimeout(()=>r(null),1500))]);
      if(reg&&reg.showNotification){await reg.showNotification(titulo,opts);return true;}
      new Notification(titulo,opts);return true;
    }catch{return false;}
  },
  async push(){
    try{
      const key=tienda().pushPublicKey;if(!key||!authUser||!supa||!navigator.serviceWorker||!window.PushManager)return false;
      const reg=await navigator.serviceWorker.ready;const raw=key.replace(/-/g,'+').replace(/_/g,'/'),b=atob(raw+'='.repeat((4-raw.length%4)%4));const appKey=Uint8Array.from([...b].map(c=>c.charCodeAt(0)));
      const sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:appKey});
      const r=await supa.from('aramo_push_subscriptions').upsert({user_id:authUser.id,subscription:sub.toJSON(),updated_at:now()},{onConflict:'user_id,subscription'});return !r.error;
    }catch{return false;}
  },
  async cerrar(tags){try{
    const reg=navigator.serviceWorker&&await navigator.serviceWorker.getRegistration();
    if(reg&&reg.getNotifications)(await reg.getNotifications()).forEach(n=>{if(tags.includes(n.tag))n.close();});
  }catch{}},
  insignia(n){try{window.aramoPOS?.contador?.(n||0);if(navigator.setAppBadge){n?navigator.setAppBadge(n):navigator.clearAppBadge();}}catch{}},
};

async function subirTienda(d){
  if(modo!=='nube'||!supa||!authUser||!authPersonal)return false;
  try{
    const r=authUser?await timeout(supa.rpc('aramo_guardar_tienda',{p_data:d}),9000):await timeout(supa.from(TABLE).upsert({id:TIENDA_ID,data:d,estado:'tienda',updated_at:d.updated},{onConflict:'id'}),9000);
    if(r.error)throw new Error(r.error.message);tiendaNube=d;return true;
  }
  catch(e){console.warn('[nube] ajustes sin subir',e.message||e);return false;}
}
function guardarTienda(cambios){
  const d={...tienda(),...cambios,updated:now()};
  tiendaLocal=d;
  // Lista completa de precios de cada tienda: la nube cobra con estos precios y no con los
  // que mande el teléfono del cliente (supabase-taller-validaciones.sql).
  try{d.listas=Object.fromEntries((d.sucursales||[]).map(s=>[s.k,Object.fromEntries(catalogo(s.k).map(p=>[p.k,+p.p||0]))]));}catch{}
  write(TKEY,d);
  try{bc&&bc.postMessage({t:'tienda',d});}catch{}
  emit('tienda');
  return subirTienda(d);
}

// ── Cobros del Mostrador → ARAMO POS (tabla aramo_pos_pendientes) ──
// Cada cobro es una fila (id = pedido|fecha del cobro, así nunca se repite). La caja activa del POS de esa tienda la registra como
// una venta más y marca registrado_at y venta. Si el Mostrador y el POS están en el mismo navegador, además va al instante
// por localStorage (aramo_pos_pend_<tienda>). Sin internet se queda en una cola (aramo_pos_nube) y se reintenta.
const PPKEY='aramo_pos_pend_',PNKEY='aramo_pos_nube';
const posRest=(q,opc={})=>fetch(SUPA_URL+'/rest/v1/aramo_pos_pendientes'+q,{...opc,headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'Content-Type':'application/json',...(opc.headers||{})},signal:AbortSignal.timeout?AbortSignal.timeout(10000):undefined});
let _posVaciando=false;
async function posVaciar(){
  if(_posVaciando)return false;_posVaciando=true;
  try{
    for(const f of read(PNKEY,[])){
      try{
        const r=await posRest('?on_conflict=id',{method:'POST',headers:{Prefer:'resolution=ignore-duplicates,return=minimal'},body:JSON.stringify({id:f.id,tienda:f.tienda,datos:f.datos})});
        if(!r.ok&&r.status!==409)throw new Error('nube '+r.status);
      }catch(e){break;}   // sin internet o sin la tabla: se reintenta más tarde
      write(PNKEY,read(PNKEY,[]).filter(x=>x.id!==f.id));
    }
  }finally{_posVaciando=false;}
  return read(PNKEY,[]).length===0;
}
function posEnviar(fila){
  const f={id:String(fila.id),tienda:fila.tienda,datos:fila.datos,creado:now()};
  const L=read(PPKEY+f.tienda,[]).filter(x=>x.id!==f.id);L.push(f);write(PPKEY+f.tienda,L.slice(-50));
  const Q=read(PNKEY,[]).filter(x=>x.id!==f.id);Q.push(f);write(PNKEY,Q.slice(-100));
  return posVaciar();
}
// Lo que el POS ya registró de esta tienda: [{id,venta,registrado_at}] (null si no hay internet o no existe la tabla)
async function posRegistradas(tienda){
  try{
    const r=await posRest('?tienda=eq.'+encodeURIComponent(tienda)+'&registrado_at=not.is.null&select=id,venta,registrado_at&order=registrado_at.desc&limit=60');
    if(!r.ok)return null;const a=await r.json();return Array.isArray(a)?a:null;
  }catch(e){return null;}
}

// ── Enlaces que llevan el encargo adentro (para WhatsApp) ──
function pack(o){
  const bytes=new TextEncoder().encode(JSON.stringify(o));
  let bin='';bytes.forEach(b=>bin+=String.fromCharCode(b));
  return btoa(bin).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
}
function unpack(s){
  try{
    const b=atob(String(s).replace(/-/g,'+').replace(/_/g,'/'));
    return JSON.parse(new TextDecoder().decode(Uint8Array.from(b,c=>c.charCodeAt(0))));
  }catch{return null;}
}
// Al cliente ('e') no le viaja lo que solo sirve en la tienda: un enlace larguísimo no abre en WhatsApp
function enlace(pagina,clave,o){
  let x=o;if(clave==='e'&&o){x={...o};delete x.textoOriginal;delete x.correcciones;}
  return new URL(pagina,location.href).href.split('#')[0]+'#'+clave+'='+pack(x);
}

// ── Utilidades compartidas ──
const rnd=n=>{const a=new Uint32Array(n);crypto.getRandomValues(a);return [...a];};
function nuevoId(){return 'e'+Date.now().toString(36)+rnd(2).map(x=>x.toString(36)).join('').slice(0,8);}
// «482 del 23 dic» (en la app se ve «482», ver codigo()). No repite ninguno de los que este aparato ya conoce.
function nuevoRef(){
  const usados=new Set(Object.values(store).map(o=>o.ref)),d=new Date().toLocaleDateString('es-CR',{day:'numeric',month:'short',timeZone:'America/Costa_Rica'}).replace(/\./g,'').replace(/-/g,' ');
  let n='';for(let i=0;i<60;i++){n=String(100+rnd(1)[0]%900);if(!usados.has(n))break;}
  return n+' del '+d;
}
function nuevoPin(){return rnd(4).map(x=>x%10).join('');}
const _nfCR=new Intl.NumberFormat('es-CR');   // uno solo (antes uno por monto)
function colones(n){return '₡'+_nfCR.format(Math.round(+n||0)).replace(/[\s  ,]/g,'.');}
function redondear5(n){return Math.round((+n||0)/5)*5;}
function qtyItem(it){return it.estado==='nohay'?0:(it.qr!=null&&it.qr!==''?+it.qr:+it.q||0);}
// El premio canjeado con hojas 🍃 se descuenta del total (nunca baja de cero).
function totalDe(o){return redondear5(Math.max(0,(o?.items||[]).reduce((t,it)=>t+qtyItem(it)*(it.pr!=null&&it.pr!==''?+it.pr:+it.p||0),0)+(+o?.retiro?.envio?.costo||0)-(+o?.premio?.valor||0)));}
function esAprox(o){return !['listo','entregado'].includes(o?.estado)&&(o?.items||[]).some(it=>it.u==='kg'&&it.qr==null);}
function telCR(t){const d=String(t||'').replace(/\D/g,'').replace(/^00/,'');return d.length===8?'506'+d:d;}
// numWA(«8888-7777» | «506 8888 7777» | «+1 305 555 1234») → el número para wa.me, o '' si no está completo. El 506 se pone solo;
// uno que ya trae 506, +506 o el de otro país va tal cual. (Uno de 8 números que empieza con 506 es de aquí: no se le quita nada.)
function numWA(t){
  const s=String(t||'').trim(),mas=/^(\+|00)/.test(s),d=s.replace(/\D/g,'').replace(/^00/,'');
  if(!mas&&d.length===8)return '506'+d;
  if(d.startsWith('506'))return d.length===11?d:'';
  return d.length>=10&&d.length<=15?d:'';
}
// verNum → cómo se enseña y se guarda: los de aquí sin el 506 («8888-7777»); los de otro país con su +
function verNum(t){const n=numWA(t);return n?(n.startsWith('506')?n.slice(3,7)+'-'+n.slice(7):'+'+n):String(t||'');}
function wa(tel,texto){const n=telCR(tel);return 'https://wa.me/'+(n||'')+'?text='+encodeURIComponent(texto);}

// ── Lealtad: hojas 🍃 ──
// Cada pedido entregado da 1 hoja por cada ₡ "porHoja" pagados (×2 si se hizo con "hojas dobles").
// Las hojas se canjean por premios (descuento en el próximo pedido). El nivel sube con las hojas ganadas.
const NIVELES=[
  {k:'semilla',n:'Semilla',e:'🌱',desde:0},
  {k:'brote',n:'Brote',e:'🌿',desde:25},
  {k:'arbol',n:'Árbol',e:'🌳',desde:100},
  {k:'cosecha',n:'Cosecha',e:'🧺',desde:250},
];
const LEALTAD_BASE={activa:true,porHoja:1000,dobles:false,premios:[
  {k:'p1',n:'₡2.500 de descuento',hojas:50,valor:2500},
  {k:'p2',n:'₡6.000 de descuento',hojas:100,valor:6000},
]};
function lealtad(){const l=tienda().lealtad||{};return{...LEALTAD_BASE,...l,porHoja:Math.max(1,+l.porHoja||LEALTAD_BASE.porHoja),premios:(Array.isArray(l.premios)?l.premios:LEALTAD_BASE.premios).filter(p=>p&&+p.hojas>0&&+p.valor>0)};}
function hojasDe(o,L=lealtad()){return L.activa?Math.floor(totalDe(o)/L.porHoja)*(+o?.hojasX||1):0;}
const telDe=o=>String(o?.cliente?.tel||'').replace(/\D/g,'').replace(/^506/,'');
// Cuenta de un cliente a partir de sus pedidos: hojas, nivel, consumo y lo que más lleva.
function cuentaCliente(pedidos){
  const L=lealtad();let ganadas=0,usadas=0,pendientes=0,gastado=0,ahorro=0,entregados=0,kilos=0;const prods={},meses={};let desde=null,ultima=null;
  (pedidos||[]).forEach(o=>{
    if(!o||o.borrado||o.estado==='cancelado')return;
    if(o.premio?.hojas){usadas+=+o.premio.hojas;ahorro+=+o.premio.valor||0;}
    const h=hojasDe(o,L);
    if(!desde||Date.parse(o.created)<Date.parse(desde))desde=o.created;
    if(!ultima||Date.parse(o.created)>Date.parse(ultima))ultima=o.created;
    if(o.estado!=='entregado'){pendientes+=h;return;}
    ganadas+=h;entregados++;const tot=totalDe(o);gastado+=tot;
    const m=String(o.entregado||o.updated||o.created).slice(0,7);meses[m]=(meses[m]||0)+tot;
    (o.items||[]).forEach(i=>{if(i.estado==='nohay')return;const q=qtyItem(i);if(i.u==='kg')kilos+=q;const x=prods[i.k]||(prods[i.k]={k:i.k,n:i.n,e:i.e,veces:0});x.veces++;});
  });
  const nivel=[...NIVELES].reverse().find(n=>ganadas>=n.desde)||NIVELES[0],sig=NIVELES[NIVELES.indexOf(nivel)+1]||null;
  return{ganadas,usadas,saldo:Math.max(0,ganadas-usadas),pendientes,gastado,ahorro,pedidos:entregados,kilos,desde,ultima,meses,
    top:Object.values(prods).sort((a,b)=>b.veces-a.veces).slice(0,5),nivel,sig,falta:sig?Math.max(0,sig.desde-ganadas):0,
    avance:sig?Math.min(1,(ganadas-nivel.desde)/(sig.desde-nivel.desde)):1};
}
// Todo el historial de pedidos (para la vista de Clientes): la nube completa, por tandas, más lo de este equipo.
async function historial(){
  if(modo==='nube'&&(!authUser||!authPersonal))return[];
  const m=new Map();
  if(modo==='nube'&&supa){
    for(let desde=0;desde<50000;desde+=1000){
      const r=await timeout(supa.from(TABLE).select('id,data').neq('id',TIENDA_ID).range(desde,desde+999),15000);
      if(r.error)throw new Error(r.error.message);
      (r.data||[]).forEach(x=>{if(x.data?.id)m.set(x.data.id,conCodigo(x.data));});
      if(!r.data||r.data.length<1000)break;
    }
  }
  Object.values(store).forEach(o=>{const c=m.get(o.id);if(!c||(o.v||0)>(c.v||0))m.set(o.id,o);});
  return [...m.values()].filter(o=>o&&!o.borrado&&o.cliente);
}

async function direcciones(){
  if(!supa||!authUser)return[];
  try{const r=await timeout(supa.from('aramo_direcciones').select('*').order('updated_at',{ascending:false}),7000);if(r.error)throw r.error;return r.data||[];}catch{return[];}
}
async function guardarDireccion(d){
  if(!supa||!authUser)return null;
  const r=await timeout(supa.rpc('aramo_guardar_direccion',{p_id:d.id||null,p_nombre:d.nombre,p_lat:d.lat,p_lng:d.lng,p_senas:d.senas||''}),7000);
  if(r.error)throw new Error(r.error.message);return r.data;
}
async function borrarDireccion(id){if(!supa||!authUser)return false;const r=await timeout(supa.from('aramo_direcciones').delete().eq('id',id),7000);if(r.error)throw new Error(r.error.message);return true;}
async function registrarEvento(tipo,data={},anonId=''){
  if(!supa)return false;
  try{const r=await timeout(supa.rpc('aramo_registrar_evento',{p_tipo:tipo,p_data:data,p_anon_id:anonId||localStorage.getItem('aramo_anon_id')||''}),5000);return !r.error;}catch{return false;}
}
// ── Garantía «¿Llegó feo? Te lo reponemos» (aramo-promos.js) ──
// El cliente no puede escribir en su pedido ya entregado: el aviso viaja como evento «reclamo» (tope de 2 KB) y la
// foto va a su carpeta de comprobantes (solo con cuenta). La tienda lee esos eventos y resuelve en el pedido (o.reclamo).
// Sin nube (modo local) el aviso queda en este navegador, así se puede probar con La Feria y Pedidos en el mismo equipo.
const RKEY='aramo_reclamos_local';
async function enviarReclamo(o,datos,file){
  if(!o?.id)throw new Error('No encuentro ese pedido');
  let foto='';
  if(file&&modo==='nube'&&supa&&authUser&&authSession){
    if(file.size>8*1024*1024)throw new Error('La foto pesa mucho (máximo 8 MB)');
    const img=await reducirImagen(file,1100);
    const blob=img?await (await fetch(img)).blob():file;
    const path=authUser.id+'/reclamo-'+o.id+'-'+Date.now()+'.jpg';
    const up=await timeout(supa.storage.from('aramo-comprobantes').upload(path,blob,{upsert:false,contentType:img?'image/jpeg':(file.type||'image/jpeg')}),15000);
    if(up.error)throw new Error('No se pudo subir la foto: '+up.error.message);
    foto=path;
  }
  const corto=s=>String(s||'').replace(/[<>]/g,'').slice(0,40);
  const ev={id:o.id,ref:corto(o.ref),suc:corto(o.sucursal),nom:corto(o.cliente?.nombre),tel:String(o.cliente?.tel||'').replace(/\D/g,'').slice(-8),
    quiere:datos.quiere==='plata'?'plata':'reponer',nota:String(datos.nota||'').replace(/[<>]/g,'').slice(0,160),
    items:(datos.items||[]).slice(0,8).map(i=>({k:corto(i.k),n:corto(i.n),e:String(i.e||'').slice(0,8),q:+i.q||0,u:corto(i.u),m:Math.round(+i.m||0)})),
    ...(foto?{foto}:{}),...(datos.cambio?{cambio:1}:{}),at:now()};
  while(JSON.stringify(ev).length>1900&&ev.items.length>1)ev.items.pop();
  if(modo==='nube'&&supa){
    const r=await timeout(supa.rpc('aramo_registrar_evento',{p_tipo:'reclamo',p_data:ev,p_anon_id:localStorage.getItem('aramo_anon_id')||''}),8000);
    if(r.error)throw new Error(r.error.message);
  }else{const L=read(RKEY,[]);L.push(ev);write(RKEY,L.slice(-60));}
  return ev;
}
// Los avisos de las últimas 3 semanas (solo el personal de la tienda los puede leer)
async function reclamos(){
  const L=read(RKEY,[]).map(d=>({...d}));
  if(modo==='nube'&&supa&&authUser&&authPersonal){
    try{
      const r=await timeout(supa.from('aramo_eventos').select('data,created_at').eq('tipo','reclamo').gte('created_at',new Date(Date.now()-21*864e5).toISOString()).order('created_at',{ascending:false}).limit(120),9000);
      if(r.error)throw r.error;
      (r.data||[]).forEach(x=>{if(x.data?.id)L.push({...x.data,at:x.created_at||x.data.at});});
    }catch(e){console.warn('[nube] reclamos',e.message||e);}
  }
  return L;
}
// Los pedidos de un número (la tienda confirma con esto el regalo del primer pedido)
async function pedidosDeTel(tel){
  const t=String(tel||'').replace(/\D/g,'').slice(-8);if(t.length!==8)return[];
  const m=new Map();Object.values(store).forEach(o=>{if(String(o?.cliente?.tel||'').replace(/\D/g,'').slice(-8)===t)m.set(o.id,o);});
  if(modo==='nube'&&supa&&authUser&&authPersonal){
    try{const r=await timeout(supa.from(TABLE).select('id,data').neq('id',TIENDA_ID).like('data->cliente->>tel','%'+t).limit(200),9000);
      if(r.error)throw r.error;(r.data||[]).forEach(x=>{if(x.data?.id&&!m.has(x.data.id))m.set(x.data.id,x.data);});}catch(e){console.warn('[nube] pedidos del número',e.message||e);}
  }
  return [...m.values()];
}
async function metricas(){
  if(!supa||!authUser||!authPersonal)return[];
  try{const r=await timeout(supa.from('aramo_eventos').select('tipo,data,created_at').order('created_at',{ascending:false}).limit(500),8000);if(r.error)throw r.error;return r.data||[];}catch{return[];}
}
async function guardarSuscripcion(d){
  if(!supa||!authUser)throw new Error('Verificá tu cuenta primero');
  const r=await timeout(supa.rpc('aramo_guardar_suscripcion',{p_id:d.id||null,p_data:d}),7000);if(r.error)throw new Error(r.error.message);return r.data;
}
async function cupoHorario(sucursal,at,limite){
  if(!supa||!limite)return true;
  try{const r=await timeout(supa.rpc('aramo_cupo_horario',{p_sucursal:sucursal,p_at:new Date(at).toISOString(),p_limite:+limite}),6000);return r.error?true:r.data!==false;}catch{return true;}
}
// Foto del comprobante SINPE en chiquito (cabe dentro del pedido) para que la tienda la vea de una vez.
function reducirImagen(file,max=900){
  return new Promise(res=>{
    if(!/^image\//i.test(file?.type||'')){res(null);return;}
    const url=URL.createObjectURL(file),im=new Image();
    im.onload=()=>{
      try{
        const k=Math.min(1,max/Math.max(im.width,im.height)),c=document.createElement('canvas');
        c.width=Math.max(1,Math.round(im.width*k));c.height=Math.max(1,Math.round(im.height*k));
        c.getContext('2d').drawImage(im,0,0,c.width,c.height);
        let d=c.toDataURL('image/jpeg',.72);if(d.length>150000)d=c.toDataURL('image/jpeg',.5);
        res(d.length<=200000?d:null);
      }catch{res(null);}
      URL.revokeObjectURL(url);
    };
    im.onerror=()=>{URL.revokeObjectURL(url);res(null);};
    im.src=url;
  });
}
// "📷 Subir el SINPE": guarda la foto en el pedido (y, con cuenta, también el original en la nube) y avisa que ya pagó.
async function enviarComprobante(file,o){
  if(!file)throw new Error('Elegí la foto del comprobante');
  if(file.size>8*1024*1024)throw new Error('La foto pesa mucho (máximo 8 MB)');
  const img=await reducirImagen(file);
  let path=null;
  if(modo==='nube'&&supa&&authUser&&authSession&&/^image\/(jpeg|png|webp|heic|heif)$|^application\/pdf$/i.test(file.type||'')&&file.size<=5*1024*1024){
    try{
      const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
      path=authUser.id+'/'+o.id+'-'+Date.now()+'.'+ext;
      const up=await timeout(supa.storage.from('aramo-comprobantes').upload(path,file,{upsert:false,contentType:file.type||'image/jpeg'}),12000);
      if(up.error)throw new Error(up.error.message);
    }catch(e){path=null;if(!img)throw e;}
  }
  if(!img&&!path)throw new Error('Subí una foto JPG o PNG del comprobante');
  const d={nombre:String(file.name||'comprobante').slice(0,80),subido:now(),...(path?{path}:{}),...(img?{img}:{})};
  await cambiar(o.id,x=>{
    x.comprobante=d;
    if(x.pago&&x.pago.estado!=='verificado'){x.pago.estado='reportado';x.pago.reportado=now();}
    x._ev={tipo:'sinpe-reportado',monto:totalDe(x),metodo:'SINPE'};
  },'cliente','Subió el comprobante del SINPE');
  return d;
}
async function subirComprobante(file,o){
  if(!supa||!authUser)throw new Error('Verificá tu cuenta primero');
  if(!file||file.size>5*1024*1024)throw new Error('El comprobante debe pesar menos de 5 MB');
  if(!/^image\/(jpeg|png|webp|heic|heif)$|^application\/pdf$/i.test(file.type||''))throw new Error('Subí una imagen o un PDF del comprobante');
  const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
  const path=authUser.id+'/'+o.id+'-'+Date.now()+'.'+ext;
  const up=await timeout(supa.storage.from('aramo-comprobantes').upload(path,file,{upsert:false,contentType:file.type||'image/jpeg'}),12000);
  if(up.error)throw new Error(up.error.message);
  const d={path,nombre:file.name,subido:now()};
  await cambiar(o.id,x=>{x.comprobante=d;},'cliente','Comprobante SINPE subido');
  return d;
}
async function comprobanteUrl(path){
  if(!supa||!authUser||!path)return null;
  try{const r=await supa.storage.from('aramo-comprobantes').createSignedUrl(path,3600);return r.data?.signedUrl||null;}catch{return null;}
}
async function subirFoto(file,k){
  if(!file||file.size>5*1024*1024)throw new Error('La foto debe pesar menos de 5 MB');
  if(!/^image\/(jpeg|png|webp|heic|heif)$/i.test(file.type||''))throw new Error('Subí una foto JPG, PNG o WebP');
  if(modo==='local'){
    if(file.size>900*1024)throw new Error('En modo local la foto debe pesar menos de 900 KB');
    const data=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error('No se pudo leer la foto'));r.readAsDataURL(file);});
    const t=tienda(),prods={...(t.prods||{})};prods[k]={...(prods[k]||{}),foto:data};guardarTienda({prods});return data;
  }
  if(!supa||!authUser||!authPersonal)throw new Error('Iniciá sesión de personal primero');
  const ext=(file.name.split('.').pop()||'jpg').toLowerCase().replace(/[^a-z0-9]/g,'')||'jpg';
  const path='productos/'+String(k||'producto').replace(/[^a-z0-9_-]/gi,'')+'-'+Date.now()+'.'+ext;
  const up=await timeout(supa.storage.from('aramo-productos').upload(path,file,{upsert:false,contentType:file.type}),12000);
  if(up.error)throw new Error(up.error.message);
  const url=supa.storage.from('aramo-productos').getPublicUrl(path).data?.publicUrl;
  if(!url)throw new Error('No se pudo obtener la URL de la foto');
  const t=tienda(),prods={...(t.prods||{})};prods[k]={...(prods[k]||{}),foto:url};
  const guardada=await guardarTienda({prods});
  if(modo==='nube'&&!guardada)throw new Error('La foto subió, pero no se guardó en la ficha');
  return url;
}

const ESTADOS=[
  {k:'nuevo',n:'Pendiente de aceptación',e:'📥',txt:'La tienda recibió tu pedido y debe aceptarlo.'},
  {k:'alistando',n:'Alistando',e:'🧑‍🌾',txt:'Están escogiendo tus productos uno por uno.'},
  {k:'listo',n:'Listo',e:'✅',txt:'Tu canasta está lista para recoger.'},
  {k:'entregado',n:'Entregado',e:'🛍️',txt:'¡Gracias por comprar en ARAMO!'},
];
const FASES=[
  {k:'enviado',n:'Enviado',e:'📤',txt:'El pedido quedó enviado y visible para la tienda.'},
  {k:'recibido',n:'Recibido por la tienda',e:'📥',txt:'La tienda lo recibió y está pesando y revisando los productos.'},
  {k:'confirmacion',n:'Confirmación',e:'🧾',txt:'La tienda preparó la cotización final y espera tu confirmación.'},
  {k:'alistando',n:'Alistando',e:'🧑‍🌾',txt:'La tienda está terminando de armar tu pedido.'},
  {k:'entregado',n:'Entregado',e:'🛍️',txt:'¡Gracias por comprar en ARAMO!'},
];
// La línea de pasos que ve el cliente son 4: Enviado → Recibido → Alistando → Entregado.
// La confirmación de la cotización ya no es un paso: es un aviso dentro de Alistando.
const PASOS4=[
  {k:'enviado',n:'Enviado',e:'📤'},
  {k:'recibido',n:'Recibido por la tienda',e:'📥'},
  {k:'alistando',n:'Alistando',e:'🧑‍🌾'},
  {k:'entregado',n:'Entregado',e:'🛍️'},
];
function paso4De(o){const f=faseDe(o);return f==='confirmacion'?'alistando':f;}
// El total es "definitivo" solo cuando el cliente confirmó la cotización de la tienda (o ya se cobró / entregó).
function definitivo(o){return !!(o?.confirmacion?.at||o?.cobro||o?.estado==='entregado');}
// Qué cambió respecto a lo que pidió el cliente (cantidades, no hay, precios)
const q0De=it=>it.q0!=null?+it.q0:+it.q||0;
const p0De=it=>it.p0!=null?+it.p0:+it.p||0;
function cambiosDe(o){
  const out=[];
  (o?.items||[]).forEach(it=>{
    const a=q0De(it),b=qtyItem(it),pa=p0De(it),pb=it.pr!=null&&it.pr!==''?+it.pr:+it.p||0,nohay=it.estado==='nohay';
    if(nohay||Math.abs(a-b)>1e-9||Math.abs(pa-pb)>.5)out.push({k:it.k,n:it.n,e:it.e,u:it.u,antes:a,ahora:b,pAntes:pa,pAhora:pb,nohay,pide:it.pide||null,nuevo:!!it.nuevo&&!(a>0),enVezDeN:it.enVezDeN||''});
  });
  return out;
}
function totalAntesDe(o){return redondear5(Math.max(0,(o?.items||[]).reduce((t,it)=>t+q0De(it)*p0De(it),0)+(+o?.retiro?.envio?.costo||0)-(+o?.premio?.valor||0)));}
// ¿Hay que pedirle al cliente que confirme el total antes de cobrar? (regla del dueño, 2026-11-27: «si le modifico el peso
// o el precio, se le reenvía la contraoferta al cliente antes de confirmar el monto total»). Vale para el Mostrador y los dos POS.
// Sí: si está esperando su confirmación; si ya confirmó pero después cambió el total; o si nunca confirmó y algo cambió.
function porConfirmar(o){
  if(!o||o.cobro||o.estado==='cancelado'||o.estado==='entregado')return false;
  if(faseDe(o)==='confirmacion')return true;
  if(o.confirmacion&&o.confirmacion.at){
    // lo que aceptó: el monto de su confirmación; si una confirmación vieja no lo trae, el de la cotización; si tampoco, vale como confirmado
    const acepto=+o.confirmacion.total||+(o.cotizacion&&o.cotizacion.total)||+o.totalFinal||0;
    return acepto>0&&Math.abs(totalDe(o)-acepto)>=1;
  }
  return cambiosDe(o).length>0;
}
function faseDe(o){
  if(o?.estado==='entregado')return 'entregado';
  const f=String(o?.fase||'');
  if(FASES.some(x=>x.k===f))return f;
  if(o?.estado==='nuevo')return 'enviado';
  if(o?.estado==='alistando')return 'recibido';
  if(o?.estado==='listo')return 'alistando';
  if(o?.estado==='entregado')return 'entregado';
  return 'enviado';
}
const PAGOS={
  sinpe:{n:'SINPE Móvil',e:'📲',txt:'Pagás con el total exacto cuando esté lista.'},
  tarjeta:{n:'Tarjeta al recoger',e:'💳',txt:'Pagás con datáfono en la tienda.'},
  efectivo:{n:'Efectivo al recoger',e:'💵',txt:'Pagás en caja cuando llegás.'},
  link:{n:'Tarjeta en línea',e:'🔗',txt:'Te llega el link de pago con el total exacto.'},
};

// La lista única de productos (catalogo-aramo.js): cuando llega lo nuevo de Surtido o del POS, se vuelve a pintar
try{if(window.ARAMO_CAT){window.addEventListener('aramo-catalogo',()=>emit('tienda'));const cargarCat=()=>window.ARAMO_CAT.cargar().catch(()=>{});setTimeout(cargarCat,300);setInterval(cargarCat,10*60e3);document.addEventListener('visibilitychange',()=>{if(!document.hidden)cargarCat();});}}catch(e){}
// ── LO DE UN DÍA ANTERIOR SIN HACER (orden del dueño, 24 dic 2026: «no los podemos perder… máxima urgencia porque era del día anterior») ──
// La regla vive SOLO aquí; la usan Pedidos, el Inicio y los dos POS. Un pedido sin terminar es «de antes» si:
//   · nadie lo ha aceptado y entró antes de las 12 de la noche de hoy (el de anoche a las 11:30 p. m. también), o
//   · ya se aceptó, pero la hora para la que era cayó en un día anterior.
// Uno aceptado ayer para hoy (o para otro día) es normal. Aquí nada se esconde, se archiva ni se cambia: solo se mira.
const _fechaD=ms=>{const x=new Date(ms);return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');};
const _hora=ms=>new Date(ms).toLocaleTimeString('es-CR',{hour:'numeric',minute:'2-digit'}).replace(/\s/g,'\u00a0');   // «11:30 p. m.» no se parte
const _iniDia=ms=>{const x=new Date(ms);x.setHours(0,0,0,0);return +x;};
// 'hoy' · 'ayer' · 'mañana' · 'el lunes 22' · 'el 3 de diciembre'
function _diaTxt(ms,ahora){
  const n=Math.round((_iniDia(ms)-_iniDia(ahora))/864e5);
  return n===0?'hoy':n===-1?'ayer':n===1?'mañana':'el '+new Date(ms).toLocaleDateString('es-CR',Math.abs(n)<7?{weekday:'long',day:'numeric'}:{day:'numeric',month:'long'}).replace(',','');
}
// «hoy a las 9:05 a. m.» · «anoche a las 11:30 p. m.» · «ayer a las 6:00 p. m.» · «el lunes 21 a las…»
function cuandoFue(t,ms){const ahora=ms||Date.now(),ini=_iniDia(ahora);return(_iniDia(t)===_iniDia(ini-1)&&new Date(t).getHours()>=(window.Calma?.dia?.CORTE||19)?'anoche':_diaTxt(t,ahora))+' a las '+_hora(t);}
// null si va al día; si no: {dia (AAAA-MM-DD del que quedó), nuevo (sin aceptar), t, txt («Entró anoche a las 11:30 p. m.»), para («Es para hoy a las 7:20 a. m.»), tarde}
function deAntes(o,ms){
  if(!o||o.borrado||o.archivado||o.prueba||!['nuevo','alistando','listo'].includes(o.estado))return null;
  const ahora=ms||Date.now(),ini=_iniDia(ahora),entro=Date.parse(o.created||o.log?.[0]?.t||0)||0,para=o.retiro?.at?Date.parse(o.retiro.at)||0:0;
  const nuevo=o.estado==='nuevo'&&entro>0&&entro<ini,tarde=para>0&&para<ini;   // (1 ene 2027) sin hora de retiro para=0: Date.parse(0) daba el año 2000 y salía «de otro día»
  if(!nuevo&&!tarde)return null;
  const t=nuevo?entro:para;
  const es=para<ahora?'Era':'Es',paraD=para?_diaTxt(para,ahora)+' a las '+_hora(para):'',paraTxt=para?es+' para '+paraD:'';
  return{dia:_fechaD(t),nuevo,t,tarde:para>0&&para<ahora,txt:nuevo?'Entró '+cuandoFue(t,ahora):paraTxt,para:nuevo?paraTxt:'',es,paraD,pidio:entro?cuandoFue(entro,ahora):''};
}
// Los de una tienda ('todas' = las dos), el que más lleva esperando primero
function antesDe(suc,ms){return Object.values(store).map(o=>({o,a:deAntes(o,ms)})).filter(x=>x.a&&(!suc||suc==='todas'||x.o.sucursal===suc)).sort((x,y)=>x.a.t-y.a.t).map(x=>x.o);}
// «de ayer» · «del lunes 22» · «de otros días» (si hay de varios)
function antesTit(L,ms){
  const d=[...new Map((L||[]).map(o=>deAntes(o,ms)).filter(Boolean).map(a=>[a.dia,a.t])).values()];
  return d.length!==1?'de otros días':('de '+_diaTxt(d[0],ms||Date.now())).replace('de el ','del ');
}

window.AramoNube={
  conectar,crear,cambiar,marcarAbierto,importar,borrarTodo,restaurar,
  get desfase(){return desfase;},
  lista:()=>Object.values(store).filter(o=>!o.borrado).sort((a,b)=>Date.parse(b.created||0)-Date.parse(a.created||0)),
  get:id=>store[id]&&!store[id].borrado?store[id]:null,
  modo:()=>modo,motivo:()=>motivo,pendientes:()=>pend.size,estadoEnvio,esperarEnvio,refrescarPedido,
  on:f=>{subs.add(f);return()=>subs.delete(f);},
  tienda,guardarTienda,catalogo,noHay,recetas,waDe,sinpeDe,sinpeDestinosDe,posEnviar,posVaciar,posRegistradas,avisos,
  pack,unpack,enlace,
  envioCfg,estimarEnvio,propuestaUber,repartirOtraVez,rangoEnvio,repartoEnvio,costoRealUber,puedeCambiar,aplicarCambioCliente,simularCambio,restaurarDeNube,rechazo,get ultimoError(){return ultimoError;},productosDe,ubiSuc,tarifaKmAprendida,distKm,
  pedirANube,llavePOS,
  nuevoId,nuevoRef,codigo,refLargo,nuevoPin,colones,redondear5,qtyItem,totalDe,esAprox,telCR,numWA,verNum,wa,
  ESTADOS,FASES,faseDe,PAGOS,NIVELES,lealtad,hojasDe,cuentaCliente,historial,telDe,
  recibioDe,cuandoFue,personaAqui,historialCambios,APARATO,FASES4:PASOS4,paso4De,definitivo,cambiosDe,totalAntesDe,porConfirmar,sincronizar,enviarComprobante,DEV,setQuien:f=>{quienFn=f;},
  authEstado,actualizarCuenta:refrescarAuth,registrarCorreo,entrarCorreo,recuperarCorreo,enviarCodigo,verificarCodigo,salir,direcciones,guardarDireccion,borrarDireccion,
  deAntes,antesDe,antesTit,
  registrarEvento,metricas,enviarReclamo,reclamos,pedidosDeTel,guardarSuscripcion,cupoHorario,subirComprobante,comprobanteUrl,subirFoto,
};
})();
