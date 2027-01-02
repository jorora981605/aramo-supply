/* ══════════════════════════════════════════════════════════════════════
   ARAMO Taller — premium y simple (2026-10-10).
   Inicio: saludo, buscador (o lista dictada), todas las categorías a la
   vista y productos en tarjetas grandes; el + se abre en − cantidad +.
   El pedido en curso se ve arriba como tarjeta en vivo.
   Después, un paso a la vez: Tu canasta → Entrega → Datos → Pago, con un
   solo botón abajo. "↺ Reiniciar" vacía todo (con Deshacer).
   Tocar un producto abre su ventana: cantidad libre y unidad (kilo o unidad).
   Mi perfil: tarjeta de socio con hojas 🍃 y nivel, consumo y premios.
   Tu pedido: estado en vivo y siempre "‹ Volver a la tienda".

   La lógica es la de siempre: catálogo de la vitrina, recetas que se
   escalan, lista escrita o dictada, retiro/carro/envío con Uber, pagos,
   AramoNube en vivo y cola local para pedidos pendientes.
   ══════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
const CFG=window.ARAMO_CANASTA,N=window.AramoNube;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm=s=>String(s||'').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
// Todo producto sale en orden alfabético (dueño, 1 ene 2027), sin importar tildes ni mayúsculas. El orden de las CATEGORÍAS no cambia.
const porNombre=(a,b)=>String(a?.n||'').localeCompare(String(b?.n||''),'es',{sensitivity:'base',numeric:true});
const buzz=p=>{try{if(navigator.userActivation?.hasBeenActive!==false)navigator.vibrate&&navigator.vibrate(p);}catch{}};
const MINI=/[?&]mini=1/.test(location.search);
const DESK=window.matchMedia('(min-width: 1000px)');
let _installPrompt=null;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();_installPrompt=e;window.__aramoInstallPrompt=e;render?.();});
window.addEventListener('appinstalled',()=>{_installPrompt=null;window.__aramoInstallPrompt=null;});
const LS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d;}catch{return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
const ANON_ID=LS.get('aramo_anon_id',null)||('a'+Date.now().toString(36)+Math.random().toString(36).slice(2,9));LS.set('aramo_anon_id',ANON_ID);
const track=(tipo,data={})=>{try{N.registrarEvento?.(tipo,data,ANON_ID);}catch{}};
// Adquisición medible: cada cliente puede compartir una invitación con un código corto.
const REF_PARAM=String(new URLSearchParams(location.search).get('ref')||'').replace(/[^a-z0-9_-]/gi,'').slice(0,32);
const REF_CODE=LS.get('cn_ref_code','')||('AR'+ANON_ID.slice(-6).toUpperCase());LS.set('cn_ref_code',REF_CODE);
const REF_SAVED=LS.get('cn_ref_from',null),REF_FROM=REF_SAVED&&typeof REF_SAVED==='object'?((Date.now()-(+REF_SAVED.at||0)<30*864e5)?String(REF_SAVED.code||''): ''):String(REF_SAVED||REF_PARAM);
if(REF_PARAM&&REF_PARAM!==REF_CODE){LS.set('cn_ref_from',REF_PARAM);setTimeout(()=>track('referral_visit',{ref:REF_PARAM}),0);}
function linkInvitacion(){const u=new URL(location.href);u.searchParams.delete('ref');u.searchParams.set('ref',REF_CODE);u.hash='';return u.toString();}
async function compartirARAMO(){
  const url=linkInvitacion(),text='Estoy pidiendo frutas y verduras en ARAMO 🧺. Probá La Feria desde el celular:';
  track('referral_share',{code:REF_CODE});
  if(navigator.share){try{await navigator.share({title:'La Feria de ARAMO',text,url});return;}catch(e){if(e?.name==='AbortError')return;}}
  abrir(N.wa('',text+' '+url));
}
window.addEventListener('error',e=>track('client_error',{message:String(e.message||'Error').slice(0,240),file:String(e.filename||'').slice(-120),line:e.lineno||0}));
window.addEventListener('unhandledrejection',e=>track('client_error',{message:String(e.reason?.message||e.reason||'Promise rechazada').slice(0,240)}));
const $c=N.colones;
const $t=n=>+n>0?$c(n):'Al pesar';   // un total sin ningún precio puesto (tienda recién estrenada, 28 dic 2026): nunca «₡0»
// Fotos reales de los productos (canasta-fotos.js); si un producto no tiene, se usa su emoji.
const FOTOS=window.ARAMO_FOTOS||{};
let FOTOS_EXTRA={};
function cargarFotosExtra(){try{FOTOS_EXTRA=Object.fromEntries(Object.entries(N.tienda().prods||{}).filter(([,p])=>p?.foto).map(([k,p])=>[k,{f:p.foto,t:'foto'}]));}catch{FOTOS_EXTRA={};}}
N.on?.(tipo=>{if(tipo==='tienda'){cargarFotosExtra();_cat=null;}});setTimeout(cargarFotosExtra,0);
// Las fotos ya están guardadas en el teléfono (service-worker.js): se cargan enseguida, sin esperar a verlas.
function foto(k,e,cls=''){k=claveBase(k);const f=FOTOS_EXTRA[k]||FOTOS[k];return f?`<img class="ft ${f.t||'foto'}${cls?' '+cls:''}" src="${esc(f.f)}" alt="" draggable="false">`:`<span class="em${cls?' '+cls:''}">${e||'🧺'}</span>`;}

const C={
  paso:'armar',actual:null,pasillo:null,q:'',parse:null,verRecetas:false,recCat:'todas',ultimo:null,pulso:false,
  cesta:LS.get('cn_cesta',{}),
  retiro:Object.assign({suc:null,modo:'asap',dia:0,hora:null,carro:false,placa:'',entrega:'tienda',ubi:null,senas:'',visto:false},LS.get('cn_retiro',{})),
  perfil:Object.assign({nombre:'',tel:'',correo:''},LS.get('cn_perfil',{})),
  pago:Object.assign({metodo:'sinpe',conCuanto:0},LS.get('cn_pago',{})),infoOpen:!!LS.get('cn_info_open',false),
  factura:Object.assign({quiere:false,tipo:'fisica',cedula:'',nombre:'',correo:''},LS.get('cn_factura',{})),consent:LS.get('cn_consent',false),
  sust:LS.get('cn_sust','avisar'),
  nota:LS.get('cn_nota',''),
  mis:LS.get('cn_mis',[]),
  personas:LS.get('cn_personas',4),
  premio:LS.get('cn_premio',null),
  cambio:LS.get('cn_cambio',null),wa:LS.get('aramo_wa_envio',null),authEmail:'',authPassword:'',direcciones:[],installReady:false,
  animGrid:true,toque:null,
};
// "Al carro" es lo mismo que recoger en tienda: ya no es una opción aparte
if(C.retiro.entrega==='carro'){C.retiro.entrega='tienda';C.retiro.carro=false;}
function guardar(){
  LS.set('cn_cesta',C.cesta);LS.set('cn_retiro',C.retiro);LS.set('cn_perfil',C.perfil);LS.set('cn_pago',C.pago);
  LS.set('cn_sust',C.sust);LS.set('cn_nota',C.nota);LS.set('cn_mis',C.mis);LS.set('cn_personas',C.personas);LS.set('cn_premio',C.premio);
  LS.set('cn_factura',C.factura);
  LS.set('cn_consent',C.consent);
  LS.set('cn_info_open',C.infoOpen);
  LS.set('cn_cambio',C.cambio);
  if(C.wa&&!C.cambio&&!Object.keys(C.cesta).length)C.wa=null;   // canasta vacía: el mensaje pegado ya no es de este pedido
  LS.set('aramo_wa_envio',C.wa);
}

// ══════════════ Vitrina ══════════════
const T=()=>N.tienda();
let _cat=null;
function cat(){return _cat||(_cat=N.catalogo(C.retiro.suc).filter(p=>!p.oculto));}
const prod=k=>{k=claveBase(k);return cat().find(p=>p.k===k);};
const RECETAS=()=>[...N.recetas()].sort(porNombre);
// "Para completar": lo que suele ir con lo que ya está en la canasta (según el recetario)
function sugerencias(){
  const en=new Set(Object.keys(C.cesta).map(claveBase));if(!en.size)return [];
  const puntos={};
  RECETAS().forEach(r=>{
    const ks=r.items.map(i=>i[0]),comun=ks.filter(k=>en.has(k)).length;
    if(!comun)return;
    ks.forEach(k=>{if(!en.has(k))puntos[k]=(puntos[k]||0)+comun;});
  });
  return Object.entries(puntos).sort((a,b)=>b[1]-a[1]).map(([k])=>prod(k)).filter(p=>p&&!p.agotado).slice(0,4).sort(porNombre);
}

// ══════════════ Cantidades y textos ══════════════
function fq(n){
  n=+n||0;
  if(Number.isInteger(n))return String(n);
  const w=Math.floor(n),f=+(n-w).toFixed(2),fr={.25:'¼',.5:'½',.75:'¾'}[f];
  return fr?(w||'')+fr:String(+n.toFixed(2)).replace('.',',');
}
const UNI={caja:['caja','cajas'],racimo:['racimo','racimos'],kg:['kg','kg'],unid:['unid.','unid.'],rollo:['rollo','rollos'],paquete:['paquete','paquetes'],bolsita:['bolsita','bolsitas'],bolsa:['bolsa','bolsas'],'cartón':['cartón','cartones'],frasco:['frasco','frascos'],botella:['botella','botellas']};
const fu=(u,q)=>(UNI[u]||[u,u])[q===1?0:1];
const qtxt=(q,u)=>fq(q)+' '+fu(u,q);
const porU=p=>+p.p>0?$c(p.p)+(p.u==='kg'?'/kg':p.u==='unid'?' c/u':'/'+fu(p.u,1)):p.libre?'Precio por confirmar':'Precio al pesar'; // sin precio todavía: la tienda lo pone al alistar
const _nfKg=new Intl.NumberFormat('es-CR',{maximumFractionDigits:2});const kg=n=>_nfKg.format(Math.round((+n||0)*100)/100);
const MAD={hoy:'Para comer hoy',semana:'Para la semana',verde:'Bien verde'};
const SUST={avisar:{e:'📞',n:'Avisame'},similar:{e:'🔁',n:'Algo parecido'},quitar:{e:'✖️',n:'Quitalo'}};

// ══════════════ Canasta ══════════════
// Cada producto se cobra en su unidad (p.u). Si tiene peso aproximado por unidad (pu, en kg),
// el cliente también puede pedirlo por kilo o por unidad: la tienda cobra lo que pese o cuente.
// En la canasta, q va en la unidad que eligió el cliente (u) y qb en la unidad de cobro.
const limpiaQ=(q,u)=>{q=+q||0;if(q<=0)return 0;q=Math.min(q,500);   // la nube no acepta más de 500 (aramo_item_precio)
  return u==='kg'?Math.max(.05,Math.round(q*100)/100):Math.max(1,Math.round(q));};
// Unidad «por confirmar» (2026-12-22): el cliente puede pedir cualquier producto en la unidad que quiera (30 unidades de canela,
// 2 cajas de tomate). Si no hay cómo pasarla a la unidad de cobro, NO se inventa un precio: esa línea va en ₡0 «por confirmar»
// (igual que lo que no tiene precio) y la tienda le pone el precio al alistar. En el pedido lleva la clave «producto~unidad»,
// para que ni la nube ni la caja le apliquen el precio por kilo.
const U_COD={kg:'kg',unid:'un',rollo:'ro',caja:'ca',paquete:'pq',bolsa:'bo',bolsita:'bt','cartón':'ct',frasco:'fr',botella:'bl',racimo:'ra'};
const COD_U=Object.fromEntries(Object.entries(U_COD).map(([u,c])=>[c,u]));
const claveBase=k=>String(k||'').split('~')[0];
const unidadLibreDe=k=>COD_U[String(k||'').split('~')[1]]||'';
const esLibre=(p,u)=>!!(p&&u&&U_COD[u]&&String(p.k).length<=37&&!unidadesDe(p).includes(u));
const conUnidad=(p,u)=>esLibre(p,u)?{...p,u,p:0,pu:0,s:u==='kg'?.5:1,uCobro:p.u,libre:true}:p;
const NOM_U={kg:'Kilos',unid:'Unidades',rollo:'Rollos',caja:'Cajas',paquete:'Paquetes',bolsa:'Bolsas',bolsita:'Bolsitas','cartón':'Cartones',frasco:'Frascos',botella:'Botellas',racimo:'Racimos'};
// Las unidades que se ofrecen al editar: primero las que ya tienen precio
const unidadesEditar=(p,act)=>[...new Set([...unidadesDe(p),...['kg','unid','rollo','caja','paquete','bolsa'].filter(u=>esLibre(p,u)),...(act&&(act===p.u||esLibre(p,act))?[act]:[])])];
function unidadesDe(p){const L=[p.u];if(+p.pu>0&&(p.u==='kg'||p.u==='unid'))L.push(p.u==='kg'?'unid':'kg');return L;}
const unidadDe=(p,u)=>unidadesDe(p).includes(u)?u:p.u;
// Todo producto debe abrir con un paso utilizable, incluso si llega del POS sin
// paso guardado. Así un toque en «Agregar» no deja una cantidad vacía.
const pasoU=(p,u)=>u===p.u?(+p.s|| (u==='kg'?.5:1)):(u==='kg'?.5:1);
function aBase(p,q,u){if(!u||u===p.u||!(+p.pu>0))return q;return limpiaQ(p.u==='kg'?q*p.pu:q/p.pu,p.u);}
function deBase(p,qb,u){if(!u||u===p.u||!(+p.pu>0))return qb;return limpiaQ(u==='unid'?qb/p.pu:qb*p.pu,u);}
function linea(k){const v=C.cesta[k],p=v&&conUnidad(prod(k),v.u);if(!p||!v)return null;const u=unidadDe(p,v.u),q=limpiaQ(v.q,u);return q>0?{k,p,...v,u,q,qb:aBase(p,q,u)}:null;}
function cestaItems(){return Object.keys(C.cesta).map(linea).filter(Boolean).sort((a,b)=>porNombre(a.p,b.p)||String(a.u).localeCompare(b.u));}
// lo último que se echó a la canasta (su foto va en la barra del pie): el orden en que se agregó, no el alfabético
const ultimoPuesto=()=>Object.keys(C.cesta).reverse().map(linea).find(Boolean);
function cestaTotal(){return N.redondear5(disponibles().reduce((t,x)=>t+x.qb*x.p.p,0));}
// Lo que se agota puede seguir en la canasta, pero se ve como agotado, no se cobra ni va en el pedido.
const disponibles=()=>cestaItems().filter(x=>!x.p.agotado);
const agotadosEnCesta=()=>cestaItems().filter(x=>x.p.agotado);
function avisoAgotados(){const a=agotadosEnCesta();return a.length?`<p class="aviso-agotado" role="status">⚠️ Se agotó: <b>${a.map(x=>esc(x.p.n)).join(', ')}</b>. No va en tu pedido ni se cobra.</p>`:'';}
let _agot=null;
function avisarAgotados(){const a=agotadosEnCesta(),nuevos=_agot?a.filter(x=>!_agot.has(x.k)):[];_agot=new Set(a.map(x=>x.k));if(nuevos.length)toast('⚠️ Se agotó '+nuevos.map(x=>x.p.n).join(', ')+': no va en tu pedido');}
const cestaN=()=>cestaItems().length;
const cestaPeso=()=>cestaItems().reduce((t,x)=>t+(x.u==='kg'?x.q:x.p.u==='kg'?x.qb:0),0);
function setQ(k,q){
  const c=C.cesta[k]||{},p=conUnidad(prod(k),c.u);if(!p)return;
  q=limpiaQ(q,unidadDe(p,c.u));
  if(q<=0)delete C.cesta[k];else C.cesta[k]={...c,q};
  guardar();
}
// suma en la unidad de cobro (recetas y listas) respetando la unidad que ya eligió el cliente
function sumar(k,qb){const p=prod(k);if(!p)return;k=p.k;const c=C.cesta[k]||{},u=unidadDe(p,c.u);C.cesta[k]={...c,q:limpiaQ((+c.q||0)+deBase(p,qb,u),u)};}

// Dos unidades del mismo producto que no se pueden pasar una a otra (2 cajas y 1 kg de tomate) son DOS renglones, en la canasta y en
// el pedido: «tomate» y «tomate~ca». Así nada queda escondido en una nota y la nube lo recibe como un producto más.
const claveDe=(p,u)=>esLibre(p,u)?p.k+'~'+U_COD[u]:p.k;
// Suma a la canasta en la unidad que sea: en la misma se suma, en otra que se puede pasar se pasa, y si no, va en su propio renglón
function sumarEn(k,q,u){
  const p=prod(k);if(!p||!(q>0))return;
  const kk=claveDe(p,u),c=C.cesta[kk],hay=c&&+c.q>0;
  if(!hay){C.cesta[kk]={...(c||{}),q:limpiaQ(q,u),...(u!==p.u?{u}:{})};if(u===p.u)delete C.cesta[kk].u;return;}
  if(kk!==p.k||unidadDe(p,c.u)===u)c.q=limpiaQ(+c.q+q,u);
  else sumar(kk,aBase(p,q,u));
}

// ══════════════ Pedidos del cliente ══════════════
const misPedidos=()=>C.mis.map(id=>N.get(id)).filter(Boolean);
// Un pedido que la tienda rechazó (o que el cliente rechazó) se sigue viendo un día para que no desaparezca sin explicación.
const pedidosVisibles=()=>misPedidos().filter(o=>o.estado!=='cancelado'||(o.rechazo&&Date.now()-Date.parse(o.updated||0)<864e5)).sort((a,b)=>Date.parse(b.created||0)-Date.parse(a.created||0)).slice(0,5);
const activo=()=>misPedidos().filter(o=>!['entregado','cancelado'].includes(o.estado))[0]||null;
const ultimoEntregado=()=>misPedidos().find(o=>o.estado==='entregado')||null;
const ultimoPedido=()=>misPedidos().find(o=>o.estado!=='cancelado')||null;
const abierto=o=>!['entregado','cancelado'].includes(o.estado);
const rechazadoHoy=o=>o.estado==='cancelado'&&!!o.rechazo&&Date.now()-Date.parse(o.updated||0)<864e5;
const nuevosPrimero=(a,b)=>Date.parse(b.created||0)-Date.parse(a.created||0);
const porVer=()=>misPedidos().filter(o=>abierto(o)||rechazadoHoy(o)).sort(nuevosPrimero);
// Lo que el pedido necesita del cliente ('' si nada): es el que sale primero en el Inicio y en «Mis pedidos»
function necesita(o){
  if(!abierto(o))return '';
  if(N.faseDe?.(o)==='confirmacion')return 'Revisá el total';
  if((o.items||[]).some(i=>i.subPropuesta&&!i.subAceptada))return 'Te proponen un cambio';
  const m=o.pago||{};
  if(m.metodo==='sinpe'&&m.estado==='pendiente'&&!o.comprobante&&(o.estado==='listo'||(o.estado==='alistando'&&N.definitivo?.(o))))return 'Falta tu SINPE';
  if(o.estado==='listo'&&o.recibidoTienda&&!o.recibidoCliente)return '¿Ya lo recibiste?';
  return '';
}
function avance(o){const it=o.items||[],r=it.filter(x=>x.estado==='listo'||x.estado==='nohay').length;return{r,n:it.length};}
const pesoReal=o=>(o.items||[]).reduce((t,i)=>t+(i.u==='kg'&&i.estado==='listo'?+(i.qr??i.q)||0:0),0);
const suc=k=>(T().sucursales||[]).find(s=>s.k===k);
const sucs=()=>(T().sucursales||[]).filter(s=>s.activa!==false);

// Hora de Costa Rica (UTC−6 todo el año) aunque el teléfono esté en otra zona horaria, y
// corregida con la hora de la nube si el reloj del teléfono está corrido (N.desfase).
const ahora=()=>new Date(Date.now()+(+N.desfase||0));
const CR=d=>{const x=new Date(+new Date(d)-216e5);return{y:x.getUTCFullYear(),mo:x.getUTCMonth(),d:x.getUTCDate(),h:x.getUTCHours(),mi:x.getUTCMinutes()};};
const desdeCR=(y,mo,d,min)=>new Date(Date.UTC(y,mo,d,0,min)+216e5); // ese día y minuto en Costa Rica
const TZ={timeZone:'America/Costa_Rica'};
function fechaClave(d=ahora()){const p=CR(d);return p.y+'-'+String(p.mo+1).padStart(2,'0')+'-'+String(p.d).padStart(2,'0');}
function horarioDe(s,d=ahora()){
  if((T().feriados||[]).includes(fechaClave(d)))return null;
  const special=T().horariosEspeciales?.[fechaClave(d)];
  if(special?.cerrada)return null;
  return{abre:special?.abre||s?.abre,cierra:special?.cierra||s?.cierra};
}
function distKm(a,b){if(!a||!b)return null;const R=6371,rad=x=>x*Math.PI/180,da=rad(b.lat-a.lat),dl=rad(b.lng-a.lng);return 2*R*Math.asin(Math.sqrt(Math.sin(da/2)**2+Math.cos(rad(a.lat))*Math.cos(rad(b.lat))*Math.sin(dl/2)**2));}
// Estimado del envío con Uber (aramo-nube.js estimarEnvio): uber = lo que cuesta, cliente = lo que pagás vos (va en el pedido
// como "costo"), tienda = lo que pone ARAMO. Depende de lo que llevás en la canasta (pedido chico: el envío es todo del cliente).
function envioEstimado(s,u,prod){
  const e=N.estimarEnvio(s,u,prod==null?cestaTotal():prod);
  return{...N.envioCfg(),...e,costo:Math.max(0,+e.cliente||0)};
}
const _nfKm=new Intl.NumberFormat('es-CR');const kmTxt=k=>_nfKm.format(Math.round((+k||0)*10)/10);
const cumpleMinimo=()=>{const m=+T().envioConfig?.minimo||0;return cestaTotal()>=m;};

// ══════════════ Horarios ══════════════
const hm=s=>{const [h,m]=String(s||'0:0').split(':').map(Number);return h*60+(m||0);};
const lead=()=>+T().alistadoMin||40;
const minsHoy=()=>{const p=CR(ahora());return p.h*60+p.mi;};
function aFecha(dia,min){const p=CR(ahora());return desdeCR(p.y,p.mo,p.d+dia,min);}
function abierta(s,d=ahora()){const h=horarioDe(s,d);if(!h)return false;const p=CR(d),m=p.h*60+p.mi;return m>=hm(h.abre)&&m<hm(h.cierra);}
function asap(s){const h=horarioDe(s);if(!h)return null;let m=Math.max(minsHoy(),hm(h.abre))+lead();m=Math.ceil(m/5)*5;return m>hm(h.cierra)?null:aFecha(0,m);}
function slots(s,dia){
  const ref=aFecha(dia,0),h=horarioDe(s,ref);if(!h)return[];
  let m=hm(h.abre)+lead();
  if(dia===0)m=Math.max(m,minsHoy()+Math.max(60,lead())); // programar para hoy: desde una hora después de ahora (dueño, 2026-12-22)
  m=Math.ceil(m/30)*30;
  const out=[];for(;m<=hm(h.cierra);m+=30){const at=aFecha(dia,m),lim=+T().capacidadPorHora||0;if(lim&&N.lista().filter(o=>o.sucursal===s.k&&!['cancelado','entregado'].includes(o.estado)&&Math.abs(Date.parse(o.retiro?.at||0)-+at)<3600000).length>=lim)continue;out.push(at);}
  return out;
}
const fh=d=>new Date(d).toLocaleTimeString('es-CR',{hour:'numeric',minute:'2-digit',...TZ});
function fdia(d){
  const dia=x=>Math.floor((+new Date(x)-216e5)/864e5),b=new Date(d);
  const n=dia(b)-dia(ahora());
  return n===0?'hoy':n===1?'mañana':n===-1?'ayer':b.toLocaleDateString('es-CR',{weekday:'long',day:'numeric',month:'short',...TZ});
}
const cuando=d=>fdia(d)+' a las '+fh(d);
// «Lo antes posible»: la hora es aproximada (puede salir antes y la tienda lo confirma por mensaje)
const cuandoDe=o=>o.retiro?.modo==='asap'?fdia(o.retiro.at)+', más o menos a las '+fh(o.retiro.at):cuando(o.retiro.at);
// Una hora de hoy ya escogida no se le corre al cliente mientras revisa su canasta: vale mientras la tienda alcance a alistar
function sigueValida(s,h){const x=horarioDe(s,h);return !!x&&fechaClave(h)===fechaClave()&&+h>=+ahora()+lead()*6e4&&+h<=+aFecha(0,hm(x.cierra));}
function asegurarRetiro(){
  const r=C.retiro;
  if(!suc(r.suc)||suc(r.suc).activa===false)r.suc=(sucs().find(x=>abierta(x))||sucs()[0])?.k||null;
  const s=suc(r.suc);if(!s)return;
  if(T().envioConfig?.activa===false&&r.entrega==='envio')r.entrega='tienda';
  if(r.modo==='asap'&&!asap(s))r.modo='prog';
  if(r.modo==='prog'){
    const h=r.hora?new Date(r.hora):null;
    if(!h||+h<+ahora()||!slots(s,r.dia).some(x=>+x===+h)&&!sigueValida(s,h)){
      if(!slots(s,r.dia).length&&r.dia===0)r.dia=1;
      r.hora=(slots(s,r.dia)[0]||null)?.toISOString()||null;
    }
  }
  if(r.entrega==='carro')r.entrega='tienda';
  if(r.entrega==='envio'&&T().envio===false)r.entrega='tienda';
  r.carro=r.entrega==='carro';
}
function horaRetiro(){
  const s=suc(C.retiro.suc);if(!s)return null;
  if(C.retiro.modo==='asap')return asap(s);
  const h=C.retiro.hora?new Date(C.retiro.hora):null;
  return h&&+h>+ahora()?h:null;
}

// ══════════════ Entrega ══════════════
const esEnvio=()=>C.retiro.entrega==='envio';
function entregaTxt(r){return r?.envio||r?.entrega==='envio'?'🛵 Envío con Uber':r?.carro?'🚗 Al carro'+(r.placa?' ('+r.placa+')':''):'🚶 En la tienda';}
const mapaUrl=u=>'https://www.google.com/maps/search/?api=1&query='+u.lat+','+u.lng;
function mapaEmbed(u){const d=.0035;return `https://www.openstreetmap.org/export/embed.html?bbox=${u.lng-d},${u.lat-d},${u.lng+d},${u.lat+d}&layer=mapnik&marker=${u.lat},${u.lng}`;}
function leerCoords(txt){
  const m=String(txt||'').match(/(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/);
  if(!m)return null;
  const lat=+m[1],lng=+m[2];
  return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng,acc:null}:null;
}
function tomarUbicacion(){
  if(!navigator.geolocation){toast('Este teléfono no comparte ubicación; pegá un link de Google Maps');return;}
  toast('📍 Buscando tu ubicación…');
  navigator.geolocation.getCurrentPosition(p=>{
    C.retiro.ubi={lat:+p.coords.latitude.toFixed(6),lng:+p.coords.longitude.toFixed(6),acc:Math.round(p.coords.accuracy||0)};
    guardar();buzz(15);toast('📍 Ubicación lista');C.pulso=true;render();
  },e=>{toast(e.code===1?'Permití la ubicación en tu navegador o pegá un link de Google Maps':'No pudimos ubicarte; probá de nuevo o pegá un link');},{enableHighAccuracy:true,timeout:15000,maximumAge:60000});
}

function cargarDirecciones(){
  if(!N.authEstado?.().verificado)return;
  N.direcciones?.().then(r=>{C.direcciones=r||[];if(C.paso==='entrega'&&!C.actual)render();});
}
function guardarDireccionActual(){
  const u=C.retiro.ubi;if(!u)return;
  const nombre=prompt('¿Cómo querés llamar esta dirección?','Casa');if(!nombre?.trim())return;
  N.guardarDireccion({nombre:nombre.trim(),lat:u.lat,lng:u.lng,senas:C.retiro.senas||''}).then(()=>{toast('📍 Dirección guardada');cargarDirecciones();}).catch(e=>toast(e.message||'No se pudo guardar'));
}

// ══════════════ Qué falta (nunca un botón muerto sin explicación) ══════════════
const telDig=t=>String(t||'').replace(/\D/g,'').replace(/^506/,'');
const fmtTel=t=>{const d=telDig(t);return d.length===8?d.slice(0,4)+'-'+d.slice(4):d;};
function authMeta(){const a=N.authEstado?.()||{},m=a.user?.user_metadata||{};return{a,m};}
function sincronizarPerfilAuth(){
  const {a,m}=authMeta();if(!a.user)return;
  const n=String(m.full_name||m.name||'').trim(),t=telDig(m.phone||m.telefono||''),e=String(a.email||'').trim();let cambio=false;
  if(n&&!C.perfil.nombre){C.perfil.nombre=n;cambio=true;}
  if(t&&telDig(C.perfil.tel).length!==8){C.perfil.tel=t;cambio=true;}
  if(e&&!C.perfil.correo){C.perfil.correo=e;C.authEmail=e;cambio=true;}
  if(cambio)guardar();
}
const perfilNombre=()=>{sincronizarPerfilAuth();return String(C.perfil.nombre||'').trim();};
const perfilTelefono=()=>String(C.perfil.tel||'').trim();
const perfilCorreo=()=>String(C.perfil.correo||C.authEmail||N.authEstado?.().email||'').trim();
const perfilOk=()=>perfilNombre().length>=2&&telDig(perfilTelefono()).length===8;
function faltaArmar(){return disponibles().length?null:{m:cestaN()?'Lo de tu canasta se agotó: agregá otro producto':'Agregá al menos un producto',b:'Agregá un producto para enviar el pedido',p:'armar',f:'tlBuscar'};}
function faltaRetiro(){
  if(!suc(C.retiro.suc))return{m:'Elegí la tienda',b:'Elegí la tienda para enviar el pedido',p:'entrega',f:'tlSecSuc'};
  if(!horaRetiro())return{m:'Elegí la hora',b:'Elegí la hora para enviar el pedido',p:'entrega',f:'tlSecHora'};
  if(esEnvio()&&!C.retiro.ubi)return{m:'Falta tu ubicación para el envío',b:'Compartí tu ubicación para el envío',p:'entrega',f:'tlUbiBtn'};
  if(esEnvio()&&T().envioConfig?.activa===false)return{m:'El envío a domicilio no está disponible hoy',b:'El envío no está disponible hoy',p:'entrega',f:'tlSecEntrega'};
  if(esEnvio()&&C.retiro.ubi){const e=envioEstimado(suc(C.retiro.suc),C.retiro.ubi);if(e.fuera)return{m:`Esta dirección queda fuera de la zona (${e.radioKm} km)`,b:'Fuera de la zona · elegí retiro en tienda',p:'entrega',f:'tlSecUbi'};if(e.minimo>0&&!cumpleMinimo())return{m:`El pedido mínimo a domicilio es ${$c(e.minimo)}`,b:`Pedido mínimo a domicilio ${$c(e.minimo)}`,p:'canasta',f:'tlSecCesta'};}
  return null;
}
function faltaDatos(){
  if(perfilNombre().length<2)return{m:'Escribí el nombre de contacto',b:'Escribí tu nombre para enviar el pedido',p:'datos',f:'tlDatosNom'};
  if(telDig(perfilTelefono()).length!==8)return{m:'Escribí un teléfono de contacto de 8 números',b:'Escribí tu teléfono para enviar el pedido',p:'datos',f:'tlDatosTel'};
  return null;
}
// Factura electrónica: tipo de cédula, número, nombre y correo (el CABYS va en cada producto, lo llena la tienda)
const FAC_TIPOS=[['fisica','Persona física',[9]],['juridica','Persona jurídica',[10]],['dimex','Extranjero (DIMEX)',[11,12]]];
const cedulaDig=t=>String(t||'').replace(/\D/g,'');
function faltaFactura(){
  const f=C.factura;if(!f.quiere)return null;
  const tp=FAC_TIPOS.find(x=>x[0]===f.tipo)||FAC_TIPOS[0],d=cedulaDig(f.cedula);
  if(!tp[2].includes(d.length))return{m:`La cédula de la factura lleva ${tp[2].join(' o ')} números`,b:'Revisá la cédula de la factura',p:'pago',f:'tlCedula'};
  if(String(f.nombre||'').trim().length<3)return{m:'Escribí el nombre para la factura',b:'Escribí el nombre de la factura',p:'pago',f:'tlFacNom'};
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(f.correo||'').trim()))return{m:'Escribí un correo válido para la factura',b:'Escribí el correo de la factura',p:'pago',f:'tlCorreo'};
  return null;
}
const faltaPago=()=>faltaFactura();
// El aviso de privacidad y las condiciones se aceptan UNA vez, al crear la cuenta (dueño, 1 ene 2027): pedir ya no depende de eso.
// El pedido dice que alguien aceptó solo si de verdad aceptó, con la fecha y la versión de ese momento.
const CONSENT_V='2026-10-18';
function aceptado(){
  const m=N.authEstado?.().user?.user_metadata?.consentimiento,c=m&&m.at?m:C.consent;
  return c&&c.at?{at:c.at,version:c.version||CONSENT_V}:null;
}
const faltaAlgo=()=>faltaArmar()||faltaRetiro()||faltaDatos()||faltaPago();
// A qué bloque de "Tu canasta" pertenece cada falta (factura y privacidad viven en "Tus datos")
const BLOQUE_DE={armar:'armar',canasta:'canasta',entrega:'entrega',datos:'datos',pago:'datos'};
// Lleva al bloque que falta (en "Tu canasta"), lo sacude y lo deja marcado con su pastilla roja "Falta".
function avisarFalta(x){
  toast(x.m);buzz([40,40,40]);
  const b=BLOQUE_DE[x.p]||'canasta';
  if(b==='armar'){ir('armar');setTimeout(()=>{const el=$('tlBuscar');if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('falta');setTimeout(()=>el.classList.remove('falta'),1600);}},160);return;}
  if(C.actual||C.paso!=='canasta')ir('canasta');else render();
  setTimeout(()=>{const el=$('tlBl_'+b);if(el){el.scrollIntoView({block:'center',behavior:'smooth'});el.classList.add('falta');setTimeout(()=>el.classList.remove('falta'),1600);}},160);
}
// Dentro de Entrega o de Tus datos: avisa qué falta y marca el campo, sin salir de la pantalla.
function marcarCampo(x){
  toast(x.m);buzz([40,40,40]);
  setTimeout(()=>{const el=x.f&&$(x.f);if(el){el.scrollIntoView({block:'center',behavior:'smooth'});if(el.tagName==='INPUT')el.focus({preventScroll:true});el.classList.add('falta');setTimeout(()=>el.classList.remove('falta'),1600);}},120);
}

// ══════════════ Lista escrita o dictada ══════════════
const NUMW={un:1,uno:1,una:1,dos:2,tres:3,cuatro:4,cinco:5,seis:6,siete:7,ocho:8,nueve:9,diez:10,once:11,doce:12,trece:13,catorce:14,quince:15,veinte:20,treinta:30,media:.5,medio:.5,cuarto:.25};
const UNITW={kg:'kg',kgs:'kg',kilo:'kg',kilos:'kg',kilogramo:'kg',kilogramos:'kg',unidad:'unid',unidades:'unid',und:'unid',rollo:'rollo',rollos:'rollo',mazo:'rollo',mazos:'rollo',rollito:'rollo',rollitos:'rollo',paquete:'paquete',paquetes:'paquete',docena:'docena',docenas:'docena',carton:'cartón',cartones:'cartón',bolsa:'bolsa',bolsas:'bolsa',bolsita:'bolsita',bolsitas:'bolsita',frasco:'frasco',botella:'botella'};
const UNITX={caja:'caja',cajas:'caja',cajita:'caja',cajitas:'caja',racimo:'racimo',racimos:'racimo'};
const VACIAS=new Set(['de','del','la','las','el','los','y','con','para','por','favor','porfa','quiero','ocupo','necesito','me','manda','mandame','traeme','agrega','agregame','pone','poneme','tambien','mas','unos','unas','bien']);
// Saludos y muletillas de un mensaje: nunca son un producto
const SALUDOS=new Set(['hola','buenas','buenos','buen','dia','dias','tardes','noches','gracias','muchas','saludos','porfis','plis','pliss','ok','quisiera','podria','podrian','puede','pueden','mandar','mandarme','enviar','envian','pedido','lista','hacer','siguiente','este','esta','vieras','disculpe','vecino','vecina','amigo','amiga','feliz','nos','le','les','hoy','manana','tarde','temprano','ahora']);
// Cómo lo quiere («bien maduros», «sin raíz», «para jugo»): va de nota, salvo que sea parte del nombre («plátano maduro»)
const NOTA_INI=new Set(['bien','muy','para','sin','no','que','ojala']);
const ADJ=/^(madur[oa]s?|maduritos?|verdes?|verdecit[oa]s?|grandes?|grandot[ea]s?|pequen[oa]s?|chiquit[oa]s?|median[oa]s?|roj[oa]s?|rojit[oa]s?|amarill[oa]s?|fresc[oa]s?|fresquit[oa]s?|pinton(es)?|suaves?|dur[oa]s?|tiern[oa]s?|sazon(es)?|gordit[oa]s?|gord[oa]s?|delgad[oa]s?|firmes?|bonit[oa]s?|buen[oa]s?)$/;
const GRAMOS=/^(g|gr|grs|gramos?)$/;
// Muletillas largas de un mensaje («me aparta», «dice mi mamá que…»): tampoco son productos
['mami','mama','papi','dice','diga','mande','mandeme','regala','regale','regaleme','regalar','ocupamos','necesitamos','queremos','gusta','gustaria','aparta','apartar','aparte','tienen','tiene','hay','habra','alista','alisten','alistar','llevar','ponga','pongame','ponganme','encargo','encargar','encargarle','vuenas','wenas','buena','ah','ademas','si','se','su','mi','es','son','ustedes','usted','voy','bendiciones','porfavor','xfa','como','esta','estan','ocupa','ir','va','pasar','paso','recoger','recojo','llego','llegamos','que','a','al','en','o'].forEach(w=>SALUDOS.add(w));
// Renglones de dirección, pago o contacto: se muestran aparte, no como «producto sin encontrar»
const NO_PRODUCTO=/^(vivo|barrio|casa|metros|norte|sur|oeste|calle|avenida|escuela|iglesia|contiguo|frente|costado|sinpe|pago|pagar|pagamos|efectivo|tarjeta|numero|telefono|tel|nombre|soy|direccion|envio|uber|senas|porton|color|apartamento|condominio|urbanizacion|residencial|carro|placa|ubicacion|entrega|cuanto|precio|sale|cuesta)$/;
// Un renglón que es puro dibujito («🍅2kg 🧅1kg»): el dibujo dice cuál producto es
const EMOJI_PROD={'🍅':'tomate','🧅':'cebolla','🥔':'papa','🍌':'banano','🍍':'piña','🥬':'lechuga','🥕':'zanahoria','🥑':'aguacate','🍋':'limón','🍓':'fresa','🍉':'sandía','🍇':'uva','🧄':'ajo','🥒':'pepino','🌽':'elote','🍊':'naranja','🍎':'manzana','🍏':'manzana','🍐':'pera','🥭':'mango','🥚':'huevos','🫑':'chile dulce','🌶':'chile picante','🥦':'brócoli','🍠':'camote','🥝':'kiwi','🫘':'frijoles','🍚':'arroz','🥥':'pipa','🍯':'miel','🧀':'queso','🍈':'melón'};
const SIN_NOMBRE=new Set(['x','k','kg','kgs','kilo','kilos','g','gr','grs','de','y','und','unid','unidad','unidades','lb','libra','libras']);
const emojisANombres=t=>t.split('\n').map(l=>l.replace(/[^\p{L}\s]/gu,' ').split(/\s+/).map(norm).some(w=>w&&!SIN_NOMBRE.has(w))?l
  :l.replace(/\p{Extended_Pictographic}\uFE0F?/gu,m=>' '+(EMOJI_PROD[m.replace('\uFE0F','')]||'')+' ')).join('\n');
// «mil», «dos mil quinientos» → número
const enColones=t=>{const n=norm(t);if(/^\d/.test(n))return +n.replace(/[.,]/g,'');if(n==='quinientos')return 500;const m=n.match(/^(?:(\w+) )?mil( quinientos)?$/);return m?(NUMW[m[1]]||1)*1000+(m[2]?500:0):0;};
function emparejar(nombre){
  const w=nombre.split(' ').map(t=>t.replace(/(es|s)$/,'')).filter(t=>t.length>1);
  if(!w.length)return null;
  let best=null,sc=0;
  cat().forEach(p=>{
    const pn=norm(p.n),pk=p.k.replace(/_/g,' ');
    let s=0;
    w.forEach(t=>{if(pn.split(/\s+/).some(x=>x.startsWith(t))||pk.includes(t))s+=t.length+2;else if(pn.includes(t))s+=t.length;});
    if(pn.startsWith(w[0]))s+=3;
    s-=pn.length/25;
    if(s>sc){sc=s;best=p;}
  });
  return sc>=4?best:null;
}
// «tomates» y «tomate», «limones» y «limón» son lo mismo
const raizP=w=>w.replace(/(es|s)$/,'').replace(/e$/,'');
// «huevos (cartón 30)»: ese 30 es el tamaño del cartón, no cuántos quiere
const conCarton=s=>s.replace(/\(?\s*cart[oó]n(?:es)?\s+(?:de\s+)?(15|30)\b\s*\)?/g,' carton$1 ');
const palabras=s=>conCarton(String(s).toLowerCase()).split(/[^a-z0-9ñáéíóúü]+/).map(norm).filter(w=>w&&!['de','del','en','la','el','con'].includes(w));
// El producto del catálogo que de verdad dice el texto: uno solo → {p}; varios posibles → {opciones}; ninguno → {}
function buscarNombre(W){
  const s=W.map(raizP);if(!s.length)return{};
  const L=cat().map(p=>({p,w:palabras(p.n).map(raizP)}));
  const igual=L.filter(x=>x.w.length===s.length&&s.every(t=>x.w.includes(t))||x.w.join('')===s.join(''));
  const R=igual.length?igual:L.filter(x=>s.every(t=>x.w.includes(t)));
  if(R.length===1)return{p:R[0].p};
  return R.length?{opciones:R.map(x=>x.p).sort((a,b)=>!!a.agotado-!!b.agotado||a.n.length-b.n.length)}:{};
}
const limpiarTok=w=>w.startsWith('§')?w:w.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu,'');
// ¿La palabra i dice «cuántos»? (un número, o «dos», «un kilo»…). Los gramos no: pueden ser parte del nombre
function esCuanto(T,i){
  if(T[i].startsWith('§m'))return true;
  const n=norm(T[i]),sig=norm(T[i+1]||'');
  if(/^\d+(\.\d+)?$/.test(n))return !GRAMOS.test(sig);
  if(n==='un'||n==='una')return !!UNITW[sig];
  return NUMW[n]>1;
}
function esDeNombre(w){
  const n=norm(w);
  return !w.startsWith('§')&&!/^\d/.test(n)&&NUMW[n]==null&&!UNITW[n]&&!UNITX[n]&&!GRAMOS.test(n)&&!VACIAS.has(n)&&!SALUDOS.has(n)&&!NOTA_INI.has(n)&&!ADJ.test(n);
}
// Un trozo sin comas puede traer varios productos («2 tomates 3 cebollas» o «tomate 2 kg cebolla 3»): se corta donde empieza cada uno
function partirPorNumero(c){
  const T=c.split(/\s+/).map(limpiarTok).filter(Boolean),out=[];
  let cur=[],num=false,nombre=false,despues=false,enNota=false; // despues: el número venía DESPUÉS del nombre («tomate 2 kg»)
  const cortar=()=>{if(cur.length)out.push(cur.join(' '));cur=[];num=nombre=despues=enNota=false;};
  T.forEach((w,i)=>{
    const cuanto=esCuanto(T,i);
    if(cuanto&&cur.length){
      if(num)cortar();
      else if(nombre){
        // ¿el número es de lo anterior («tomate 2 kg») o empieza lo que sigue («tomate 2 cebollas»)?
        let j=i+1,otro=false;
        while(j<T.length&&!esCuanto(T,j)&&!NOTA_INI.has(norm(T[j]))){if(esDeNombre(T[j]))otro=true;j++;}
        if(otro&&j>=T.length)cortar();else despues=true;
      }
    }else if(despues&&!enNota&&esDeNombre(w))cortar();
    cur.push(w);
    if(cuanto){num=true;enNota=false;}
    else if(NOTA_INI.has(norm(w))&&nombre)enNota=true;
    else if(esDeNombre(w))nombre=true;
  });
  cortar();return out;
}
// «chile dulce y cebolla» sin números son dos productos, si cada lado es uno del catálogo y junto no es ninguno
function partirPorY(seg){
  const partes=seg.split(/\s+y\s+/);if(partes.length<2)return[seg];
  const hay=x=>{const r=buscarNombre(x.split(' ').filter(esDeNombre).map(norm));return !!(r.p||r.opciones);};
  return !hay(seg)&&partes.every(hay)?partes:[seg];
}
// Lee un texto y devuelve TODOS sus pedazos: los productos y también lo que no lo es (texto:true), para que nada se pierda
function leerSegmentos(txt){
  const par=[],orig=[];
  // Teléfonos, horas, plata y libras se apartan con una marca (§m0): no son cantidades y vuelven tal cual estaban escritos
  const guarda=(tipo,texto,val)=>' §'+tipo+(orig.push({texto:texto.trim(),val})-1)+' ';
  const plata=(m,n,seguro)=>guarda('m',m,{n:enColones(n),seguro});
  const t=conCarton(emojisANombres(String(txt||'').toLowerCase()).replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u20E3\u200D*_~§]/gu,' '))
    .replace(/(?:\+?506[\s-]*)?\b\d{4}[- ]?\d{4}\b/g,m=>guarda('t',m))
    .replace(/\b(?:(?:como )?(?:a|para) las|tipo) \d{1,2}(?::\d{2})?(?:\s*[ap]\.?\s?m\b\.?)?|\b\d{1,2}:\d{2}(?:\s*[ap]\.?\s?m\b\.?)?|\b\d{1,2}\s*[ap]\.?\s?m\b\.?/g,m=>guarda('h',m))
    .replace(/[₡¢]\s*(\d{1,3}(?:[.,]\d{3})+|\d+)/g,(m,n)=>plata(m,n,true))
    .replace(/\b(\d{1,3}(?:[.,]\d{3})+|\d+|(?:(?:un|dos|tres|cuatro|cinco|seis|diez) )?mil(?: quinientos)?|quinientos)\s*(?:colones|col[oó]n|pesos|[₡¢])(?!\p{L})/gu,(m,n)=>plata(m,n,true))
    .replace(/\b((?:(?:un|dos|tres|cuatro|cinco|seis|diez) )?mil(?: quinientos)?|quinientos)(?=\s+de\s)/g,(m,n)=>plata(m,n,true))
    .replace(/\b(\d{1,3}(?:\.\d{3})+|\d{3,})(?=\s+de\s)/g,(m,n)=>plata(m,n,false))   // «500 de culantro»: casi siempre es plata, pero se pregunta
    .replace(/\(([^()]*)\)/g,(m,x)=>{par.push(x.trim());return ' §'+(par.length-1)+' ';})
    .replace(/(\d),(\d)/g,'$1.$2')   // «1,5 kg»
    // un punto o un signo de pregunta termina la idea (el «1.» de una numeración, no)
    .replace(/((?:^|\n)\s*\d{1,2})?(\.+)(?=\s|$)|[!?¡¿]+/g,(m,num,p)=>num==null?' ; ':num+'.'+(p.length>1?' ; ':''))   // sin «mirar atrás»: los iPhone sin actualizar no lo entienden y no abriría La Feria
    .replace(/\bcilantro(s?)\b/g,'culantro$1').replace(/\bbananas?\b/g,'banano').replace(/\btiquisques?\b/g,'tiquizque')
    .replace(/\b(dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)(?=\s+kilos?\b)/g,(m,n)=>NUMW[n])
    .replace(/(\d+)\s*(?:½|1\/2\b)/g,'$1.5').replace(/½|\b1\/2\b/g,'0.5').replace(/¼|\b1\/4\b/g,'0.25').replace(/¾|\b3\/4\b/g,'0.75')
    .replace(/\btres cuartos?( de)?( kilo| kg)\b/g,'0.75 kg').replace(/\b(un )?cuarto( de)? (kilo|kg)\b/g,'0.25 kg')
    .replace(/\btres cuartos?(?=\s+de\s)/g,'0.75 kg').replace(/\bun cuarto(?=\s+de\s)/g,'0.25 kg')
    .replace(/(\d+)\s*(?:kilos?|kgs?|k)\s+y\s+medio/g,'$1.5 kg').replace(/(\d+)\s*(?:kilos?|kgs?|k)\s+y\s+cuarto/g,'$1.25 kg')
    .replace(/(un |1 )?kilo y medio/g,'1.5 kg').replace(/(un |1 )?kilo y cuarto/g,'1.25 kg').replace(/medio kilo/g,'0.5 kg').replace(/(\d+) y medio/g,'$1.5')
    .replace(/(\d)\s*x\b/g,'$1 ').replace(/\bx\s*(\d)/g,' $1')   // «x2», «2x»
    .replace(/(\d)\s*(kg|k)\b/g,'$1 kg').replace(/(\d)\s*(grs|gr|g)\b/g,'$1 g')
    .replace(/(\d+(?:\.\d+)?|\bun|\buna|\bmedia|\bdos|\btres|\bcuatro|\bcinco)\s*(?:libras?|lbs?)\b/g,(m,n)=>Math.round((NUMW[n]??+n)*46)/100+' kg'+guarda('l',m))   // una libra ≈ 460 g
    .replace(/(\p{L})\s*[=:]\s*/gu,'$1 ').replace(/(\p{L})-(\d)/gu,'$1 $2');
  const segs=[];
  t.split(/[,;\n•]+|\s\+\s|\s+y\s+(?=\d|un\b|una\b|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|media docena)/).forEach(c=>segs.push(...partirPorNumero(c)));
  const out=[];
  segs.flatMap(partirPorY).forEach(seg=>{
    let q=null,u=null,ux=null,lb=false,gramos=null,enNota=false,plataD=null;const W=[],nota=[];
    const T=seg.replace(/media docena/,'6 unidad').split(' ');
    T.forEach((w,i)=>{
      const n=norm(w);
      if(w.startsWith('§')){
        const o=orig[+w.slice(2)];
        if(w[1]==='l')lb=true;else if(w[1]==='m')plataD={...o.val,texto:o.val.seguro?'₡'+o.val.n:o.texto};else if(!/[thl]/.test(w[1])&&par[+w.slice(1)])nota.push(par[+w.slice(1)]);
        return;
      }
      if(/^\d+(\.\d+)?$/.test(n)){
        if(GRAMOS.test(norm(T[i+1]||'')))gramos=+n;else if(q==null)q=parseFloat(n);else nota.push(w);
        return;
      }
      if(GRAMOS.test(n)&&gramos!=null)return;
      if(NUMW[n]!=null&&q==null&&!enNota){q=NUMW[n];return;}
      if(UNITW[n]&&!enNota){u=UNITW[n];return;}
      if(NOTA_INI.has(n)&&W.length)enNota=true;
      if(enNota){nota.push(w);return;}
      if(VACIAS.has(n)||SALUDOS.has(n)||NOTA_INI.has(n))return;
      W.push({w,n});if(UNITX[n])ux=UNITX[n];
    });
    // «tomate 1000»: nadie pide mil unidades, es plata
    if(q>=500&&!u&&gramos==null){plataD={n:q,seguro:false,texto:String(q)};q=null;}
    const texto=seg.replace(/[\d.]+ kg +§l(\d+)/g,(m,i)=>orig[+i].texto).replace(/§[mth](\d+)/g,(m,i)=>orig[+i].texto).replace(/§(\d+)/g,(m,i)=>'('+par[+i]+')').replace(/\s+/g,' ').trim();
    if(!texto)return;
    const fuera=()=>out.push({txt:texto,texto:true,nombre:'',nota:nota.join(' ')});
    if(!W.length&&q==null&&gramos==null&&!plataD){fuera();return;}
    if(plataD)nota.push(plataD.seguro?'por '+plataD.texto:'escribió '+plataD.texto);
    const nom=L=>L.map(x=>x.n).filter(n=>n!=='en');
    const sin=W.filter(x=>!UNITX[x.n]),base=sin.length?sin:W;   // «2 cajas tomate» es tomate, no un producto que se llame «caja»
    let r=buscarNombre(nom(W)),adj=[];
    if(!r.p&&!r.opciones&&base.length<W.length)r=buscarNombre(nom(base));
    const sinAdj=base.filter(x=>!ADJ.test(x.n));
    if(!r.p&&!r.opciones&&sinAdj.length&&sinAdj.length<base.length){
      const r2=buscarNombre(nom(sinAdj));
      if(r2.p||r2.opciones){r=r2;adj=base.filter(x=>ADJ.test(x.n));}
    }
    // la unidad que dijo puede ser parte del nombre: «30 canela en rollo» es la Canela rollo
    if(r.opciones&&(u||ux)){const U=r.opciones.filter(p=>palabras(p.n).some(x=>(UNITW[x]||UNITX[x])===(u||ux)));if(U.length===1)r={p:U[0]};}
    let p=r.p||null,sug=false;
    // Ni una sola palabra es de un producto y suena a dirección, pago o plática (o es muy larga y sin cantidad): va aparte
    if(!r.p&&!r.opciones&&!sinAdj.some(x=>{const b=buscarNombre([x.n]);return b.p||b.opciones;})&&(sinAdj.some(x=>NO_PRODUCTO.test(x.n))||(q==null&&sinAdj.length>3))){fuera();return;}
    if(!p){
      const g=emparejar(nom(sinAdj.length?sinAdj:base).join(' '));
      if(!r.opciones){p=g;sug=!!g;if(g&&sinAdj.length&&sinAdj.length<base.length)adj=base.filter(x=>ADJ.test(x.n));}
      else p=g&&r.opciones.includes(g)?g:r.opciones[0]; // el buscador de siempre propone uno; el borrador pide escoger
    }
    // gramos: parte del nombre («miel 500 g») o la cantidad («500 g de fresa»)
    if(gramos!=null){
      const conEse=(r.opciones||[p]).filter(x=>x&&palabras(x.n).includes(String(gramos)));
      if(!conEse.length){q=(q??1)*gramos/1000;u='kg';}
      else if(conEse.length===1){p=conEse[0];r={p};}
    }
    const uDijo=u&&u!=='docena'?u:ux;
    if(u==='docena'){q=(q||1)*12;u=null;}
    const dijoCuanto=q!=null;   // «tomate» solo = 1 en su unidad de siempre; «3 tomates» = 3 tomates
    if(q==null)q=1;
    const dijo={q,u:uDijo||null,cuanto:dijoCuanto};   // lo que escribió la persona, tal cual (la caja y el racimo solo salen aquí)
    // La unidad que dijo el cliente: «tres tomates» son 3 tomates (no 3 kilos) y «2 kilos de aguacate» son 2 kilos (no 2 aguacates).
    // Solo si el producto se puede pedir así (tiene peso por unidad); si no, queda en su unidad de siempre.
    let uu=null;
    if(p){const us=unidadesDe(p);
      if((u==='kg'||u==='unid')&&u!==p.u&&us.includes(u))uu=u;
      else if(!u&&dijoCuanto&&p.u==='kg'&&us.includes('unid')&&Number.isInteger(q))uu='unid';}
    const paso=p?pasoU(p,p.u):1;
    const qb=p?(uu?aBase(p,q,uu):Math.max(paso,+(Math.round(q/paso)*paso).toFixed(2))):q;
    out.push({txt:texto,nombre:nom(base).join(' '),p,opciones:r.opciones||null,sug,lb,plata:plataD,nota:[...adj.map(x=>x.w),...nota].join(' '),q:uu?limpiaQ(q,uu):qb,u:uu||(p?p.u:null),qb,on:!!(p&&!p.agotado),dijo});
  });
  return out;
}
const leerLista=txt=>leerSegmentos(txt).filter(x=>!x.texto&&x.nombre);
// La Feria respeta la unidad que escribió la persona aunque no tenga precio («2 cajas tomate» son 2 cajas, no 2 kilos)
const FAM_BOLSA=['bolsa','bolsita','paquete'];
const enElNombre=(p,u)=>norm(p.n).split(/\s+/).some(t=>(UNITW[t]||UNITX[t])===u); // «canela en rollo»: el rollo es parte del nombre
function listaParaRevisar(txt){
  return leerLista(txt).map(x=>{
    const p=x.p,u=x.dijo.u;if(!p)return x;
    if(x.plata)return{...x,duda:true};
    if(u&&enElNombre(p,u)){ // «30 canela en rollo» son 30 unidades
      return p.u==='kg'&&x.dijo.cuanto&&Number.isInteger(x.dijo.q)&&esLibre(p,'unid')?{...x,u:'unid',q:limpiaQ(x.dijo.q,'unid'),qb:null}:x;
    }
    if(u&&esLibre(p,u)&&!(FAM_BOLSA.includes(u)&&FAM_BOLSA.includes(p.u)))return{...x,u,q:limpiaQ(x.dijo.q,u),qb:null};
    // «5 maíz» sin decir la unidad y sin saber cuánto pesa cada uno: se ponen kilos, pero se pregunta
    return !u&&x.dijo.cuanto&&(x.u||p.u)==='kg'?{...x,duda:true}:x;
  });
}
// Un mensaje copiado de WhatsApp, renglón por renglón y sin la fecha, la hora, el nombre ni las viñetas
const limpiarLinea=r=>r.replace(/^\s*\[[^\]]*\d{1,2}:\d{2}[^\]]*\]\s*[^:]{1,40}:\s*/,'').replace(/^\s*\[?\d{1,2}[\/.-]\d{1,2}(?:[\/.-]\d{2,4})?,?[^\]:]*:\d{2}[^\]:\-]*(?:\]|-)\s*[^:]{1,40}:\s*/,'').replace(/^[\s\-*•·>]+/,'').trim();
function lineasPegadas(t){
  let L=String(t||'').split(/\r?\n/).map(limpiarLinea).filter(Boolean);
  // «1. tomate  2. cebolla»: esos números son la numeración de la lista, no cuántos quiere
  const n=L.map(r=>+(r.match(/^(\d{1,2})[.)]\s+/)||[])[1]||0).filter(Boolean);
  if(n.length>1&&n.every((x,i)=>x===i+1))L=L.map(r=>r.replace(/^\d{1,2}[.)]\s+/,''));
  return L;
}
// Para la casilla de buscar, que es de un solo renglón
const limpiarPegado=t=>lineasPegadas(t).join(', ');

// ══════════════ Pegar pedido de WhatsApp ══════════════
// (dueño, 30 dic 2026) se pega el mensaje y sale un BORRADOR: se revisa, se corrige y recién pasa a la canasta. Pegar nunca envía nada.
// El borrador queda guardado en el aparato, uno por tienda (en «Anotar un pedido», uno por cliente), hasta que pasa a la canasta.
const claveWA=()=>'aramo_feria_wa_'+(C.retiro.suc||'tienda')+(window.__ARAMO_ANOTAR?'_'+telDig(C.perfil.tel):'');
const leerBorradorWA=()=>{const b=LS.get(claveWA(),null);return b&&Date.now()-(+b.at||0)<7*864e5?b:null;};
const borrarWA=(k=claveWA())=>{try{localStorage.removeItem(k);}catch{}};
let WA=null,_waHoja=null;
function guardarWA(){if(!WA)return;WA.at=Date.now();if(WA.texto.trim()||WA.filas.length)LS.set(claveWA(),WA);else borrarWA();}
const icoWA=n=>window.icono?window.icono(n,{t:20}):'';
// La unidad con la que arranca un renglón: la que escribió; si no, «3 tomates» son 3 tomates cuando se puede; si no, la de siempre
function unidadDicha(p,d){
  const u=d.u&&!enElNombre(p,d.u)?d.u:null;
  if(u){if(unidadesDe(p).includes(u))return u;if(FAM_BOLSA.includes(u)&&FAM_BOLSA.includes(p.u))return p.u;return esLibre(p,u)?u:p.u;}
  if(d.cuanto&&Number.isInteger(d.q)&&p.u==='kg'&&(unidadesDe(p).includes('unid')||(d.u&&esLibre(p,'unid'))))return 'unid';
  return p.u;
}
// Pone el producto en el renglón y anota qué falta confirmar
function escogerWA(f,p){
  const d=f.dijo;
  f.k=p.k;f.motivo='';f.u=unidadDicha(p,d);
  // pidió por plata («₡1.000 de papa»): no se inventa cuánto es; queda lo mínimo, la plata en la nota y marcado para revisar
  if(f.plata){f.q=pasoU(conUnidad(p,f.u),f.u);f.sinQ=false;f.duda=true;return;}
  f.q=limpiaQ(d.q,f.u)||pasoU(conUnidad(p,f.u),f.u);
  f.sinQ=!d.cuanto;
  // sin unidad y con más de una posible, una unidad que no existe para ese producto, o «medio» de algo que va por unidad
  f.duda=(!d.u&&(unidadesDe(p).length>1||(d.cuanto&&f.u==='kg')))||(!!d.u&&d.u!==f.u&&!enElNombre(p,d.u))||(f.u!=='kg'&&!Number.isInteger(d.q));
}
const sinDecir=()=>({q:1,u:null,cuanto:false});
// Cómo suena una palabra («sevolla» = «cebolla»), para ofrecer el producto cuando viene mal escrito. Solo se ofrece: lo escoge la persona.
const fon=w=>w.replace(/h/g,'').replace(/v/g,'b').replace(/z/g,'s').replace(/c(?=[ei])/g,'s').replace(/qu/g,'k').replace(/c/g,'k').replace(/ll/g,'y').replace(/(es|s)$/,'').replace(/(.)\1+/g,'$1');
function cerca(a,b){
  if(a===b)return true;
  const n=Math.min(a.length,b.length),tope=n>=7?2:n>=4?1:0;
  if(!tope||Math.abs(a.length-b.length)>tope)return false;
  let F=Array.from({length:b.length+1},(_,i)=>i);
  for(let i=1;i<=a.length;i++){const G=[i];for(let j=1;j<=b.length;j++)G[j]=Math.min(F[j]+1,G[j-1]+1,F[j-1]+(a[i-1]===b[j-1]?0:1));F=G;}
  return F[b.length]<=tope;
}
function parecidos(nombre){
  const W=nombre.split(' ').filter(w=>w.length>1&&!SALUDOS.has(w)).map(fon),fuertes=nombre.split(' ').filter(w=>w.length>1&&!SALUDOS.has(w)&&!ADJ.test(w)).map(fon);
  if(!fuertes.length)return[];
  return cat().map(p=>{const P=palabras(p.n).map(fon);return{p,P,n:W.filter(w=>P.some(x=>cerca(w,x))).length};})
    .filter(x=>fuertes.every(w=>x.P.some(y=>cerca(w,y))))
    .sort((a,b)=>b.n-a.n||a.P.length-b.P.length||!!a.p.agotado-!!b.p.agotado||a.p.n.length-b.p.n.length).slice(0,4).map(x=>x.p.k);
}
// El mensaje → renglones del borrador. Ningún pedazo del texto se pierde
function filasDe(texto){
  const L=[];let n=0;
  lineasPegadas(texto).forEach(linea=>{
    const S=leerSegmentos(linea);
    S.forEach(s=>{
      if(S.length===1)s.txt=linea;   // un renglón con una sola cosa se muestra tal cual lo escribió
      const prev=L.filter(f=>!f.texto).pop();
      // «bien maduros» en su propio renglón es la nota del producto de arriba
      if(prev&&s.nombre&&!s.dijo.cuanto&&!s.plata&&s.nombre.split(' ').every(w=>ADJ.test(w))){prev.nota=[prev.nota,s.txt].filter(Boolean).join(' · ');return;}
      if(s.texto){L.push({id:++n,txt:s.txt,texto:true,nombre:'',k:'',op:[],nota:'',dijo:sinDecir()});return;}
      const f={id:++n,txt:s.txt,nombre:s.nombre,k:'',op:[],u:'',q:s.dijo.q,dijo:s.dijo,nota:s.nota,lb:s.lb,plata:s.plata||null};
      if(s.opciones){f.op=s.opciones.slice(0,6).sort(porNombre).map(p=>p.k);f.motivo='varios';}
      else if(s.p&&!s.sug)escogerWA(f,s.p);
      else{f.op=[...new Set([...parecidos(s.nombre),...(s.p?[s.p.k]:[])])].slice(0,4).sort((a,b)=>porNombre(prod(a),prod(b)));f.motivo=f.op.length?'parecido':'no';}
      L.push(f);
    });
  });
  return L;
}
const MOTIVO_WA={varios:'Hay varios parecidos: tocá cuál es',parecido:'No está igual en la lista: ¿es este?',no:'No lo encontramos en la lista'};
function avisoWA(f,p){
  if(!p)return MOTIVO_WA[f.motivo]||MOTIVO_WA.no;
  if(p.agotado)return 'Agotado hoy: no va';
  const L=[];
  if(f.lb)L.push('Dijo libras: lo pasamos a kilos');
  if(f.plata&&f.duda)L.push(f.plata.seguro?'Pidió '+f.plata.texto+' de esto: poné cuánto es o dejalo así con la nota':'Escribió '+f.plata.texto+': ¿son colones? Revisá cuánto es');
  else if(f.sinQ)L.push('No dijo cuánto');
  else if(f.duda)L.push('Revisá la unidad y la cantidad');
  if((WA?.filas||[]).some(o=>o!==f&&o.id<f.id&&!o.quitado&&!o.texto&&o.k===f.k))L.push('Está repetido: se suman');
  return L.join(' · ');
}
function filaWA(f){
  const p=f.k?prod(f.k):null;
  if(f.quitado)return `<div class="wa-r quitado"><span>Quitado: <b>${esc(p?p.n:f.txt)}</b></span><button type="button" class="wa-mini" data-wa="volver" data-id="${f.id}">Volver a poner</button></div>`;
  const av=avisoWA(f,p),ops=p?[]:(f.op||[]).map(prod).filter(Boolean);
  return `<div class="wa-r${av?' revisar':''}">
    <div class="wa-cab"><span class="wa-f" aria-hidden="true">${p?foto(p.k,p.e):'?'}</span><span class="wa-t"><b>${p?esc(p.n):'¿Cuál es?'}</b>${f.txt?`<small class="wa-crudo">Escribió: «${esc(f.txt)}»</small>`:''}</span><button type="button" class="wa-x" data-wa="quitar" data-id="${f.id}" aria-label="Quitar ${esc(p?p.n:f.txt)}">${icoWA('cerrar')||'✕'}</button></div>
    ${av?`<p class="wa-av">${esc(av)}</p>`:''}
    ${ops.length?`<div class="wa-ops">${ops.map(o=>`<button type="button" data-wa="op" data-id="${f.id}" data-k="${esc(o.k)}">${esc(o.n)}${o.agotado?' (agotado)':''}</button>`).join('')}</div>`:''}
    ${p&&!p.agotado?`<div class="pl-uni" role="group" aria-label="Unidad de ${esc(p.n)}">${unidadesEditar(p,f.u).map(u=>`<button type="button" class="${u===f.u?'on':''}" aria-pressed="${u===f.u}" data-wa="u" data-id="${f.id}" data-v="${u}">${NOM_U[u]||fu(u,2)}</button>`).join('')}</div>
    <div class="wa-cant"><div class="step-q pl-q"><button type="button" data-wa="menos" data-id="${f.id}" aria-label="Menos">−</button><label><input type="text" inputmode="${f.u==='kg'?'decimal':'numeric'}" maxlength="6" autocomplete="off" data-wa-q="${f.id}" value="${esc(numTxt(f.q))}" aria-label="Cantidad de ${esc(p.n)}"><small>${esc(fu(f.u,f.q))}</small></label><button type="button" data-wa="mas" data-id="${f.id}" aria-label="Más">+</button></div>${av?`<button type="button" class="wa-mini" data-wa="ok" data-id="${f.id}">Está bien así</button>`:''}</div>
    ${esLibre(p,f.u)?'<p class="pl-nota">La tienda confirma el precio antes de que se pague.</p>':''}
    <input class="wa-nota" data-wa-nota="${f.id}" value="${esc(f.nota||'')}" placeholder="Nota: maduros, bien verdes…" maxlength="120" autocomplete="off" aria-label="Nota de ${esc(p.n)}">`:''}
    <button type="button" class="wa-mini" data-wa="prod" data-id="${f.id}">${p?'Cambiar producto':'Buscar en la lista'}</button>
  </div>`;
}
const listasWA=()=>(WA?.filas||[]).filter(f=>{const p=!f.texto&&!f.quitado&&f.k&&prod(f.k);return p&&!p.agotado&&f.q>0;});
function cuerpoWA(){
  if(WA.fase!=='revisar')return `<p class="wa-intro">Copiá el mensaje en WhatsApp y pegalo aquí. Armamos la lista para que la revisés: <b>todavía no se envía nada</b>.</p>
    ${navigator.clipboard?.readText?`<button type="button" class="wa-grande" data-wa="portapapeles">${icoWA('copiar')}Pegar lo que copié</button>`:''}
    <textarea class="wa-caja" data-wa-texto rows="9" maxlength="4000" placeholder="Por ejemplo:&#10;2 kg de tomate&#10;3 cebollas&#10;1 lechuga&#10;6 plátanos maduros" aria-label="Mensaje de WhatsApp">${esc(WA.texto)}</textarea>`;
  const prods=WA.filas.filter(f=>!f.texto),sueltos=WA.filas.filter(f=>f.texto&&!f.quitado),pend=prods.filter(f=>!f.quitado&&avisoWA(f,f.k?prod(f.k):null)).length;
  return `<p class="wa-resumen${pend?' revisar':''}">${pend?`${pend} ${pend===1?'renglón por revisar':'renglones por revisar'}`:'Revisá la lista y pasala a la canasta'}<small>Todavía no se envía nada.</small></p>
    <details class="wa-orig wa-crudo" open><summary>El mensaje pegado</summary><p>${esc(WA.texto)}</p></details>
    <div class="wa-filas">${prods.map(filaWA).join('')}</div>
    ${sueltos.length?`<details class="wa-orig"><summary>Esto no lo tomamos como producto (${sueltos.length})</summary>${sueltos.map(f=>`<div class="wa-suelto"><span class="wa-crudo">«${esc(f.txt)}»</span><button type="button" class="wa-mini" data-wa="prod" data-id="${f.id}">Sí es un producto</button></div>`).join('')}</details>`:''}
    <button type="button" class="wa-grande" data-wa="agregar">${icoWA('mas')}Agregar un producto</button>`;
}
function pintarPieWA(){
  const h=_waHoja;if(!h||!WA)return;
  const n=listasWA().length;
  h.pie.innerHTML=WA.fase!=='revisar'?`<button type="button" class="ui-btn ui-btn--primario ui-btn--l ui-crece" data-wa="leer"${WA.texto.trim()?'':' disabled'}>Leer el pedido</button>`
    :`<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-wa="otro">Borrar</button><button type="button" class="ui-btn ui-btn--primario ui-btn--l ui-crece" data-wa="pasar"${n?'':' disabled'}>${C.cambio?`Sumar ${n} al pedido`:`Pasar ${n} a la canasta`}</button>`;
}
function pintarWA(){
  const h=_waHoja;if(!h||!WA)return;
  const y=h.cuerpo.scrollTop;h.cuerpo.innerHTML=cuerpoWA();h.cuerpo.scrollTop=y;pintarPieWA();
}
function abrirWA(){
  if(!window.AramoUI?.hoja||_waHoja)return;
  asegurarRetiro();
  WA=leerBorradorWA()||{texto:'',fase:'pegar',filas:[]};
  const h=_waHoja=AramoUI.hoja({titulo:'Pegar pedido de WhatsApp',sub:sucursalCorta(suc(C.retiro.suc)),clase:'wa-hoja',foco:'titulo',alCerrar:()=>{guardarWA();_waHoja=null;render();}});
  h.hoja.addEventListener('click',e=>{const el=e.target.closest('[data-wa]');if(el&&!el.disabled&&WA){e.preventDefault();accionWA(el);}});
  h.hoja.addEventListener('input',e=>{
    const t=e.target;if(!WA)return;
    if(t.hasAttribute('data-wa-texto')){WA.texto=t.value;guardarWA();const b=h.pie.querySelector('[data-wa="leer"]');if(b)b.disabled=!t.value.trim();return;}
    const id=t.dataset.waQ||t.dataset.waNota,f=id&&WA.filas.find(x=>x.id===+id);if(!f)return;
    if(t.dataset.waNota)f.nota=t.value;
    else{const v=parseFloat(String(t.value).replace(',','.'));if(!(v>0))return;f.q=limpiaQ(v,f.u);f.sinQ=f.duda=f.lb=false;t.nextElementSibling.textContent=fu(f.u,f.q);}
    guardarWA();
  });
  // al salir de la casilla queda lo que de verdad se guardó (sin volver a pintar: se perdería el toque siguiente)
  h.hoja.addEventListener('change',e=>{const id=e.target.dataset?.waQ,f=id&&WA?.filas.find(x=>x.id===+id);if(f)e.target.value=numTxt(f.q);});
  pintarWA();
}
function accionWA(el){
  const a=el.dataset.wa,f=WA.filas.find(x=>x.id===+el.dataset.id);
  if(a==='portapapeles'){
    const noDejo=()=>toast('El teléfono no dejó pegar solo: mantené apretado en la caja y tocá «Pegar»');
    navigator.clipboard.readText().then(t=>{if(!WA)return;if(!t.trim()){noDejo();return;}WA.texto=t.slice(0,4000);guardarWA();pintarWA();}).catch(noDejo);return;
  }
  if(a==='leer'){
    const L=filasDe(WA.texto);
    if(!L.length){toast('No encontramos productos en ese texto');return;}
    WA.filas=L;WA.fase='revisar';guardarWA();pintarWA();_waHoja.cuerpo.scrollTop=0;return;
  }
  if(a==='otro'){AramoUI.confirmar({titulo:'¿Borrar este borrador?',texto:'Se borra el mensaje pegado y lo que corregiste.',si:'Borrar',peligro:true}).then(ok=>{if(!ok||!WA)return;WA={texto:'',fase:'pegar',filas:[]};borrarWA();pintarWA();});return;}
  if(a==='pasar'){pasarWA();return;}
  if(a==='agregar'){escogerProductoWA(null);return;}
  if(!f)return;
  if(a==='prod'){escogerProductoWA(f);return;}
  if(a==='quitar')f.quitado=true;
  else if(a==='volver')f.quitado=false;
  else if(a==='op'){const p=prod(el.dataset.k);if(p)escogerWA(f,p);}
  else if(a==='ok')f.duda=f.sinQ=f.lb=false;
  else{
    const p=prod(f.k);if(!p)return;
    if(a==='u'){const u=el.dataset.v;if(u!==f.u){f.u=u;f.q=limpiaQ(f.q,u)||pasoU(conUnidad(p,u),u);}f.duda=f.lb=false;}
    else{const s=pasoU(conUnidad(p,f.u),f.u),v=+(f.q+(a==='mas'?s:-s)).toFixed(2);if(!(v>0)||(a==='menos'&&v<Math.min(s,1)-1e-9))return;f.q=limpiaQ(v,f.u);f.sinQ=f.duda=f.lb=false;}
  }
  guardarWA();pintarWA();
}
// Escoger (o cambiar) el producto de un renglón buscando en la lista de esta tienda
function escogerProductoWA(f){
  const h=AramoUI.hoja({titulo:f?'¿Cuál producto es?':'Agregar un producto',sub:f?.txt?'«'+f.txt+'»':'',clase:'wa-hoja'});
  h.cuerpo.innerHTML='<input type="search" class="wa-busca" placeholder="Buscar: tomate, lechuga…" aria-label="Buscar producto" autocomplete="off"><div class="wa-lista"></div>';
  const q=h.cuerpo.querySelector('input'),lista=h.cuerpo.querySelector('.wa-lista');
  const pintar=()=>{
    const w=norm(q.value).split(/\s+/).filter(t=>t&&!VACIAS.has(t)).map(raizP);
    lista.innerHTML=cat().filter(p=>{const n=norm(p.n);return w.every(t=>n.includes(t));}).sort(porNombre).slice(0,60)
      .map(p=>`<button type="button" class="wa-p" data-k="${esc(p.k)}"><span class="wa-f">${foto(p.k,p.e)}</span><span><b>${esc(p.n)}</b><small>${p.agotado?'Agotado hoy':porU(p)}</small></span></button>`).join('')||'<p class="wa-intro">No hay ninguno con ese nombre.</p>';
  };
  q.value=f?.nombre||'';pintar();if(!lista.querySelector('.wa-p')){q.value='';pintar();}
  q.addEventListener('input',pintar);
  lista.addEventListener('click',e=>{
    const b=e.target.closest('.wa-p'),p=b&&prod(b.dataset.k);if(!p||!WA)return;
    let x=f;
    if(!x){x={id:1+Math.max(0,...WA.filas.map(y=>y.id)),txt:'',nombre:'',op:[],nota:'',dijo:sinDecir()};WA.filas.push(x);}
    const suelto=x.texto;x.texto=false;x.quitado=false;escogerWA(x,p);
    if(!f||suelto)x.sinQ=x.duda=false;   // lo agregó o lo convirtió a mano: no hay nada que confirmar
    guardarWA();h.cerrar();pintarWA();
  });
}
// Del borrador a la canasta. No envía nada: de ahí sigue el pedido de siempre
async function pasarWA(){
  const listas=listasWA();if(!listas.length)return;
  const vivos=WA.filas.filter(f=>!f.texto&&!f.quitado),sin=vivos.filter(f=>!f.k||!prod(f.k)).length,duda=listas.filter(f=>f.duda||f.sinQ||f.lb).length,agot=vivos.length-sin-listas.length;
  if(sin||duda){
    const v=await AramoUI.elegir({titulo:'Quedan cosas por revisar',texto:[sin?`${sin} sin producto: no ${sin===1?'va':'van'}`:'',duda?`${duda} con la cantidad o la unidad por confirmar`:''].filter(Boolean).join(' · '),opciones:[{v:'revisar',t:'Revisar primero'},{v:'seguir',t:'Pasar así',sub:`${listas.length} ${listas.length===1?'producto':'productos'}, como están`}],cancelar:false});
    if(v!=='seguir'){_waHoja?.cuerpo.querySelector('.wa-r.revisar')?.scrollIntoView({block:'center',behavior:'smooth'});return;}
  }
  let modo='sumar';
  if(!C.cambio&&cestaN()){
    modo=await AramoUI.elegir({titulo:'Ya hay cosas en la canasta',texto:`Hay ${cestaN()} ${cestaN()===1?'producto':'productos'}.`,opciones:[{v:'sumar',t:'Sumar a lo que ya hay'},{v:'reemplazar',t:'Reemplazar',sub:'Se quita lo que había'}]});
    if(!modo)return;
  }
  if(!WA)return;
  const clave=claveWA(),borrador=JSON.stringify(WA),antes={cesta:JSON.parse(JSON.stringify(C.cesta)),wa:C.wa},enCambio=C.cambio?.id||'';
  if(modo==='reemplazar')C.cesta={};
  listas.forEach(f=>{
    const p=prod(f.k);sumarEn(p.k,f.q,f.u);
    const c=C.cesta[claveDe(p,f.u)],nota=sinTelefonos(f.nota).trim();
    if(c&&nota&&!String(c.nota||'').includes(nota))c.nota=[c.nota,nota].filter(Boolean).join(' · ').slice(0,120);
  });
  // el texto queda pegado a este pedido (como referencia en la tienda)
  C.wa={cambio:enCambio,texto:[modo==='sumar'&&antes.wa&&(antes.wa.cambio||'')===enCambio?antes.wa.texto:'',WA.texto].filter(Boolean).join('\n\n').slice(-4000)};
  WA=null;borrarWA(clave);_waHoja?.cerrar();
  C.q='';C.parse=null;C.pulso=true;guardar();buzz([20,30,20]);ir('canasta');
  toast(`${listas.length} en ${enCambio?'el pedido':'la canasta'}${agot?' (lo agotado no va)':''}. Todavía no se envió.`,{txt:'Deshacer',fn:()=>{C.cesta=antes.cesta;C.wa=antes.wa;try{localStorage.setItem(clave,borrador);}catch{}guardar();ir('canasta');}});
}
// El texto que acompaña al pedido: sin teléfonos ni signos raros, y corto
const sinTelefonos=t=>String(t||'').replace(/(?:\+?506[\s-]*)?\b\d{4}[-. ]?\d{4}\b/g,'····');
const textoParaPedido=t=>sinTelefonos(t).replace(/[<>]/g,' ').replace(/[\u0000-\u0008\u000B-\u001F]/g,'').trim().slice(0,2000);
// En «Tu canasta» y en la pantalla de cambios: de dónde salió la lista
const waNotaHtml=()=>C.wa&&(C.wa.cambio||'')===(C.cambio?.id||'')?`<details class="wa-orig wa-crudo"><summary>Viene del mensaje de WhatsApp que pegaste</summary><p>${esc(C.wa.texto)}</p></details>`:'';
const botonWA=()=>CALMA()&&!MINI?`<button type="button" class="wa-grande wa-boton" data-act="wa-pegar">${icoWA('mensaje')}${leerBorradorWA()?'Seguir con el pedido de WhatsApp':'Pegar pedido de WhatsApp'}</button>`:'';

// ══════════════ Recetas ══════════════
// Las recetas de ARAMO están escritas en la unidad de fábrica de cada producto («3 limones», «1 kg de yuca»). Si la tienda lo vende
// en otra (el POS lo cobra por kilo, o al revés), se convierte con el peso aproximado: sin esto «6 limones» se pedían como 6 kilos.
const KG_UNIDAD={lechuga:.5,repollo:1.5,brocoli:.4,coliflor:.8,ayote:2,elote:.3,apio:.5,espinaca:.25,vainica:.005,culantro:.1,culantro_coyote:.08,cebollino:.15,albahaca:.08,hierbabuena:.08,romero:.05,ajo:.05,aguacate:.25,papaya:1.5,pina:1.8,sandia:5,melon:1.5,pipa:1.5,tortillas:.5};
function escalar(p,q4,personas,fabrica){
  let x=q4*personas/4;
  const f=fabrica&&(CFG.productos||[]).find(y=>y.k===p.k);
  if(f&&f.u!==p.u){const kg=f.pu||KG_UNIDAD[f.k];if(kg){if(f.u==='kg'&&p.u==='unid')x/=kg;else if(f.u!=='kg'&&p.u==='kg')x*=kg;}}
  return p.u==='kg'?Math.max(p.s,Math.ceil(x/p.s-1e-9)*p.s):Math.max(1,Math.ceil(x-1e-9));
}
function ingredientes(r,personas,off){
  const fabrica=(CFG.recetas||[]).includes(r);   // las que crea la tienda ya vienen en la unidad con que ella vende
  return r.items.map(([k,q4])=>{const p=prod(k);return p?{p,q:escalar(p,q4,personas,fabrica),on:!p.agotado&&!off?.has(k)}:null;}).filter(Boolean);
}
const costoReceta=(r,per)=>N.redondear5(ingredientes(r,per).filter(x=>x.on).reduce((t,x)=>t+x.q*x.p.p,0));

// ══════════════ El recorrido: Inicio → Canasta → Entrega → Datos → Pago → Tu pedido ══════════════
// Tu canasta es UNA pantalla de bloques; Canasta (lista), Entrega y Tus datos se abren desde su bloque y vuelven aquí.
const PASOS=['armar','cat','canasta','lista','entrega','datos','cambio','mis','perfil'];
const normPaso=p=>({confirmar:'canasta',sellar:'canasta',pago:'canasta'})[p]||(PASOS.includes(p)?p:'armar');
const pedidoVisto=()=>C.actual?N.get(C.actual):null;
function puedeIr(paso){return paso==='armar'?null:paso==='pago'?faltaArmar()||faltaRetiro()||faltaDatos():faltaArmar();}
function emojis(items,n=7){const e=items.map(x=>x.e||x.p?.e).filter(Boolean);return e.slice(0,n).join('')+(e.length>n?'…':'');}
function resumenPedido(o){
  const {r,n}=avance(o),s=suc(o.sucursal);
  if(o.estado==='cancelado')return 'Cancelado';
  if(o.estado==='nuevo'){
    if(N.estadoEnvio?.(o.id)==='pendiente')return 'Sincronizando con la tienda · guardado';
    return 'Recibido · pendiente de aceptación';
  }
  if(o.estado==='alistando')return `Escogiendo · ${r} de ${n}`;
  if(o.estado==='listo')return o.retiro.envio?(o.retiro.envio.uber?'Va en camino':'Lista · pidiendo el Uber'):`Lista · te espera en ${s?.n||'ARAMO'}`;
  if(o.estado==='entregado')return 'Entregado';
  return '';
}

// ══════════════ Navegación ══════════════
function ir(paso){
  if(C.cambio&&(paso==='canasta'||paso==='lista'))paso='cambio'; // cambiando un pedido: "Tu canasta" es la pantalla de cambios
  C.actual=null;C.paso=normPaso(paso);C.animGrid=true;
  if(!['armar','cat','cambio','mis','perfil'].includes(C.paso)){asegurarRetiro();C.retiro.visto=true;guardar();}
  empujar();render(true);arriba();
}
function ver(id){
  if(C.actual!==id)C.detOpen=false;
  C.actual=id;
  if(H){cerrarHoja(true);if(!MINI)history.replaceState({paso:C.paso,id,cat:C.pasillo},'',location.pathname+location.search);}
  else empujar();
  render(true);arriba();
}
function empujar(){if(!MINI)history.pushState({paso:C.paso,id:C.actual,cat:C.pasillo},'',location.pathname+location.search);}
function arriba(){if(!MINI)window.scrollTo(0,0);} // de un solo golpe: el desplazamiento suave hacía que la pantalla pareciera cargar a medias
window.addEventListener('popstate',e=>{
  if(H){cerrarHoja(true);return;}
  C.paso=normPaso(e.state?.paso||'armar');C.actual=e.state?.id||null;
  if(e.state?.cat)C.pasillo=e.state.cat;
  if(C.paso==='cat'&&!C.pasillo)C.paso='armar';
  render(true);
});

// ══════════════ Pantallas ══════════════
// Premium y simple: Inicio → Tu canasta → Entrega → Datos → Pago → Tu pedido.
// Un paso a la vez y un solo botón abajo. Siempre hay cómo volver: "‹" arriba,
// la línea de pasos, "Seguir comprando" y la marca ARAMO (lleva al inicio).
const CHIP={recetas:'📖',frutas:'🍎',verduras:'🥬',hierbas:'🌿',despensa:'🥚',raices:'🥔'};
// La Feria (2026-11-24): cada categoría con la foto de un producto suyo (si no hay foto, su emoji)
const CAT_FOTO={frutas:'manzana',verduras:'cat_verduras',hierbas:'cat_hierbas',despensa:'huevos',raices:'papa',recetas:'cat_recetas'};
// Los 5 cuadros del Inicio (diseño Cuadros, 2026-11-26): Frutas, Verduras, Hierbas, Raíces y Despensa. Recetas va en "Más ideas".
const ORDEN_CATS=['frutas','verduras','hierbas','raices','despensa'];
const nomCat=k=>k==='recetas'?'Recetas':(CFG.pasillos||[]).find(p=>p.k===k)?.n||k;
// Íconos de línea (estilo Lucide): se pintan con el color de la letra
const IC={
  casa:'<path d="M15 21v-8a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v8"/><path d="M3 10a2 2 0 0 1 .709-1.528l7-5.999a2 2 0 0 1 2.582 0l7 5.999A2 2 0 0 1 21 10v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>',
  cesta:'<path d="m15 11-1 9"/><path d="m19 11-4-7"/><path d="M2 11h20"/><path d="m3.5 11 1.6 7.4a2 2 0 0 0 2 1.6h9.8a2 2 0 0 0 2-1.6l1.7-7.4"/><path d="M4.5 15.5h15"/><path d="m5 11 4-7"/><path d="m9 11 1 9"/>',
  camion:'<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
  persona:'<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  atras:'<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
  ok:'<path d="M20 6 9 17l-5-5"/>',
  x:'<path d="M18 6 6 18"/><path d="m6 6 12 12"/>',
  libro:'<path d="M12 7v14"/><path d="M3 18a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/>',
  paquete:'<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
};
const svgI=(k,cls='')=>`<svg class="ic${cls?' '+cls:''}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${IC[k]||''}</svg>`;
function titulo(t,o={}){return `${o.volver?`<button type="button" class="volver" data-act="ir" data-p="${o.volver}"><b aria-hidden="true">‹</b>${esc(o.volverTxt||'Volver')}</button>`:''}<div class="titulo"><h2>${t}</h2>${o.verdict?`<span class="verdict ${o.cls||''}">${esc(o.verdict)}</span>`:''}</div>`;}
function fila(e,t,s,act,attrs=''){return `<button type="button" class="fila-link" data-act="${act}" ${attrs}><span class="e">${e}</span><span class="t"><b>${t}</b>${s?`<small>${s}</small>`:''}</span><span class="go" aria-hidden="true">›</span></button>`;}
const seg=(botones,cls='')=>`<div class="segm ${cls}">${botones}</div>`;
const qcorto=(q,u)=>u==='kg'?fq(q)+' kg':fq(q);
const zona=s=>s?esc(s.zona||s.n):'';
const nombreSuc=s=>s?[s.n,s.zona].filter(Boolean).join(' '):'';
const fhm=hhmm=>fh(aFecha(0,hm(hhmm)));
// Estado de un pedido en palabras cortas, con su ícono, su avance (0-100) y su color (k): enviado, recibido, alistando, listo, entregado o cancelado
function estadoDe(o){
  const {r,n}=avance(o),f=N.faseDe?.(o)||'enviado',E=o.estado;
  if(E==='cancelado'){const t=o.rechazo?.por==='cliente'?'Rechazado por vos':o.rechazo?.por==='tienda'?'Rechazado por la tienda':'Cancelado';return {t,c:t,big:t,e:'✖️',p:0,f:'cancelado',k:'cancelado'};}
  const lista=E==='listo'&&f!=='entregado',env=!!o.retiro?.envio;
  const t=f==='confirmacion'?'Esperando tu confirmación':lista?'Lista':({enviado:'Enviado',recibido:'Recibido por la tienda',alistando:`Alistando · ${r} de ${n}`,entregado:'Entregado'}[f]||'');
  const e=f==='confirmacion'?'🧾':lista?'✅':({enviado:'📤',recibido:'📥',alistando:'🧑‍🌾',entregado:'🛍️'}[f]||'🧺');
  const p=f==='confirmacion'?62:lista?90:({enviado:12,recibido:38,alistando:75,entregado:100}[f]??0);
  const k=lista?'listo':f==='confirmacion'?'alistando':(['enviado','recibido','alistando','entregado'].includes(f)?f:'enviado');
  const big={enviado:'Enviado',recibido:'Recibido',alistando:'Alistando',listo:env?'En camino':'Listo',entregado:'Entregado'}[k];
  return {t,c:f==='confirmacion'?'Revisá tu cotización':big,big,e,p,f,k};
}
// ícono redondo del estado (arriba de Mi pedido)
const ICO_ESTADO={enviado:'cesta',recibido:'cesta',alistando:'cesta',listo:'paquete',entregado:'ok',cancelado:'x'};

// ── Inicio: La Feria en 6 cuadros ──
// Frutas, Verduras, Hierbas, Raíces, Despensa y Canasta. Buscar y la lista escrita quedan en un renglón tranquilo.
function cuadros(){
  const cats=ORDEN_CATS.map(k=>{
    const c=cat().filter(p=>p.c===k).length,fk=CAT_FOTO[k],conFoto=fk&&(FOTOS[fk]||FOTOS_EXTRA[fk]);
    return `<button type="button" class="qd qd-${k}${/^cat_/.test(fk)&&conFoto?' qd-foto':''}" data-act="pasillo" data-k="${k}"><span class="qd-e">${conFoto?foto(fk,CHIP[k],'cat-f'):(CHIP[k]||'🧺')}</span><b>${esc(nomCat(k))}</b><small>${c} ${c===1?'producto':'productos'}</small></button>`;
  }).join('');
  // Recetas es una categoría más (2026-12-16): misma forma que las otras, con su color; el id tlIdeas se queda como gancho
  const nr=RECETAS().length;
  return cats+`<button type="button" class="qd qd-recetas${FOTOS[CAT_FOTO.recetas]?' qd-foto':''}" id="tlIdeas" data-act="pasillo" data-k="recetas"><span class="qd-e">${FOTOS[CAT_FOTO.recetas]?foto(CAT_FOTO.recetas,'','cat-f'):svgI('libro')}</span><b>Recetas</b><small>${nr?`${nr} ${nr===1?'receta':'recetas'}`:'Para armar tu canasta'}</small></button>`;
}
// Franja delgada, del color del estado, por cada pedido en curso: abre Mi pedido
function franjas(){
  const pinta=(o,extra='')=>{const ea=estadoDe(o);return `<button type="button" class="franja f-${ea.k}" data-act="ver" data-id="${o.id}"${extra}><span>Tu pedido <b>${esc(o.ref)}</b> · ${esc(ea.c)}</span><i aria-hidden="true">›</i></button>`;};
  if(!CALMA())return pedidosVisibles().filter(o=>o.estado!=='entregado').slice(0,3).map(o=>pinta(o)).join('');
  // Una sola tarjeta (dueño, 1 ene 2027): la que pide respuesta; si ninguna, la más reciente. Las demás, en «Mis pedidos».
  const L=porVer(),p=L.find(o=>necesita(o))||L[0];if(!p)return '';
  return pinta(p,` data-pide="${esc(necesita(p))}"`)+(L.length>1?`<button type="button" class="fe-mas" data-act="nav" data-v="mis">y ${L.length-1} más</button>`:'');
}
// ── Cambiar un pedido ya enviado (mismo pedido, mismo Uber) ──
const ordenCambio=()=>C.cambio?N.get(C.cambio.id):null;
// El pedido abierto de ESA tienda (el más nuevo) al que se le puede sumar lo de la canasta: mismo pedido, mismo Uber.
const cambiableActivo=suc=>misPedidos().filter(o=>N.puedeCambiar(o)&&(!suc||o.sucursal===suc)).sort((a,b)=>Date.parse(b.created||0)-Date.parse(a.created||0))[0]||null;
function franjaCambio(){const o=ordenCambio();return o?`<div class="franja-cambio" id="tlFranjaCambio"><span><b>Agregando a tu pedido ${esc(o.ref)}</b><small>Es el mismo pedido y el mismo Uber</small></span><button type="button" class="fc-x" data-act="cambio-salir">Salir</button></div>`:'';}
const claveItem=x=>x.p.libre?claveBase(x.k)+'~'+U_COD[x.u]:x.k;
// Lo que sale en el pedido. Una unidad por confirmar (caja en vez de unidad) va también en el nombre, para que la caja no use otro precio
const nombreItem=x=>x.p.libre&&x.u!=='kg'&&x.p.uCobro!=='kg'?`${x.p.n} (por ${x.u==='unid'?'unidad':fu(x.u,1)})`:x.p.n;
function itemDe(x){return{k:claveItem(x),n:nombreItem(x),e:x.p.e,u:x.p.u,q:x.qb,p:x.p.p,cabys:String(x.p.cabys||''),...(x.u!==x.p.u?{pide:{q:x.q,u:x.u}}:{}),mad:x.mad||'',nota:x.nota||''};}
// La lista que se manda a la tienda: lo que no cambió se queda tal cual estaba en el pedido (con su peso), lo demás sale de la canasta de cambios
function itemsNuevos(){
  const o=ordenCambio();if(!o)return[];
  const mapV=new Map(o.items.map(i=>[i.k,i]));
  // Lo agotado no se manda ni se cobra (antes se colaba al sumar a un pedido abierto)
  const L=cestaItems().filter(x=>!x.p.agotado||mapV.has(claveItem(x))).map(x=>{const v=mapV.get(claveItem(x));if(v){const qv=v.pide?+v.pide.q:+v.q,uv=v.pide?v.pide.u:v.u;if(Math.abs(qv-x.q)<1e-9&&uv===x.u)return v;}return itemDe(x);});
  const ks=new Set(L.map(i=>i.k));
  return[...L,...(C.cambio.fijos||[]).filter(i=>!ks.has(i.k))];
}
function cestaDeItems(items){
  const cesta={},fijos=[];
  items.forEach(i=>{const p=prod(i.k);if(!p){fijos.push(i);return;}const ul=unidadLibreDe(i.k);cesta[i.k]={q:i.pide?+i.pide.q:+i.q,...(ul?{u:ul}:i.pide&&i.pide.u!==p.u?{u:i.pide.u}:{}),mad:i.mad||'',nota:i.nota||''};});
  return{cesta,fijos};
}
function entrarCambio(o,suma){
  if(!N.puedeCambiar(o)){toast('Este pedido ya no se puede cambiar: escribile a la tienda');return;}
  C.cambio={id:o.id,ref:o.ref,prev:{cesta:JSON.parse(JSON.stringify(C.cesta)),suc:C.retiro.suc,nota:C.nota},fijos:[]};
  C.retiro.suc=o.sucursal;_cat=null;C.q='';C.parse=null;
  const {cesta,fijos}=cestaDeItems(o.items);C.cesta=cesta;C.cambio.fijos=fijos;
  if(suma)Object.entries(suma).forEach(([k,v])=>{const p=prod(k);if(!p)return;const u=esLibre(p,v.u)?v.u:unidadDe(p,v.u),kk=claveDe(p,u),c=C.cesta[kk];
    if(!c){C.cesta[kk]=v;return;}
    sumarEn(k,+v.q,u);if(v.nota&&!String(c.nota||'').includes(v.nota))C.cesta[kk].nota=[c.nota,v.nota].filter(Boolean).join(' · ').slice(0,120);});
  guardar();ir('cambio');
}
function salirCambio(volver){
  const c=C.cambio;if(!c)return;
  if(C.wa?.cambio===c.id)C.wa=null;
  C.cesta=c.prev?.cesta||{};if(c.prev?.suc)C.retiro.suc=c.prev.suc;_cat=null;C.cambio=null;guardar();
  if(volver&&c.id&&N.get(c.id))ver(c.id);else ir('armar');
}
// Sumar la canasta a un pedido abierto de la misma tienda: mismo camino que «Cambiar mi pedido» (la nube lo revalida
// y el Mostrador ve el aviso de cambios), pero de una vez, sin pasar por la pantalla de cambios.
async function unirAlPedido(o){
  if(!N.puedeCambiar(o)){C.aparte=true;guardar();toast('Tu pedido '+o.ref+' ya avanzó: este va como pedido aparte');pintarMesa();return;}
  entrarCambio(o,JSON.parse(JSON.stringify(C.cesta)));
  await enviarCambios({unir:true});
}
async function enviarCambios(op={}){
  const c=C.cambio,o=c&&N.get(c.id);if(!o)return;
  if(!N.puedeCambiar(o)){toast('Tu pedido ya avanzó: escribile a la tienda para cambiarlo');salirCambio(true);return;}
  const nuevos=itemsNuevos(),sim=N.simularCambio(o,nuevos);
  if(!sim.hay){toast('Todavía no cambiaste nada');return;}
  const btn=$('tlEnviarCambios');if(btn){btn.disabled=true;btn.textContent='Enviando…';}
  const firma=L=>(L||[]).map(i=>i.k+'|'+(+i.q)).sort().join(';');
  let aplicado=false;
  const wa=C.wa&&(C.wa.cambio===c.id||(op.unir&&!C.wa.cambio))?C.wa:null;
  const x=await N.cambiar(o.id,y=>{if(!N.puedeCambiar(y))return;aplicado=N.aplicarCambioCliente(y,nuevos).hay;if(aplicado){if(wa){y.origen=y.origen||'whatsapp';y.textoOriginal=[y.textoOriginal,textoParaPedido(wa.texto)].filter(Boolean).join('\n\n').slice(-2000);}y.subacciones={accion:'cambiar'};y._ev={tipo:'cambiado',monto:N.totalDe(y)};}},'cliente',sim.txt);
  if(!x||!aplicado){toast('Tu pedido ya avanzó: escribile a la tienda para cambiarlo');salirCambio(true);return;}
  // La nube dijo que no (ya pagó, ya avanzó, cantidad no válida…): se vuelve a lo que dice la nube y se explica por qué
  const rz=N.rechazo?.(o.id);
  if(rz){await N.restaurarDeNube?.(o.id);toast('No se pudo cambiar: '+rz);if(btn){btn.disabled=false;btn.textContent='Enviar cambios a la tienda';}render();return;}
  let ok=true;
  if(N.modo()==='nube'&&N.refrescarPedido){
    const antes=N.estadoEnvio?.(o.id)==='pendiente';
    await N.refrescarPedido(o.id);
    const y=N.get(o.id);ok=!!y&&firma(y.items)===firma(x.items);
    if(!ok){await N.restaurarDeNube?.(o.id);toast(N.ultimoError?'No se pudo cambiar: '+N.ultimoError:'La tienda no pudo recibir tus cambios. Probá de nuevo en un momento.');if(btn){btn.disabled=false;btn.textContent='Enviar cambios a la tienda';}return;}
  }
  const pendiente=N.estadoEnvio?.(o.id)==='pendiente';
  if(wa||C.wa?.cambio===c.id)C.wa=null;
  C.cesta=op.unir?{}:(c.prev?.cesta||{});if(c.prev?.suc)C.retiro.suc=c.prev.suc;_cat=null;C.cambio=null;C.aparte=false;guardar();
  buzz([30,40,30]);fiesta(['✏️','✅']);
  if(op.unir){toast(pendiente?'⏳ Lo sumamos a tu pedido '+o.ref+' · se envía apenas haya señal':'✅ Lo sumamos a tu pedido '+o.ref+(o.retiro?.envio?' · mismo Uber, sin otro envío':' · lo recogés todo junto'));ver(o.id);return;}
  toast(pendiente?'⏳ Tus cambios a '+o.ref+' quedaron guardados · se envían apenas haya señal':'✅ Cambios enviados a '+o.ref+' · la tienda ya los ve');
  ver(o.id);
}
function mesaArmar(){
  const n=cestaN(),u=ultimoPedido(),a=activo(),buscando=!!C.q.trim()||!!C.parse;
  return `<div class="ini${buscando?' buscando':''}" id="tlIni">
  ${C.cambio?franjaCambio():franjas()}
  <h2 class="ini-t">La Feria</h2>
  <div class="buscar" id="tlBuscar">
    <form class="ask" id="tlAsk" autocomplete="off" role="search"><svg class="lupa" viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg><input id="tlQ" type="search" enterkeyhint="search" placeholder="Buscá o escribí tu lista" value="${esc(C.q)}" aria-label="Buscar un producto o escribir tu lista"><button type="button" class="limpiar" id="tlLimpiar" data-act="limpiar-q" aria-label="Borrar"${C.q?'':' hidden'}>✕</button></form>
    ${botonWA()}
  </div>
  <div id="tlMenu"${buscando?' hidden':''}>
    ${!buscando&&!C.cambio?window.FeriaPromos?.promesa?.()||'':''}
    <nav class="cuadros" id="tlPasillos" aria-label="Categorías">${cuadros()}</nav>
    ${u&&!n&&!a&&!C.cambio?`<button type="button" class="renglon repetir" data-act="repetir" data-id="${u.id}" data-express="1"><span class="rg-e">${emojis(u.items,3)}</span><span class="t"><b>Repetir mi último pedido</b><small>${u.items.length} ${u.items.length===1?'producto':'productos'} · ${$t(N.totalDe(u))}</small></span><span class="go" aria-hidden="true">›</span></button>`:''}
    ${!C.cambio?window.FeriaPromos?.inicio?.()||'':''}
    ${!MINI?`<section class="referir-card" aria-label="Compartir ARAMO"><span class="referir-e" aria-hidden="true">🤝</span><span class="referir-t">${window.FeriaPromos?.invitaTxt?.()||'<b>Invitá a alguien a La Feria</b><small>Compartí ARAMO en un toque y ayudanos a llevar frescura a más casas.</small>'}</span><button type="button" class="referir-btn" data-act="compartir">Compartir</button></section>`:''}
  </div>
  <div id="tlParse">${parseHtml()}</div>
  <div class="grid-tit" id="tlGridTit"></div>
  <div class="prods" id="tlGrid"></div>
  </div>`;
}
// ── Mis pedidos (barra de abajo): los que van en curso arriba, los anteriores abajo con «Repetir» ──
const primeraMayus=t=>String(t||'').replace(/^./,c=>c.toUpperCase());
function barraPasos(o){
  const paso=N.paso4De?.(o)||'',i=(N.FASES4||[]).findIndex(x=>x.k===paso);
  return `<span class="fe-pasos" aria-hidden="true">${(N.FASES4||[]).map((p,j)=>`<i class="${j<i||(j===i&&paso==='entregado')?'si':j===i?'ya':''}"></i>`).join('')}</span>`;
}
function pedidoEnCurso(o){
  const ea=estadoDe(o),pide=necesita(o);
  return `<button type="button" class="fe-ped f-${ea.k}${pide?' pide':''}" data-act="ver" data-id="${o.id}"><span class="fe-ped-r">Pedido ${esc(o.ref)} · ${$t(N.totalDe(o))}</span><span class="fe-ped-t">${esc(pide||ea.t)}</span>${o.estado==='cancelado'?'':barraPasos(o)}<span class="fe-ped-d">${esc(primeraMayus(fdia(o.created)))} · ${esc(fh(o.created))}</span><span class="fe-ped-go"><span class="sr">Ver cómo va</span></span></button>`;
}
function pedidoAnterior(o){
  const mal=o.estado==='cancelado',sePuede=(o.items||[]).some(i=>{const p=prod(i.k);return p&&!p.agotado&&i.estado!=='nohay';});
  return `<div class="fe-ant"><button type="button" class="bit-r" data-act="ver" data-id="${o.id}"><span class="e pila">${[...(o.items||[])].sort(porNombre).slice(0,3).map(i=>`<i>${foto(i.k,i.e)}</i>`).join('')}</span><span class="t"><b>${esc(o.ref)} · ${$t(N.totalDe(o))}</b><small${mal?' class="mal"':''}>${mal?'Cancelado':'Entregado'} · ${esc(new Date(o.created).toLocaleDateString('es-CR',{day:'numeric',month:'short',...TZ}).replace('.',''))}</small></span></button>${sePuede?`<button type="button" class="fe-rep" data-act="repetir" data-id="${o.id}" aria-label="Repetir el pedido ${esc(o.ref)}">Repetir</button>`:''}</div>`;
}
function mesaMis(){
  const L=[...misPedidos()].sort(nuevosPrimero),curso=porVer().sort((a,b)=>!!necesita(b)-!!necesita(a)),prev=L.filter(o=>!curso.some(x=>x.id===o.id)).slice(0,30);
  const cab='<h2 class="fe-t">Mis pedidos</h2>';
  if(!L.length)return `<div class="fe-pant" id="tlMis">${cab}<div class="fe-vacio"><span class="fe-vacio-i" aria-hidden="true">${svgI('paquete')}</span><b>Todavía no tenés pedidos</b><p>Cuando pidás, aquí ves cómo va cada uno.</p><button type="button" class="btn w" data-act="nav" data-v="inicio">Ir a comprar</button></div></div>`;
  return `<div class="fe-pant" id="tlMis">${cab}
    <p class="grupo-h">En curso</p>${curso.length?`<div class="fe-curso">${curso.map(pedidoEnCurso).join('')}</div>`:'<p class="fe-nada">Ahora no tenés ninguno en curso.</p>'}
    ${prev.length?`<p class="grupo-h">Anteriores</p><div class="grupo fe-ants">${prev.map(pedidoAnterior).join('')}</div>`:''}</div>`;
}

// ── Mi perfil (barra de abajo): la cuenta, mis datos, avisos y ajustes, ayuda y condiciones ──
const icoC=(n,t=22)=>window.Calma?.icono?.(n,{t})||'';
function mesaPerfil(){
  sincronizarPerfilAuth();
  const a=N.authEstado?.()||{},P=C.perfil,dark=temaActual()==='dark',av=N.avisos,perm=av.soportado?.()?av.permiso?.():'';
  const tarjeta=(ic,t,p,botones='')=>`<section class="fe-cuenta"><span class="fe-cuenta-i" aria-hidden="true">${icoC(ic,28)}</span><b>${t}</b><p>${p}</p>${botones}</section>`;
  const S=cuentaActiva()?bloquesSocio(miCuenta().saldo):null;
  const cuenta=S?S.cabeza:!a.disponible?tarjeta('nube','Pedís sin cuenta','La conexión para iniciar sesión todavía no está disponible.')
    :a.user?tarjeta('mensaje','Confirmá tu correo',`Buscá nuestro mensaje en ${esc(a.email||'tu correo')} y después iniciá sesión.`,'<button type="button" class="btn w" data-act="cuenta" data-v="entrar">Iniciar sesión</button>')
    :tarjeta('persona','Tu cuenta','Para pedir no hace falta. Con cuenta guardás tus pedidos y ganás hojas.','<button type="button" class="btn w" data-act="cuenta" data-v="entrar">Iniciar sesión</button><button type="button" class="btn ghost w" data-act="cuenta" data-v="crear">Crear cuenta</button>');
  const dirs=cuentaActiva()?C.direcciones||[]:[];
  const ajustes=[
    perm?`<button type="button" class="fila-link" data-act="avisame"${perm==='default'?'':' disabled'}><span class="e">🔔</span><span class="t"><b>Avisos al teléfono</b><small>${perm==='granted'?'Activados':perm==='denied'?'Bloqueados en los ajustes del teléfono':'Tocá para activarlos'}</small></span></button>`:'',
    `<button type="button" class="fila-link" data-act="tema"><span class="e">${dark?'☀️':'🌙'}</span><span class="t"><b>${dark?'Usar tema claro':'Usar tema oscuro'}</b></span></button>`,
    `<button type="button" class="fila-link" data-calma="pantalla"><span class="e">${icoC('pantalla')}</span><span class="t"><b>Pantalla</b><small>Letra grande</small></span><span class="go" aria-hidden="true">›</span></button>`,
  ].join('');
  return `<div class="fe-pant" id="tlPerfil"><h2 class="fe-t">Mi perfil</h2>
    ${cuenta}${S?S.premios:''}
    <p class="grupo-h">Mis datos <small>para tus pedidos</small></p>
    <div class="grupo"><label class="g-fila"><span class="g-l">Nombre</span><input id="tlDatosNom" placeholder="Tu nombre" autocomplete="name" value="${esc(P.nombre)}"></label>
      <label class="g-fila"><span class="g-l">Teléfono</span><input id="tlDatosTel" type="tel" inputmode="tel" autocomplete="tel" placeholder="8888-8888" maxlength="20" value="${esc(P.tel)}"></label>
      <label class="g-fila"><span class="g-l">Correo <small>opcional</small></span><input id="tlDatosCorreo" type="email" autocomplete="email" placeholder="vos@correo.com" value="${esc(P.correo||perfilCorreo())}"></label></div>
    ${dirs.length?`<p class="grupo-h">Mis direcciones</p><div class="grupo fe-dirs">${dirs.map(d=>`<div class="fe-dir"><b>${esc(d.nombre||'Dirección')}</b>${d.senas?`<small>${esc(d.senas)}</small>`:''}</div>`).join('')}</div>`:''}
    <div class="grupo fe-per"><span class="t"><b>Personas en casa</b><small>Para las cantidades de las recetas</small></span><div class="step-q"><button type="button" data-act="personas" data-v="-1" aria-label="Menos personas">−</button><em>${+C.personas||4}</em><button type="button" data-act="personas" data-v="1" aria-label="Más personas">+</button></div></div>
    <p class="grupo-h">Ajustes</p><div class="grupo">${ajustes}</div>
    <p class="grupo-h">Más</p><div class="grupo">${fila('🎁','Mis premios y promos','Raspaditas y regalos','pm-promos')}${fila('🤝','Regalale a un vecino su primer envío','Compartí La Feria','compartir')}</div>
    ${S?S.consumo:''}
    ${ayudaHtml()}
    ${cuentaActiva()?cuentaPerfilHtml():''}${LEGAL}</div>`;
}

// ── Categoría: banda de su color (← vuelve al Inicio) y los productos en mosaicos grandes ──
function mesaCat(){
  if(C.pasillo!=='recetas'&&!ORDEN_CATS.includes(C.pasillo))C.pasillo='frutas';
  const nav=['recetas',...ORDEN_CATS].map(k=>`<button type="button" class="cat-switch-btn${C.pasillo===k?' on':''}" data-act="pasillo" data-k="${k}"><span>${CHIP[k]||'🧺'}</span><small>${esc(nomCat(k))}</small></button>`).join('');
  return `<div class="cat-pant">${C.cambio?franjaCambio():''}<header class="cat-banda qd-${C.pasillo}" id="tlGridTit"></header><nav class="cat-switch" aria-label="Cambiar categoría">${nav}</nav><div class="prods" id="tlGrid"></div></div>`;
}
// Un renglón de la lista: se marca o se quita con el ✓, y «Editar» abre la cantidad y la unidad ahí mismo
const parsePrecio=x=>{const u=x.u||x.p.u;return esLibre(x.p,u)||!(+x.p.p>0)?'precio por confirmar':'≈ '+$c(N.redondear5(aBase(x.p,x.q,u)*x.p.p));};
function parseFila(x,i){
  if(!x.p)return `<div class="pl no"><span class="pl-e" aria-hidden="true">❓</span><span class="pl-t"><b>${esc(x.txt)}</b><small>No lo encontramos: buscalo por su nombre</small></span></div>`;
  const p=x.p,u=x.u||p.u,ag=!!p.agotado,ab=x.edit&&!ag;
  return `<div class="pl${x.on?' on':''}${ab?' abierto':''}">
    <button type="button" class="pl-ck chip${x.on?' on':''}" data-act="parse-t" data-i="${i}" aria-pressed="${!!x.on}" aria-label="${x.on?'Quitar':'Incluir'} ${esc(p.n)}"${ag?' disabled':''}><span aria-hidden="true">${x.on?'✓':''}</span></button>
    <span class="pl-e">${foto(p.k,p.e)}</span>
    <span class="pl-t"><b>${esc(p.n)}</b><small><strong>${esc(qtxt(x.q,u))}</strong> · ${ag?'agotado hoy':parsePrecio(x)}</small>${x.duda&&!ab&&!ag?'<small class="pl-duda">¿No eran kilos? Tocá Editar</small>':''}</span>
    ${ag?'':`<button type="button" class="pl-ed" data-act="parse-ed" data-i="${i}" aria-expanded="${!!ab}">${ab?'Listo':'Editar'}</button>`}
    ${ab?`<div class="pl-edit"><div class="pl-uni" role="group" aria-label="Unidad">${unidadesEditar(p,u).map(k=>`<button type="button" class="${k===u?'on':''}" data-act="parse-u" data-i="${i}" data-v="${k}">${NOM_U[k]||fu(k,2)}</button>`).join('')}</div>
      <div class="step-q pl-q"><button type="button" data-act="parse-menos" data-i="${i}" aria-label="Menos">−</button><label><input type="text" inputmode="${u==='kg'?'decimal':'numeric'}" maxlength="6" autocomplete="off" data-pq="${i}" value="${esc(numTxt(x.q))}" aria-label="Cantidad de ${esc(p.n)}"><small>${esc(fu(u,x.q))}</small></label><button type="button" data-act="parse-mas" data-i="${i}" aria-label="Más">+</button></div>
      ${esLibre(p,u)?`<p class="pl-nota">La tienda te confirma el precio por ${esc(fu(u,1)==='unid.'?'unidad':fu(u,1)==='kg'?'kilo':fu(u,1))} antes de que pagués.</p>`:''}</div>`:''}
  </div>`;
}
function parsePoner(i,q,u){const x=C.parse?.[i];if(!x?.p)return;x.u=u||x.u||x.p.u;x.q=limpiaQ(q,x.u)||x.q;x.qb=null;x.duda=false;x.on=!x.p.agotado;}
// Lo que se escribe a mano en la cantidad: se guarda al vuelo y el renglón se vuelve a pintar al salir de la casilla
document.addEventListener('input',e=>{const i=e.target.dataset?.pq;if(i==null)return;const v=parseFloat(String(e.target.value).replace(',','.'));if(v>0)parsePoner(+i,v);});
document.addEventListener('change',e=>{if(e.target.dataset?.pq!=null)setTimeout(pintarParse,0);});
const pintarParse=()=>{const el=$('tlParse');if(el)el.innerHTML=parseHtml();};
function parseHtml(){
  const P=C.parse;if(!P)return '';
  const ok=P.filter(x=>x.p&&x.on);
  return `<div class="parse"><p class="parse-h">✨ Esto encontramos en tu lista</p><div class="pl-filas">${P.map(parseFila).join('')}</div><div class="parse-a"><button type="button" class="btn" data-act="parse-ok" ${ok.length?'':'disabled'}>Agregar ${ok.length} a la canasta</button><button type="button" class="btn ghost" data-act="parse-no">Cancelar</button></div></div>`;
}
// El renglón de un producto en la canasta: el de su unidad de siempre o, si solo lo pidió en otra (2 cajas), ese
const claveEnCesta=k=>C.cesta[k]?k:Object.keys(C.cesta).find(x=>claveBase(x)===k)||k;
// Tarjeta de producto: el emoji en su plato, nombre y precio. El + flota y se abre en − cantidad +.
function tile(p,i){
  const x=linea(claveEnCesta(p.k)),q=x?.q||0,kq=x?.k||p.k;
  return `<div class="pt c-${esc(p.c||'')}${FOTOS[p.k]?' con-foto f-'+(FOTOS[p.k].t||'foto'):''}${q?' in':''}${p.agotado?' off':''}${kq===C.ultimo?' pop':''}${kq===C.toque?' toque':''}" style="--i:${Math.min(i||0,18)}" role="button" tabindex="0" data-act="tile" data-k="${p.k}" aria-label="${esc(p.n)}">
    <span class="pt-plato">${FOTOS[p.k]?foto(p.k,p.e,'pt-f'):`<span class="pt-e">${p.e}</span>`}${p.agotado?'<span class="pt-ago">Agotado</span>':''}</span>
    <span class="pt-n">${esc(p.n)}</span><span class="pt-p">${porU(p)}</span>
    <span class="pt-c">${p.agotado?'':q?`<span class="step-q"><button type="button" data-act="menos" data-k="${kq}" aria-label="Menos ${esc(p.n)}">−</button><em${x.p.libre?' class="larga"':''}>${esc(x.p.libre?qtxt(q,x.u):qcorto(q,x?.u||p.u))}</em><button type="button" data-act="mas" data-k="${kq}" aria-label="Más ${esc(p.n)}">+</button></span>`:'<span class="pt-add" aria-hidden="true">+</span>'}</span>
  </div>`;
}
// La foto del plato (canasta-fotos.js), solo con el diseño Calma. Las recetas que crea la tienda no tienen: quedan como siempre.
const fotoReceta=k=>document.documentElement.classList.contains('calma')?(window.ARAMO_FOTOS_RECETAS||{})[k]||null:null;
const imgReceta=(f,cls)=>`<span class="${cls}"><img src="${esc(f.f)}" alt="" width="640" height="480" loading="lazy" decoding="async" draggable="false"></span>`;
function receta(r,i){
  const ing=r.items.map(([k])=>prod(k)).filter(Boolean),fr=fotoReceta(r.k);
  if(fr)return `<button type="button" class="receta re-con-foto rc-${esc(r.c||'')}" style="--i:${Math.min(i||0,18)}" data-act="receta" data-k="${r.k}">${imgReceta(fr,'re-foto')}<span class="re-n">${esc(r.n)}</span><span class="re-s">Para ${C.personas} · ${$t(costoReceta(r,C.personas))}</span></button>`;
  return `<button type="button" class="receta rc-${esc(r.c||'')}" style="--i:${Math.min(i||0,18)}" data-act="receta" data-k="${r.k}"><span class="re-e">${r.e}</span><span class="re-n">${esc(r.n)}</span><span class="re-i">${ing.slice(0,5).map(p=>`<i>${foto(p.k,p.e)}</i>`).join('')}</span><span class="re-s">Para ${C.personas} · ${$t(costoReceta(r,C.personas))}</span></button>`;
}
const NUM_RX=/\b(un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|doce|media|medio|kilo|kilos|docena)\b/;
const pareceLista=t=>/\d|,|;|\n/.test(t)||NUM_RX.test(norm(t));
// En la pantalla Categoría salen sus productos en mosaicos; en el Inicio solo salen los resultados de buscar o de la lista escrita.
function pintarGrid(){
  const g=$('tlGrid');if(!g)return;
  const enCat=vistaActual()==='cat';
  const modoLista=!enCat&&!!C.parse;
  const q=enCat||modoLista?'':norm(C.q).replace(/[\d.,]+/g,' ').replace(/\b(kg|kilos?|unid\w*|rollos?)\b/g,' ').trim();
  const menu=$('tlMenu'),ideas=$('tlIdeas'),ini=$('tlIni');
  const oculta=!!q||modoLista;
  if(menu)menu.hidden=oculta;if(ideas)ideas.hidden=oculta;if(ini)ini.classList.toggle('buscando',oculta);
  const recetas=enCat&&C.pasillo==='recetas';
  if(enCat){const on=document.querySelector('.cat-switch-btn.on');if(on&&on.offsetParent){const nv=on.parentElement;nv.scrollLeft=Math.max(0,nv.scrollLeft+on.getBoundingClientRect().left-nv.getBoundingClientRect().left-(nv.clientWidth-on.offsetWidth)/2);}} // la ficha de la categoría de ahora queda a la vista (Recetas va al final)
  g.classList.toggle('entra',!!C.animGrid);C.animGrid=false;
  g.classList.toggle('con-recetas',recetas);
  g.dataset.cat=enCat?C.pasillo:(q?'res':'');
  let lista=null;
  if(modoLista)g.innerHTML='';
  else if(recetas){lista=RECETAS();g.innerHTML=lista.map((r,i)=>receta(r,i)).join('');}
  else if(enCat){lista=cat().filter(p=>p.c===C.pasillo).sort(porNombre);g.innerHTML=lista.map((p,i)=>tile(p,i)).join('');}
  else if(q){
    const w=q.split(/\s+/).filter(t=>!VACIAS.has(t));lista=cat().filter(p=>{const n=norm(p.n);return w.every(t=>n.includes(t.replace(/(es|s)$/,'')));}).sort(porNombre);
    g.innerHTML=lista.length?lista.map((p,i)=>tile(p,i)).join(''):`<div class="vacio"><b>🔍</b>No encontramos “${esc(C.q)}”.<button type="button" class="link" data-act="limpiar-q">Ver todo</button></div>`;
  }else g.innerHTML='';
  // Título: en la categoría es la banda de color (← vuelve al Inicio, nombre y cuántos hay); en el Inicio solo aparece al buscar
  const tt=$('tlGridTit');
  if(tt){
    const n=lista?lista.length:0,uni=recetas?(n===1?'receta':'recetas'):(n===1?'producto':'productos');
    if(enCat)tt.innerHTML=`<button type="button" class="atras" data-act="ir" data-p="armar" aria-label="Volver a La Feria">${svgI('atras')}</button><div class="cb-t"><h2>${esc(nomCat(C.pasillo))}</h2><small>${n} ${uni}</small></div>`;
    else{tt.hidden=modoLista||!lista;tt.innerHTML=lista?`<h3>Resultados</h3><small>${n} ${uni}</small>`:'';}
  }
}

// ── Paso 1 · Tu canasta ──
const BASURA='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/></svg>';
const cabSub=(t,atras)=>`<div class="sub-cab"><button type="button" class="atras" data-act="ir" data-p="${atras}" aria-label="Volver">${svgI('atras')}</button><h2>${t}</h2></div>`;
const pastilla=(txt='Falta')=>`<em class="falta-p">${txt}</em>`;
// Un bloque (renglón blanco): ícono de color, etiqueta, línea chica y a la derecha el monto, ✓ o "Falta"
const bloque=(id,color,ico,tit,sub,der,act,falta)=>`<button type="button" class="bq${falta?' bq-falta':''}" id="tlBl_${id}" data-act="ir" data-p="${act}" style="--bc:${color}"><span class="bq-i">${ico}</span><span class="bq-t"><b>${tit}</b><small>${sub}</small></span><span class="bq-d">${der}</span></button>`;
function mesaCanasta(){
  const it=cestaItems(),n=it.length;
  if(!n)return cabSub('Tu canasta','armar')+`<div class="vacia"><span class="va-e">🧺</span><h2>Tu canasta está vacía</h2><p>Agregá frutas y verduras y aquí las vas a ver.</p><button type="button" class="btn big" data-act="nuevo">Ver productos</button></div>`;
  asegurarRetiro();
  const r=C.retiro,s=suc(r.suc),env=esEnvio(),ee=env&&s&&r.ubi?envioEstimado(s,r.ubi):null,eu=ee&&!ee.fuera?ee:null;
  const tot=cestaTotal(),sp=it.filter(x=>!x.p.agotado&&!(+x.p.p>0)).length,peso=cestaPeso();
  const fR=faltaRetiro(),fD=faltaDatos()||faltaPago(),fA=faltaArmar()||(fR&&fR.p==='canasta'?fR:null),fl=faltaAlgo();
  // Entrega: "Lo recojo · Moravia · hoy 4:30" o "Envío Uber · 2,9 km"
  const h=horaRetiro(),hTxt=h?(r.modo==='asap'?`lo antes posible (≈ ${fh(h)})`:`${fdia(h)} ${fh(h)}`):'elegí la hora';
  const entSub=env?(ee?(ee.fuera?'Envío Uber · fuera de la zona':`Envío Uber · ${kmTxt(ee.km)} km · ${hTxt}`):'Envío Uber · falta tu ubicación'):`Lo recojo · ${esc(sucursalCorta(s))} · ${hTxt}`;
  const entDer=fR&&fR.p!=='canasta'?pastilla():env?(eu?`<span class="bq-m">≈ ${$c(eu.costo)}</span>`:''):'<span class="bq-m gratis">Gratis</span>';
  const datSub=fD?esc(fD.m):`${esc(perfilNombre())} · ${esc(fmtTel(perfilTelefono()))}`;
  const datDer=fD?pastilla():'<i class="bq-ok" aria-label="Listo">✓</i>';
  const sp_=N.sinpeDe(s?.k),num=telDig(sp_.numero);
  const abiertoAqui=!C.cambio&&cambiableActivo(s?.k||C.retiro.suc),unirA=abiertoAqui&&!C.aparte?abiertoAqui:null;
  const juntoTxt=o=>o?.retiro?.envio?'va en el mismo Uber, sin cobrar otro envío':'lo recogés todo junto';
  const unirHtml=unirA?`<section class="unir" id="tlUnir"><b>Se suma a tu pedido ${esc(unirA.ref)}</b><small>Ya tenés un pedido abierto en ${esc(sucursalCorta(s))}: esto se agrega a ese mismo pedido y ${juntoTxt(unirA)}.</small><button type="button" class="link unir-aparte" data-act="pedido-aparte">Prefiero un pedido aparte</button></section>`
    :abiertoAqui?`<section class="unir aparte" id="tlUnir"><small>Va como un pedido aparte de ${esc(abiertoAqui.ref)}.</small><button type="button" class="link unir-aparte" data-act="pedido-unir">Mejor sumarlo a ${esc(abiertoAqui.ref)}</button></section>`:'';
  const eP=env&&eu?{...eu,rango:N.rangoEnvio(eu,tot)}:null,pr=premioSel(),L=N.lealtad(),c=cuentaActiva()&&perfilOk()?miCuenta():null;
  // Envío gratis por una promo (primer pedido o raspadita): ARAMO pone todo el Uber (feria-promos.js)
  const gratis=!unirA&&!!eP&&!!window.FeriaPromos?.envioGratis?.(),dobles=L.dobles||!!window.FeriaPromos?.hojasDobles?.();
  return cabSub('Tu canasta','armar')+avisoAgotados()+`<div class="bloques" id="tlSecBloques">
    ${bloque('canasta','#1d2a22',svgI('cesta'),'Canasta',`${n} ${n===1?'cosa':'cosas'}${peso?` · ≈ ${kg(peso)} kg`:''}${sp?` · ${sp} con precio al pesar`:''}`,fA?pastilla():`<span class="bq-m">${$t(tot)}</span>`,'lista',!!fA)}
    ${bloque('entrega','#178276',svgI(env?'camion':'casa'),'Entrega',unirA?(unirA.retiro?.envio?'Va con tu pedido '+esc(unirA.ref)+' · mismo Uber':'Lo recogés con tu pedido '+esc(unirA.ref)):entSub,unirA?'<span class="bq-m gratis">'+(unirA.retiro?.envio?'Mismo Uber':'Junto')+'</span>':gratis&&!(fR&&fR.p!=='canasta')?'<span class="bq-m gratis">Gratis 🎁</span>':entDer,'entrega',!unirA&&!!fR&&fR.p!=='canasta')}
    ${bloque('datos','#c9621a',svgI('persona'),'Tus datos',datSub,datDer,'datos',!!fD)}
  </div>
  ${it.length?`<div class="grupo cesta canasta-preview" aria-label="Productos en la canasta">${it.map(lineaHtml).join('')}</div>`:''}
  ${waNotaHtml()}
  ${unirA?'':window.FeriaPromos?.canasta?.()||''}
  ${unirHtml}<section class="bq-hondo" id="tlPagar"><small>${unirA?'Se suma a tu pedido (aprox.)':'Total aproximado'}</small><b class="bq-tot" id="tlTotal">${tot>0?'≈ '+$c(unirA?tot:totalPagar()):'Al pesar'}</b><p class="bq-nota">${unirA?'Sin otro envío. La tienda pesa y te confirma el total nuevo de '+esc(unirA.ref)+'.':'La tienda pesa y te confirma el total. '+(CALMA()&&C.pago.metodo!=='sinpe'&&N.PAGOS[C.pago.metodo]?N.PAGOS[C.pago.metodo].txt:'Pagás por SINPE después.')}</p>${eP&&!unirA?(gratis?`<p class="bq-nota">🎁 Envío gratis: el Uber lo pone ARAMO.</p>`:`<p class="bq-nota">Envío Uber: entre <b>${$c(eP.rango.min)}</b> y <b>${$c(eP.rango.max)}</b> (te confirmamos el monto exacto con el total)</p>`):''}<button type="button" class="bq-pagar" id="tlSellar" data-act="pedir">${unirA?'Agregar a mi pedido '+esc(unirA.ref):'Enviar pedido'}</button>${fl?`<p class="bq-aviso" role="status">${esc(fl.b||fl.m)}</p>`:''}</section>
  <div class="resumen quieto"><div><span>Productos</span><b>${$t(tot)}</b></div>${env?`<div><span>Envío con Uber · tu parte</span><b>${gratis?'🎁 Gratis':eP?'≈ '+$c(eP.costo):ee?'fuera de zona':'elegí ubicación'}</b></div>${eP&&!gratis?`<p class="reparte-r">${reparteTxt(eP)}</p>`:''}`:''}${pr?`<div class="desc"><span>🎁 ${esc(pr.n)}</span><b>−${$c(pr.valor)}</b></div>`:''}${L.activa&&c?`<div class="gana"><span>🍃 Con este pedido ganás</span><b>~${hojasEstimadas()} ${hojasEstimadas()===1?'hoja':'hojas'}${dobles?' 🔥':''}</b></div>`:''}${CALMA()?'':`<p>${sp?`${sp} ${sp===1?'producto va':'productos van'} con precio al pesar. `:''}Es un monto aproximado: la tienda pesa, ve qué hay y qué no hay, y te confirma el total antes de que pagués.</p>`}</div>
  ${sinpeInfo(s)}`;
}
// Una fila de la lista (Canasta y Cambiar mi pedido): foto, nombre, precio y − cantidad +
function lineaHtml(x){const ag=!!x.p.agotado,min=ag||x.q<=pasoU(x.p,x.u)+1e-9;return `<div class="linea c-${esc(x.p.c||'')}${ag?' agotada':''}${x.k===C.toque?' toque':''}${x.k===C.ultimo?' nueva':''}" role="button" tabindex="0" data-act="info" data-k="${x.k}" aria-label="${esc(x.p.n)}: detalles"><span class="li-e">${foto(x.k,x.p.e)}</span><span class="t"><b>${esc(x.p.n)}</b><small>${x.p.libre?'La tienda te dice el precio':esc(porU(x.p))}${x.u!==x.p.u?' · ≈ '+esc(qtxt(x.qb,x.p.u)):''}</small>${x.mad||x.nota?`<span class="li-n">${[x.mad?MAD[x.mad]:'',x.nota||''].filter(Boolean).map(esc).join(' · ')}</span>`:''}</span><span class="pz">${ag?'Agotado':+x.p.p>0?$c(x.qb*x.p.p):x.p.libre?'Por confirmar':'Al pesar'}</span><span class="step-q"><button type="button" class="${min?'quita':''}" data-act="menos" data-k="${x.k}" aria-label="${min?'Quitar':'Menos'} ${esc(x.p.n)}">${min?BASURA:'−'}</button><em>${esc(qtxt(x.q,x.u))}</em><button type="button" data-act="mas" data-k="${x.k}" aria-label="Más ${esc(x.p.n)}">+</button></span></div>`;}
// Cambiar mi pedido: la lista del pedido con − cantidad +, lo quitado, el resumen de lo que se va a mandar y UN botón
function mesaCambio(){
  const o=ordenCambio();
  if(!o)return titulo('No encontramos ese pedido en este teléfono',{volver:'armar',volverTxt:'Volver a la tienda'});
  const it=cestaItems(),nuevos=itemsNuevos(),sim=N.simularCambio(o,nuevos),ks=new Set(nuevos.map(i=>i.k)),quit=o.items.filter(i=>!ks.has(i.k)).sort(porNombre);
  const env=o.retiro?.envio,dEnv=sim.envio-sim.envioAntes;
  return `<div class="sub-cab"><button type="button" class="atras" data-act="cambio-salir" aria-label="Dejar el pedido como estaba">${svgI('atras')}</button><h2>Cambiar tu pedido</h2></div>
  <div class="franja-cambio" id="tlFranjaCambio"><span><b>Pedido ${esc(o.ref)}</b><small>Es el mismo pedido y el mismo Uber: no se cobra otro envío.</small></span></div>
  <div class="grupo cesta" id="tlSecCesta">${it.map(lineaHtml).join('')||'<p class="nota cambio-vacio">Quitaste todo. Dejá al menos un producto o volvé atrás.</p>'}
    <button type="button" class="agregar-mas" data-act="ir" data-p="armar">＋ Agregar productos</button></div>
  ${waNotaHtml()}
  ${quit.length?`<p class="grupo-h">Lo que quitaste</p><div class="grupo">${quit.map(i=>`<div class="g-fila cambio-quitado"><span class="t"><b>${esc(i.n)}</b><small>${esc(N.qTxt?N.qTxt(i):qtxt(+i.q,i.u))}</small></span><button type="button" class="link" data-act="cambio-poner" data-k="${esc(i.k)}">Volver a poner</button></div>`).join('')}</div>`:''}
  <section class="cambio-res" id="tlCambioRes">${sim.hay?`<p class="grupo-h">Lo que le vas a avisar a la tienda</p><ul>${sim.lineas.map(l=>`<li>${esc(l)}</li>`).join('')}</ul>`:'<p class="cr-vacio">Todavía no cambiaste nada.</p>'}
    <div class="cr-tot"><span>Total aproximado</span><b>≈ ${$c(sim.total)}</b></div>
    ${sim.hay&&Math.abs(sim.total-sim.totalAntes)>=5?`<small>Antes ${$c(sim.totalAntes)} · ${sim.total>sim.totalAntes?'sube':'baja'} ${$c(Math.abs(sim.total-sim.totalAntes))}</small>`:''}
    ${env?`<small>${dEnv?`Tu parte del envío pasa de ${$c(sim.envioAntes)} a ${$c(sim.envio)} (es el mismo Uber).`:'El envío es el mismo Uber: tu parte no cambia.'}</small>`:''}
    <small>La tienda vuelve a pesar solo lo que cambió y te manda el total nuevo para que lo confirmes.</small></section>
  <button type="button" class="btn big w listo-b" id="tlEnviarCambios" data-act="cambio-enviar"${sim.hay&&it.length?'':' disabled'}>Enviar cambios a la tienda</button>
  <button type="button" class="link cambio-dejar" data-act="cambio-salir">Dejar mi pedido como estaba</button>`;
}
// Canasta (la lista): se abre desde su bloque. Cantidades, sugerencias, "si algo no hay" y nota.
function mesaLista(){
  const it=cestaItems(),n=it.length,tot=cestaTotal(),sug=sugerencias();
  if(!n)return mesaCanasta();
  return cabSub('Canasta','canasta')+avisoAgotados()+`
  <div class="grupo cesta" id="tlSecCesta">${it.map(lineaHtml).join('')}
    <button type="button" class="agregar-mas" data-act="ir" data-p="armar">＋ Agregar más productos</button></div>
  ${sug.length?`<p class="grupo-h">¿Te falta algo?</p><div class="sug2">${sug.map(p=>`<button type="button" class="mini-p c-${esc(p.c||'')}" data-act="sumar" data-k="${p.k}"><span class="mp-e">${foto(p.k,p.e)}<i aria-hidden="true">+</i></span><b>${esc(p.n)}</b><small>${esc(porU(p))}</small></button>`).join('')}</div>`:''}
  <p class="grupo-h">Si algo no hay</p>
  <div class="grupo"><div class="g-fila">${seg(Object.entries(SUST).map(([k,x])=>`<button type="button" class="${C.sust===k?'on':''}" data-act="sust" data-k="${k}">${{avisar:'Avisame',similar:'Algo parecido',quitar:'Quitalo'}[k]||x.n}</button>`).join(''),'chico')}</div>
    <label class="g-fila"><span class="g-l">Nota</span><input id="tlNota" placeholder="Opcional: bolsas aparte…" value="${esc(C.nota)}" autocomplete="off"></label></div>
  <p class="lista-tot">Total aproximado <b>${$c(tot)}</b></p>
  <button type="button" class="btn big w listo-b" data-act="ir" data-p="canasta">Listo</button>`;
}

// ── Paso 2 · Entrega ──
const opcion=(on,act,attrs,e,b,sm,cls='')=>`<button type="button" class="opcion${on?' on':''}${cls?' '+cls:''}" data-act="${act}" ${attrs}>${e?`<span class="op-e">${e}</span>`:''}<span class="t"><b>${b}</b>${sm?`<small>${sm}</small>`:''}</span><i class="op-ck" aria-hidden="true"></i></button>`;
const sucursalCorta=x=>{const k=norm(`${x?.k||''} ${x?.zona||''} ${x?.n||''}`);return k.includes('angeles')||k.includes('lasr')?'Los Ángeles':'Moravia';};
const conLaEscogida=(L,r)=>{const h=r.hora?new Date(r.hora):null;return h&&r.dia===0&&fechaClave(h)===fechaClave()&&!L.some(x=>+x===+h)?[h,...L]:L;};
function mesaEntrega(){
  asegurarRetiro();
  const r=C.retiro,s=suc(r.suc),t=T(),env=r.entrega==='envio',u=r.ubi,a=s?asap(s):null;
  const ei=env&&u&&s?envioEstimado(s,u):null,ec=t.envioConfig||{};
  const modos=[['tienda','🛍️','Recoger en tienda','Gratis · te la tenemos lista'],...(t.envio!==false&&t.envioConfig?.activa!==false?[['envio','🛵','Envío express','Con Uber · tarifa estimada antes de pedir']]:[])];
  return cabSub('Entrega','canasta')+`<p class="sub paso-sub">¿Cómo te la entregamos?</p>
  <div class="opciones" id="tlSecEntrega">${modos.map(([k,e,b,sm])=>opcion(r.entrega===k,'entrega',`data-v="${k}"`,e,b,sm)).join('')}</div>
  ${sucs().length>1?`<p class="grupo-h">${env?'¿De cuál tienda sale?':'¿En cuál tienda la recogés?'}</p><div class="opciones tiendas" id="tlSecSuc">${sucs().map(x=>opcion(r.suc===x.k,'suc',`data-k="${x.k}"`,'📍',sucursalCorta(x),`${abierta(x)?'Abierta · cierra ':'Abre a las '}<span class="nw">${esc(fhm(abierta(x)?x.cierra:x.abre))}</span>`,'sucursal-opcion')).join('')}</div>`:''}
  ${s?`<p class="suc-ok" id="tlSucOk">📍 ${env?'Sale de':'La recogés en'} <b>${esc(sucursalCorta(s))}</b></p>`:''}
  ${env?`<p class="grupo-h">¿A dónde la llevamos?</p><div class="grupo" id="tlSecUbi">${u?`<div class="g-fila col"><iframe class="ubi-mapa" title="Tu ubicación" src="${mapaEmbed(u)}" loading="lazy"></iframe><div class="ubi-ok"><span>📍 Ubicación lista${u.acc?` · ±${u.acc} m`:''}</span><button type="button" class="link" data-act="ubi-gps">Volver a tomar</button></div></div>`
      :`<div class="g-fila col"><button type="button" class="btn ghost w" id="tlUbiBtn" data-act="ubi-gps">📍 Usar mi ubicación</button><input id="tlUbiLink" class="inp" placeholder="…o pegá un link de Google Maps" autocomplete="off"></div>`}
    <label class="g-fila"><span class="g-l">Señas</span><input id="tlSenas" placeholder="Casa verde, portón negro…" value="${esc(r.senas||'')}" autocomplete="street-address"></label></div>`:''}
  ${s?`<p class="grupo-h">¿Cuándo?</p><div class="opciones" id="tlSecHora">${opcion(r.modo==='asap','cuando','data-v="asap"'+(a?'':' disabled'),'⚡','Lo antes posible',a?(CALMA()?`Como a las ${fh(a)} (hora de ejemplo)`:`Más o menos a las ${fh(a).replace(/\.$/,'')}. Puede ${env?'salir':'estar'} antes.`):'Hoy ya no da')}${opcion(r.modo==='prog','cuando','data-v="prog"','🗓️','Programar','Elegí día y hora')}</div>${r.modo==='asap'&&a?`<p class="hora-aprox" role="note">${CALMA()?'La tienda te confirma la hora por mensaje.':`La hora es un ejemplo: ${env?'tu pedido sale':'tu pedido queda listo'} lo más temprano que se pueda. La tienda te confirma por mensaje.`}</p>`:''}
    ${r.modo==='prog'?`<div class="prog"><div class="chips">${[0,1,2].map(d=>`<button type="button" class="chip${r.dia===d?' on':''}" data-act="dia" data-d="${d}">${d===0?'Hoy':d===1?'Mañana':aFecha(2,0).toLocaleDateString('es-CR',{weekday:'long',...TZ})}</button>`).join('')}</div><div class="chips">${conLaEscogida(slots(s,r.dia),r).map(x=>`<button type="button" class="chip${r.hora&&+new Date(r.hora)===+x?' on':''}" data-act="hora" data-h="${x.toISOString()}">${fh(x)}</button>`).join('')||'<span class="nota">Ese día ya no hay horas. Probá otro.</span>'}</div></div>`:''}`:''}
  <button type="button" class="btn big w listo-b" data-act="listo-entrega">Listo</button>`;
}
// "Zona cubierta · ~X km · envío aprox. ₡Y" y quién paga cuánto (pedido < ₡10.000: todo el cliente; desde ahí, mitad y mitad)
function reparteTxt(e){const r=e.rango||N.rangoEnvio(e,cestaTotal());return `Uber aprox. <b>${$c(e.uber)}</b> · tu parte entre <b>${$c(r.min)}</b> y <b>${$c(r.max)}</b> · ARAMO pone el resto`;}
function envioEstHtml(e,u){
  if(!e||!u)return `<div class="envio-est">🛵 ${esc(T().envioConfig?.zona||'Zona de entrega por confirmar')}${T().envioConfig?.radioKm?` · hasta ${kmTxt(T().envioConfig.radioKm)} km`:''}<small>Compartí tu ubicación y te mostramos cuánto sale el envío.</small></div>`;
  if(e.fuera)return `<div class="envio-est fuera" id="tlFuera">⚠️ Esa dirección queda fuera de la zona<small>Está a ~${kmTxt(e.km)} km y llegamos hasta ${kmTxt(e.radioKm)} km.</small><button type="button" class="btn ghost w" data-act="entrega" data-v="tienda">🛍️ Mejor la retiro en la tienda</button></div>`;
  const falta=Math.max(0,e.min-cestaTotal()),pct=100-e.pct;
  const regla=e.bajo?(e.min>0?`En pedidos de menos de ${$c(e.min)} el envío lo pagás vos.${pct>0?` Con ${$c(falta)} más en productos, ARAMO pone ${pct===50?'la mitad':pct+' %'}.`:''}`:''):(e.tienda>0?`ARAMO pone ${pct===50?'la mitad':pct+' %'} del envío en pedidos desde ${$c(e.min)}.`:'');
  if(CALMA()){const g=e.rango||N.rangoEnvio(e,cestaTotal()),tuya=g.min===g.max?$c(g.min):`${$c(g.min)} a ${$c(g.max)}`;
    return `<div class="envio-est" id="tlEnvioEst">🛵 Tu parte del envío: ${tuya}<span class="reparte">Zona cubierta · ~${kmTxt(e.km)} km · Uber aprox. ${$c(e.uber)}. La tienda confirma el monto con el total.</span><details class="ca-fe-como"${_comoAbierto?' open':''}><summary>Ver cómo se calcula</summary>${regla?`<small>${regla}</small>`:''}<small>Es un cálculo aproximado según lo que suele cobrar Uber. La tienda confirma el monto exacto antes de que pagués${e.minimo?` · pedido mínimo ${$c(e.minimo)}`:''}.</small></details></div>`;}
  return `<div class="envio-est" id="tlEnvioEst">🛵 Zona cubierta · ~${kmTxt(e.km)} km · envío aprox. ${$c(e.uber)}<span class="reparte">${reparteTxt(e)}</span>${regla?`<small>${regla}</small>`:''}<small>Es un cálculo aproximado según lo que suele cobrar Uber. La tienda confirma el monto exacto junto con el total, antes de que pagués${e.minimo?` · pedido mínimo ${$c(e.minimo)}`:''}.</small></div>`;
}
function mejorarEntrega(){
  if(C.paso!=='entrega'||C.actual||!esEnvio())return;
  const box=$('tlSecUbi'),s=suc(C.retiro.suc),u=C.retiro.ubi;if(!box)return;
  const e=s&&u?envioEstimado(s,u):null;
  const saved=C.direcciones.length?`<div class="dir-guardadas"><small>Direcciones guardadas</small>${C.direcciones.map(d=>`<button type="button" class="dir-chip${u&&Math.abs(+u.lat-d.lat)<.00001&&Math.abs(+u.lng-d.lng)<.00001?' on':''}" data-act="direccion" data-id="${esc(d.id)}">📍 ${esc(d.nombre)}</button>`).join('')}</div>`:'';
  const extra=`${saved}${envioEstHtml(e,u)}${u&&N.authEstado?.().verificado?'<button type="button" class="link" data-act="guardar-direccion">Guardar esta dirección</button>':''}`;
  box.insertAdjacentHTML('afterbegin',extra);
  const como=box.querySelector('.ca-fe-como');if(como)como.addEventListener('toggle',()=>{_comoAbierto=como.open;});
}
function mesaDatos(){
  sincronizarPerfilAuth();asegurarRetiro();
  const P=C.perfil,a=N.authEstado?.()||{},tot=cestaTotal();
  const metodos=metodosPago();
  if(!metodos.some(([k])=>k===C.pago.metodo)){C.pago.metodo='sinpe';guardar();}
  const corto=m=>m.n.replace(' al recoger','').replace('Tarjeta en línea','Link de pago');
  const L=N.lealtad(),c=cuentaActiva()&&perfilOk()?miCuenta():null,ps=L.activa&&c?L.premios.filter(p=>c.saldo>=+p.hojas&&+p.valor<=tot):[];
  const pr=premioSel(),guardado=!pr&&C.premio&&L.premios.find(p=>p.k===C.premio);
  return cabSub('Tus datos','canasta')+`<p class="sub paso-sub">${CALMA()?'Solo para atender este pedido.':'Los usamos solo para atender este pedido y avisarte si hace falta coordinar algo.'}</p>
  <div class="grupo datos-contacto" id="tlSecDatos">
    <label class="g-fila"><span class="g-l">Nombre</span><input id="tlDatosNom" placeholder="Tu nombre" autocomplete="name" value="${esc(P.nombre)}"></label>
    <label class="g-fila"><span class="g-l">Teléfono *</span><input id="tlDatosTel" type="tel" inputmode="tel" autocomplete="tel" placeholder="8888-8888" maxlength="20" value="${esc(P.tel)}"></label>
    <label class="g-fila"><span class="g-l">Correo <small>opcional</small></span><input id="tlDatosCorreo" type="email" autocomplete="email" placeholder="vos@correo.com" value="${esc(P.correo||perfilCorreo())}"></label>
  </div>
  ${a.verificado?`<div class="cuenta-segura"><b>🔐 Sesión iniciada</b><small>${CALMA()?'Son los datos de tu perfil.':'Estos datos vienen de tu perfil y se reutilizan automáticamente. Podés revisarlos o cambiarlos aquí para este pedido.'}</small></div>`:CALMA()?`<div class="cuenta-segura ca-fe-invitado"><small>Comprás sin cuenta. Para guardar tus datos y ganar hojas:</small><button type="button" class="btn ghost" data-act="perfil">Iniciar sesión o crear cuenta <small>(opcional)</small></button></div>`:`<div class="cuenta-segura"><b>🧺 Pedido como invitado</b><small>No necesitás crear una cuenta para comprar. Si querés guardar tus hojas, pedidos y datos para futuros teléfonos, iniciá sesión o creá una cuenta desde el perfil.</small><button type="button" class="btn ghost" data-act="perfil">Iniciar sesión o crear cuenta <small>(opcional)</small></button></div>`}
  ${metodos.length>1?`<p class="grupo-h">Método de pago <small>el monto final se confirma al alistar</small></p><div class="opciones tres" id="tlSecPago">${metodos.map(([k,m])=>`<button type="button" class="opcion pago${C.pago.metodo===k?' on':''}" data-act="metodo" data-k="${k}"><span class="op-e">${m.e}</span><b>${esc(corto(m))}</b><i class="op-ck" aria-hidden="true"></i></button>`).join('')}</div>`:''}
  ${C.pago.metodo==='tarjeta'?`<p class="nota-pago">💳 Pagás con tarjeta (datáfono) al recoger en ${esc(nombreSuc(suc(C.retiro.suc))||'la tienda')}.</p>`:''}
  ${guardado&&c&&c.saldo>=+guardado.hojas?`<p class="nota-pago">🎁 Tu premio "${esc(guardado.n)}" se usa en pedidos desde ${$c(guardado.valor)}.</p>`:''}
  ${ps.length?`<p class="grupo-h">🍃 Usá tus hojas <small>tenés ${c.saldo}</small></p><div class="opciones" id="tlSecPremio">${[{k:'',n:'',hojas:0},...ps].map(p=>opcion((pr?.k||'')===p.k,'premio',`data-k="${p.k}"`,p.k?'🎁':'🍃',p.k?esc(p.n):'Guardarlas para después',p.k?`Usa ${p.hojas} de tus ${c.saldo} hojas`:`Seguís juntando · tenés ${c.saldo} 🍃`,'premio-op')).join('')}</div>`:''}
  ${C.pago.metodo==='efectivo'?`<div class="grupo efectivo"><div class="g-fila col"><span class="g-l">¿Con cuánto pagás?</span>${seg([0,...billetes(totalPagar())].map(v=>`<button type="button" class="${(+C.pago.conCuanto||0)===v?'on':''}" data-act="con" data-v="${v}">${v?$c(v):'Exacto'}</button>`).join(''),'chico')}</div></div>`:''}
  <div id="tlFacturacion"></div>
  <button type="button" class="btn big w listo-b" data-act="listo-datos">Listo</button>`;
}
function mejorarPago(){
  if(C.paso!=='datos'||C.actual)return;
  const destino=$('tlFacturacion');if(!destino)return;
  if(!C.factura.correo)C.factura.correo=perfilCorreo();
  if(C.factura.quiere&&!C.factura.nombre)C.factura.nombre=perfilNombre();
  const tp=FAC_TIPOS.find(x=>x[0]===C.factura.tipo)||FAC_TIPOS[0];
  const factura=`${CALMA()?'':`<p class="grupo-h">Factura electrónica <small>opcional</small></p>`}<div class="factura-box" id="tlFactura"><label class="check-line"><input type="checkbox" id="tlFacturaOn" ${C.factura.quiere?'checked':''}> Quiero factura electrónica${CALMA()?' (opcional)':''}</label>${C.factura.quiere?`<div class="factura-fields">${seg(FAC_TIPOS.map(([k,n])=>`<button type="button" class="${tp[0]===k?'on':''}" data-act="fact-tipo" data-v="${k}">${n}</button>`).join(''),'chico fac-tipo')}<input id="tlCedula" inputmode="numeric" autocomplete="off" maxlength="14" placeholder="Cédula (${tp[2].join(' o ')} números, sin guiones)" value="${esc(C.factura.cedula)}"><input id="tlFacNom" autocomplete="name" maxlength="80" placeholder="${tp[0]==='juridica'?'Razón social':'Nombre completo'}" value="${esc(C.factura.nombre||'')}"><input id="tlCorreo" type="email" autocomplete="email" maxlength="80" placeholder="Correo donde llega la factura" value="${esc(C.factura.correo)}"></div>${CALMA()?'':'<small class="nota">Es opcional. Cada producto lleva su código CABYS cuando la tienda lo tiene cargado.</small>'}`:''}</div>`;
  if(!$('tlFactura'))destino.innerHTML=factura;
}
function mejorarHome(){
  if(C.paso!=='armar'||C.actual)return;
  const m=$('tlMesa');if(!m||$('tlHomeExtras'))return;
  const now=Date.now(),promos=(T().promos||[]).filter(p=>p&&(!p.hasta||Date.parse(p.hasta)>=now));
  const ayuda=ayudaHtml();
  const install=window.__aramoInstallPrompt?'<button type="button" class="fila-link" data-act="instalar"><span class="e">📲</span><span class="t"><b>Instalar ARAMO en tu inicio</b><small>Accedé más rápido desde tu teléfono.</small></span><span class="go">›</span></button>':'';
  const help=`<section class="home-extras" id="tlHomeExtras">${promos.length?`<div class="promo-strip"><p class="grupo-h">✨ Esta semana</p>${promos.map(p=>`<article class="promo-card"><b>${esc(p.titulo||p.nombre||'Oferta')}</b><small>${esc(p.texto||'')}</small>${p.k?`<button type="button" class="link" data-act="promo" data-k="${esc(p.k)}">Ver oferta</button>`:''}</article>`).join('')}</div>`:''}${ayuda}${install?`<div class="grupo">${install}</div>`:''}${LEGAL}</section>`;
  m.insertAdjacentHTML('beforeend',help);
}
const LEGAL='<p class="legal-foot"><a href="privacidad.html" target="_blank">Privacidad</a> · <a href="condiciones.html" target="_blank">Condiciones</a></p>';
function ayudaHtml(){
  const baseFaq=[
    {q:'¿Cuánto tarda?',a:'La app muestra la primera hora disponible de la tienda y también permite programar el pedido.'},
    {q:'¿Cómo pago?',a:'Por SINPE Móvil. Te mostramos el número y el monto al hacer el pedido.'},
    {q:'¿Dónde entregan?',a:'La app valida la zona y muestra una tarifa estimada antes de confirmar el pedido.'}
  ];
  const faq=baseFaq.map(x=>(T().faq||[]).find(f=>norm(f.q)===norm(x.q))||x);
  // El WhatsApp de ayuda es el de la tienda que el cliente tiene escogida (antes: el general o, si no había, el de la PRIMERA tienda = Moravia, aunque escogiera Los Ángeles).
  const wa=N.waDe(C.retiro.suc)||T().sucursales?.[0]?.whatsapp||'',waHelp=wa?`<a class="wa-btn" href="${N.wa(wa,'Hola ARAMO, necesito ayuda con un pedido')}">💬 WhatsApp de ARAMO</a>`:'<p class="nota">💬 WhatsApp de ARAMO: pendiente de configurar por la tienda.</p>';
  return `<details class="grupo ayuda" id="tlAyuda"><summary class="grupo-h">¿Necesitás ayuda?</summary><div class="ayuda-contenido">${faq.map(f=>`<details><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')}${waHelp}</div></details>`;
}
function mejorarPedido(o){
  if(!o||C.actual!==o.id)return;
  const fs=$('tlSinpeFile');if(fs)fs.addEventListener('change',async()=>{const file=fs.files?.[0];if(!file)return;try{toast('📷 Subiendo el SINPE…');await N.enviarComprobante(file,o);toast('✅ SINPE enviado: la tienda ya lo ve');render();}catch(e){toast(e.message||'No se pudo subir');}});
  const dt=$('tlDetalle');if(dt)dt.addEventListener('toggle',()=>{C.detOpen=dt.open;});
}

function sinpeInfo(s){
  const sp=N.sinpeDe(s?.k),num=telDig(sp.numero);
  // Calma: un renglón (el número y que se paga después de confirmar el total)
  if(CALMA())return `<div class="sinpe-info" id="tlSinpe"><span class="si-e">📲</span><div><b>${num?'SINPE '+esc(fmtTel(num)):'SINPE Móvil'}</b><small>${num?(sp.nombre?esc(sp.nombre)+' · ':'')+esc(nombreSuc(s))+'. No pagués todavía: primero te confirmamos el total.':'El número aparece cuando la tienda lo configure'}</small></div></div>`;
  return `<div class="sinpe-info" id="tlSinpe"><span class="si-e">📲</span><div><b>${num?'SINPE Móvil '+esc(fmtTel(num)):'SINPE Móvil'}</b><small>${num?(sp.nombre?esc(sp.nombre)+' · ':'')+esc(nombreSuc(s)):'El número aparece cuando la tienda lo configure'}</small><small>Esperá el monto definitivo que ARAMO indique al terminar de alistar y pesar. Recibir la canasta no confirma el total ni significa que debás transferir todavía.</small></div></div>`;
}
function billetes(t){
  const out=[];
  [5000,10000,20000,50000].forEach(b=>{const v=Math.ceil(t/b)*b;if(v>t&&!out.includes(v)&&out.length<3)out.push(v);});
  return out;
}

// ── Tu pedido (seguimiento en vivo) ──
const _okAntes={},_pAntes={},_eAntes={};
// Qué cambió en la cotización: "pediste 6 → ahora 5" y cuánto suma o resta
const CALMA=()=>document.documentElement.classList.contains('calma');
// Lo que la tienda puso de más: en lugar de algo que no había (enVezDeN) o agregado. '' si es un cambio normal
function puesto(o,c){
  if(!(c.nuevo||!(+c.antes>0))||c.nohay)return '';
  const de=c.enVezDeN||(o.items||[]).find(i=>i.k===c.k&&i.enVezDeN)?.enVezDeN;
  return (de?'en lugar de '+de:'se agregó')+' · '+qtxt(c.ahora,c.u);
}
function cambiosHtml(o){
  return [...(N.cambiosDe?.(o)||[])].sort(porNombre).map(c=>{
    const pide=c.pide&&Math.abs(c.ahora-c.antes)>1e-9?qtxt(c.pide.q,c.pide.u):qtxt(c.antes,c.u);
    const precio=Math.abs(c.pAntes-c.pAhora)>.5?` · precio ${$c(c.pAntes)} → ${$c(c.pAhora)}`:'';
    const dif=(c.nohay?0:c.ahora*c.pAhora)-c.antes*c.pAntes;
    const det=puesto(o,c)||(c.nohay?`no hubo (pediste ${pide})`:`${pide} → ${qtxt(c.ahora,c.u)}${precio}`);
    return `<div class="cot-cambio"><span class="e">${foto(c.k,c.e)}</span><span class="t"><b>${esc(c.n)}</b><small>${esc(det)}</small></span><span class="dif ${dif>0?'mas':'menos'}">${Math.abs(dif)>=1?(dif>0?'+':'−')+$c(Math.abs(dif)):''}</span></div>`;
  }).join('');
}
function cotizacionInner(o){
  const tot=N.totalDe(o),antes=N.totalAntesDe?N.totalAntesDe(o):tot,L=cambiosHtml(o);
  return `<div class="monto">${$c(tot)}</div>${Math.abs(tot-antes)>=5?`<p class="cot-antes">Antes: ${$c(antes)} · ${tot>antes?'subió':'bajó'} ${$c(Math.abs(tot-antes))}</p>`:''}
  ${L?`<p class="grupo-h">Qué cambió</p><div class="cot-cambios">${L}</div>`:'<p class="cot-igual">Todo quedó como lo pediste.</p>'}`;
}
// Los cambios en renglones de texto, para la tarjeta de «Tu pedido» (los primeros 3; el resto está en «Ver detalle»)
function cambiosCortos(o){
  // lo que no hubo y lo que va en su lugar sale de primero; después los pesos. Hasta 4 caben enteros
  const L=[...(N.cambiosDe?.(o)||[])].sort((a,b)=>(a.nohay||puesto(o,a)?0:1)-(b.nohay||puesto(o,b)?0:1)||porNombre(a,b)),max=L.length<=4?4:3;if(!L.length)return '';
  const q=(n,u)=>u==='kg'?fq(n)+' kg':fq(n),t=c=>puesto(o,c)||(c.nohay?'no hubo':Math.abs(c.ahora-c.antes)<1e-9?`${$c(c.pAntes)} → ${$c(c.pAhora)}`:c.u==='kg'?`${fq(c.antes)} → ${q(c.ahora,c.u)}`:`${q(c.antes,c.u)} → ${q(c.ahora,c.u)}`);
  return `<ul class="preg-camb">${L.slice(0,max).map(c=>`<li><span>${esc(c.n)}</span><b>${esc(t(c))}</b></li>`).join('')}${L.length>max?`<li class="mas"><span>y ${L.length-max} cambios más, en «Ver detalle»</span></li>`:''}</ul>`;
}
const cotBotones=o=>`<div class="cot-bot"><button type="button" class="cot-b ok" data-act="confirmar-cotizacion" data-id="${o.id}">Sí, está bien</button><button type="button" class="cot-b no" data-act="cot-rechazar" data-id="${o.id}">No</button></div>`;
// Total del pedido: lo que se ve en la tarjeta y en el detalle
const totalTxt=(o,def,conf)=>`${def?'Total definitivo':conf?'Total de la cotización':'Total estimado'} <b>${$c(N.totalDe(o))}</b>`;
// La ÚNICA cosa que el cliente tiene que hacer ahora (o una línea tranquila si no hay nada):
// a) cotización pendiente · b) cambio que hay que aprobar · c) falta el comprobante del SINPE · d) ya lo recibiste · e) nada
function preguntaPedido(o,x){
  const {E,conf,def,fin,lista,paso,pendiente,s,env,rc}=x,m=o.pago||{},total=N.totalDe(o);
  if(conf){
    const antes=N.totalAntesDe?N.totalAntesDe(o):total;
    if(CALMA())return `<section class="preg" id="tlCotCard"><p class="preg-q">Ya pesamos tu pedido.<br>¿Te parece el total?</p><p class="preg-m preg-tot">${$c(total)}</p>${Math.abs(total-antes)>=5?`<p class="preg-n">Antes: ${$c(antes)}</p>`:''}${cambiosCortos(o)}<div class="preg-b"><button type="button" class="q-b si" data-act="confirmar-cotizacion" data-id="${o.id}">Sí</button><button type="button" class="q-b no" data-act="cot-rechazar" data-id="${o.id}">No</button></div></section>`;
    return `<section class="preg" id="tlCotCard"><p class="preg-q">${Math.abs(total-antes)>=5?'Pesó un poco distinto.':'Ya pesamos tu pedido.'}<br>¿Te parece <b class="preg-m">${$c(total)}</b>?</p><p class="preg-n">Todavía no es el total definitivo: lo es cuando decís que sí.</p><div class="preg-b"><button type="button" class="q-b si" data-act="confirmar-cotizacion" data-id="${o.id}">Sí</button><button type="button" class="q-b no" data-act="cot-rechazar" data-id="${o.id}">No</button></div></section>`;
  }
  const sp=(o.items||[]).map((it,i)=>({it,i})).find(y=>y.it.subPropuesta&&!y.it.subAceptada);
  if(sp){const q=sp.it.subPropuesta;return `<section class="preg" id="tlPreg"><p class="preg-q">${esc(sp.it.n)} no está.<br>¿Te sirve <b>${esc(q.n||q.nombre||'otra opción')}</b>${q.p?` · ${$c(q.p)}`:''}?</p><div class="preg-b"><button type="button" class="q-b si" data-act="sub-accept" data-i="${sp.i}">Sí</button><button type="button" class="q-b no" data-act="sub-reject" data-i="${sp.i}">No</button></div></section>`;}
  if(m.metodo==='sinpe'&&m.estado==='pendiente'&&!o.comprobante&&(E==='listo'||(E==='alistando'&&def))){
    const sn=N.sinpeDe(o.sucursal),num=telDig(sn.numero);
    if(CALMA())return `<section class="preg" id="tlPreg"><p class="preg-q">Pagá <b class="preg-m">${$c(total)}</b> por SINPE</p>${num?`<div class="copia"><div><small>Al número${sn.nombre?' de '+esc(sn.nombre):''}</small>${esc(fmtTel(num))}</div><button type="button" data-act="copiar" data-v="${num}">Copiar</button></div>`:'<p class="preg-n">El número aparece cuando la tienda lo configure.</p>'}<p class="preg-n">En la descripción poné <b>${esc(o.ref)}</b>.</p><div class="sinpe-acc"><label class="q-b si sinpe-subir" for="tlSinpeFile">Subir comprobante</label></div><input id="tlSinpeFile" type="file" accept="image/*,application/pdf" hidden><button type="button" class="link preg-link" data-act="ya-pague">Ya pagué, no tengo el comprobante</button></section>`;
    return `<section class="preg" id="tlPreg"><p class="preg-q">Pagá <b class="preg-m">${$c(total)}</b> por SINPE${num?` al <b class="nw">${esc(fmtTel(num))}</b>`:' Móvil'}</p><p class="preg-n">${def?'Total definitivo.':'Total estimado.'}${num?'':' El número aparece cuando la tienda lo configure.'} Escribí ${esc(o.ref)} en la descripción.</p><div class="sinpe-acc"><label class="q-b si sinpe-subir" for="tlSinpeFile">Subir comprobante</label></div><input id="tlSinpeFile" type="file" accept="image/*,application/pdf" hidden><button type="button" class="link preg-link" data-act="ya-pague">Ya pagué, no tengo el comprobante</button></section>`;
  }
  if(lista&&o.recibidoTienda&&!rc){
    return `<section class="preg" id="tlPreg"><p class="preg-q">La tienda dice que ya lo recibiste.<br>¿Es correcto?</p><div class="preg-b rec"><button type="button" class="q-b si" data-act="recibido-si">Sí, ya lo recibí</button><button type="button" class="q-b no" data-act="recibido-no">No</button></div></section>`;
  }
  if(lista&&!rc?.ok){
    return `<section class="preg" id="tlPreg"><p class="preg-q">¿Ya lo recibiste?</p>${o.revision?`<p class="rc-nota">La tienda está revisando tu entrega. Si ya lo tenés, tocá Sí.</p>`:''}<div class="preg-b rec"><button type="button" class="q-b si" data-act="recibido-si">Sí, ya lo recibí</button><button type="button" class="q-b no" data-act="recibido-no">No</button></div>${rc&&rc.ok===false?`<p class="rc-nota">Avisaste a las ${esc(fh(rc.at))} que no lo recibiste. La tienda ya lo sabe y te va a escribir.</p>`:''}</section>`;
  }
  const trasl=o.traspaso&&o.traspaso.a===o.sucursal&&paso!=='entregado'?` Tu pedido pasó a ${esc(nombreSuc(s))}: ahí te lo preparan.`:'';
  let linea;
  if(E==='cancelado'){const rech=o.rechazo||{};linea=rech.por==='cliente'?`Rechazaste la cotización${rech.motivo?': '+esc(rech.motivo):''}. Gracias por avisarnos: esperamos servirte pronto.`:esc(o.motivo||'El pedido no siguió.');}
  else if(E==='entregado')linea='Gracias por comprar en ARAMO. ¡Que lo disfrutés!';
  else if(lista)linea='✓ Anotamos que lo recibiste. La tienda ya lo ve.';
  else if(o.ultimoCambio&&!(o.cotizacion?.at>o.ultimoCambio.at)&&['enviado','recibido','alistando'].includes(paso))linea='La tienda ya tiene tus cambios. Te manda el total nuevo.'+trasl;
  else if(paso==='alistando')linea='Lo estamos alistando. Te avisamos cuando esté listo.';
  else if(paso==='recibido')linea='La tienda ya lo tiene y lo está pesando. Te manda el total exacto.'+trasl;
  else linea=(pendiente?'Quedó guardado. Se manda solo apenas haya señal.':'Ya se lo mandamos a la tienda. Te avisamos cuando lo reciba.')+trasl;
  if(CALMA())return `<section class="preg calma" id="tlPreg"><p class="preg-l">${linea}</p>${E==='cancelado'?'':`<div class="mp-datos">${fin?'':`<div><small>${o.retiro.modo==='asap'?esc(fdia(o.retiro.at)).replace(/^./,x=>x.toUpperCase())+', más o menos':'Para '+esc(fdia(o.retiro.at))}</small><b>${esc(fh(o.retiro.at))}</b></div>`}<div><small>${def?'Total definitivo':'Total estimado'}</small><b>${def?$c(total):$t(total)}</b></div></div>`}</section>`;
  return `<section class="preg calma" id="tlPreg"><p class="preg-l">${linea}</p>${E==='cancelado'?'':`<p class="preg-n">${fin?'':`Para ${esc(cuandoDe(o))} · `}${totalTxt(o,def,false)}</p>`}</section>`;
}
function mesaPedido(o){
  const s=suc(o.sucursal),{r,n}=avance(o),total=N.totalDe(o),E=o.estado,env=o.retiro.envio,fase=N.faseDe?.(o)||'enviado',paso=N.paso4De?.(o)||fase;
  const pendiente=N.estadoEnvio?.(o.id)==='pendiente',conf=fase==='confirmacion'&&E!=='cancelado',def=!!N.definitivo?.(o),aprox=!def,fin=E==='entregado'||E==='cancelado',est=estadoDe(o);
  const lista=E==='listo'&&!fin,rc=o.recibidoCliente;
  const logDe=ks=>(o.log||[]).find(x=>ks.includes(x.s));
  const hora=ks=>{const l=logDe(ks);return l?fh(l.t):'';};
  const idx=N.FASES4.findIndex(x=>x.k===paso);
  const cambio=!!_eAntes[o.id]&&_eAntes[o.id]!==E;_eAntes[o.id]=E;
  const horas=[hora(['enviado'])||(o.created?fh(o.created):''),hora(['recibido']),hora(['confirmacion','alistando']),hora(['entregado'])];
  const pasos=E==='cancelado'?'':`<ol class="pasos4" aria-label="Avance del pedido">${N.FASES4.map((p,i)=>`<li class="${i<idx||(i===idx&&paso==='entregado')?'si':i===idx?'ya':''}"><i></i><span class="sr">${esc(p.n)}</span></li>`).join('')}</ol>`;
  const antes=_okAntes[o.id],ahoraOk=new Set();let dif=0;
  const items=o.items.map((i,j)=>[i,j]).sort((a,b)=>porNombre(a[0],b[0])).map(([i,j])=>{   // j = su lugar en el pedido (no cambia al ordenar)
    const real=i.qr!=null&&i.qr!=='',q=real?+i.qr:+i.q,pr=i.pr!=null&&i.pr!==''?+i.pr:+i.p;
    const st=i.estado==='listo'?'ok':i.estado==='nohay'?'no':E==='alistando'?'wait':'';
    if(st==='ok')ahoraOk.add(j);
    if(i.estado!=='nohay')dif+=(q-i.q)*pr;else dif-=i.q*pr;
    const pesoDistinto=real&&i.u==='kg'&&Math.abs(q-i.q)>1e-9,pide=i.pide?qtxt(i.pide.q,i.pide.u):qtxt(i.q,i.u);
    const det=i.estado==='nohay'?'no hubo':+i.q0===0&&i.nuevo?(i.enVezDeN?`en lugar de ${i.enVezDeN} · `:'se agregó · ')+(real&&i.u==='kg'?kg(q)+' kg':qtxt(q,i.u)):real&&(pesoDistinto||i.pide)?`pediste ${pide} → ${i.u==='kg'?'pesó '+kg(q)+' kg':'son '+qtxt(q,i.u)}`:i.pide?`${pide} · ≈ ${qtxt(i.q,i.u)}`:qtxt(q,i.u);
    return `<div class="it ${st}${st==='ok'&&antes&&!antes.has(j)?' recien':''}"><span class="e">${foto(i.k,i.e)}</span><span class="t"><b>${esc(i.n)}</b><small>${esc(det)}</small></span><span class="pz">${i.estado==='nohay'?'₡0':$t(q*pr)}</span><span class="ck" aria-hidden="true">${st==='ok'?'✓':st==='no'?'✕':''}</span></div>`;
  }).join('');
  _okAntes[o.id]=ahoraOk;
  const costoEnvio=+env?.costo||0,pesado=['listo','entregado'].includes(E)||o.items.some(i=>i.qr!=null&&i.qr!=='');
  const acc=[
    s&&!env&&!fin?fila('🗺️','Cómo llegar',esc(s.n),'mapa'):'',
    fila('💬','Escribir a la tienda','Por WhatsApp','wa-tienda'),
    !fin&&N.modo()==='nube'?fila('🔄','Revisar estado','','actualizar-pedido'):'',
    E==='nuevo'?`<button type="button" class="fila-link rojo" data-act="cancelar"><span class="e">✖️</span><span class="t"><b>Cancelar pedido</b></span></button>`:'',
  ].join('');
  // Aviso amable para pedir el permiso de notificaciones (la respuesta de la tienda te llega al teléfono)
  const notif=!fin&&N.avisos.soportado()&&N.avisos.permiso()==='default'?`<div class="aviso-notif"><span aria-hidden="true">🔔</span><p>¿Te avisamos cuando haya novedades?</p><button type="button" class="btn" data-act="avisame">Sí, avisame</button></div>`:'';
  const notaTotal=def?`Total definitivo${o.confirmacion?.at?' · lo confirmaste a las '+fh(o.confirmacion.at):o.cobro?' · cobrado en la tienda':''}.`:conf?'Esta cotización todavía no es definitiva: lo es cuando la confirmás.':'El monto mostrado es estimado. El total definitivo es el de la cotización que la tienda te manda después de pesar, cuando la confirmás.';
  const P=N.PAGOS[o.pago?.metodo]||{},modalidad=env?'Envío express':`Retiro en ${s?.n||'ARAMO'}`;
  const fac=o.factura;
  const bit=[['Enviado',horas[0]],['Recibido por la tienda',horas[1]],['Alistando',horas[2]],['Entregado',horas[3]]].filter(x=>x[1]);
  const detalle=`<details class="mp-detalle" id="tlDetalle"${C.detOpen?' open':''}><summary>Ver detalle</summary><div class="mp-det">
    ${conf?`<p class="grupo-h">La cotización</p><div class="card2 cot-card">${cotizacionInner(o)}</div>`:''}
    ${pagoHtml(o,total,aprox)}
    ${E!=='cancelado'?`<p class="grupo-h">Tu canasta${E==='alistando'?` <small>${r} de ${n} listos</small>`:''}</p>
    <div class="grupo items">${items}${window.FeriaPromos?.lineas?.(o)||''}${costoEnvio?`<div class="it"><span class="e">🛵</span><span class="t"><b>Envío Uber</b></span><span class="pz">${$c(costoEnvio)}</span><span class="ck"></span></div>`:''}${pesado&&Math.abs(dif)>=1?`<div class="it ajuste"><span class="e">⚖️</span><span class="t"><b>Ajuste por peso real</b></span><span class="pz">${dif>0?'+':'−'}${$c(Math.abs(dif))}</span><span class="ck"></span></div>`:''}${o.premio?`<div class="it premio"><span class="e">🎁</span><span class="t"><b>Premio con hojas</b><small>${+o.premio.hojas} 🍃</small></span><span class="pz">−${$c(o.premio.valor)}</span><span class="ck"></span></div>`:''}<div class="it total"><span class="e"></span><span class="t"><b>${def?'Total definitivo':conf?'Total de la cotización':'Total estimado'}</b></span><span class="pz">${def?$c(total):$t(total)}</span><span class="ck"></span></div></div><p class="pedido-estimado">${notaTotal}</p>`:''}
    ${bit.length&&E!=='cancelado'?`<p class="grupo-h">Cómo va</p><div class="grupo bitacora">${bit.map(([a,b])=>`<div class="bt-r"><span>${esc(a)}</span><b>${esc(b)}</b></div>`).join('')}</div>`:''}
    <p class="grupo-h">Tienda y entrega</p>
    <div class="card2"><div class="comprobante-grid"><div><small>Pedido</small><b>${esc(o.ref)}</b></div><div><small>Tienda</small><b>${esc(s?.n||'ARAMO')}${s?.zona?' · '+esc(s.zona):''}</b></div><div><small>Entrega</small><b>${esc(modalidad)}</b></div><div><small>Horario</small><b>${esc(cuandoDe(o))}</b></div><div><small>Cliente</small><b>${esc(o.cliente?.nombre||'')}</b><small>${esc(fmtTel(o.cliente?.tel||''))}</small></div><div><small>Pago</small><b>${P.e||''} ${esc(P.n||'')}</b></div></div>
      ${env?`<p class="det-dir">🛵 ${env.senas?esc(env.senas)+' · ':''}<a href="${mapaUrl(env)}" target="_blank" rel="noopener">Ver la dirección en el mapa</a>${env.uber?` · Uber pedido a las ${esc(fh(env.uber))}`:' · Lo pedimos apenas tu canasta esté lista.'}${costoEnvio?` Envío: ${$c(costoEnvio)} (incluido).`:''}${env.rango&&!def&&!(+env.costoUber>0)?` Te lo confirmamos con el total: entre ${$c(env.rango.min)} y ${$c(env.rango.max)}.`:''}</p>`:''}
      ${fac?`<p class="det-dir">🧾 Factura electrónica · ${esc(fac.nombre||'')} · ${esc(fac.cedula||'')}</p>`:''}</div>
    ${!fin?`<div class="sello" id="tlStep6"><div class="qr" id="tlQR" aria-label="Código QR de retiro"></div><div><small>Código de retiro</small><div class="pin">${esc(o.pin)}</div><small>${env?'Dáselo al repartidor si te lo pide':'Mostralo al recoger en '+esc(nombreSuc(s))}${o.retiro.carro?' · te la llevamos al carro':''}</small></div></div>`:''}
    ${E==='entregado'&&N.hojasDe(o)?`<div class="ganaste"><span>🍃</span><div><b>+${N.hojasDe(o)} hojas</b><small>Ganaste con este pedido · <button type="button" class="link" data-act="perfil">ver mi perfil</button></small></div></div>`:''}
    ${E==='entregado'?`<div class="card2 centro"><h3>¿Qué tal estuvo todo?</h3><div class="caritas">${['😍','🙂','😐'].map((c,i)=>`<button type="button" class="${o.rating===3-i?'on':''}" data-act="rating" data-v="${3-i}" aria-label="Calificar ${3-i}">${c}</button>`).join('')}</div><button type="button" class="btn w" style="margin-top:12px" data-act="repetir" data-id="${o.id}">🔁 Pedir lo mismo otra vez</button><button type="button" class="btn ghost w" style="margin-top:8px" data-act="suscribir">🔁 Repetir este pedido cada semana</button></div>`:''}
    <div class="grupo acciones-l">${acc}</div>
  </div></details>`;
  // Cambiar mi pedido: solo mientras no esté Listo ni Entregado y antes de pagar. El último cambio queda a la vista.
  const uc=o.ultimoCambio,pagado=!!(o.comprobante||o.cobro||['reportado','verificado'].includes(o.pago?.estado));
  const cambioBtn=(uc&&!fin?`<p class="mp-cambio" id="tlUltimoCambio">✏️ ${esc(uc.txt)}</p>`:'')+(N.puedeCambiar(o)?`<section class="cambio-ofrece"><button type="button" class="btn big w ghost" id="tlCambiarPedido" data-act="cambiar-pedido">✏️ Cambiar mi pedido</button><small>Quitá, cambiá cantidades o agregá. Es el mismo pedido y el mismo Uber.</small></section>`:(['nuevo','alistando'].includes(E)&&pagado?'<p class="cambio-nota">Ya pagaste: si querés cambiar algo, escribile a la tienda.</p>':''));
  if(CALMA())return pedidoCalma(o,{E,env,conf,def,fin,lista,paso,pendiente,s,rc,r,n,total,est,cambio,pasos,items,costoEnvio,dif,pesado,acc,notif,bit,P,pagado,uc,fac,aprox});
  // Arriba, del color del estado: ícono, estado en mayúsculas, el código del pedido y las 4 pastillas de avance
  return `<section class="mp-estado f-${est.k}${cambio?' cambio':''}"><div class="mp-ico">${svgI(ICO_ESTADO[est.k]||'cesta')}</div><h2 class="mp-t${est.big.length>13?' largo':''}">${esc(est.big)}</h2><p class="mp-ref">Tu pedido ${esc(o.ref)}</p>${pasos}${lista&&!env?`<p class="mp-cod">Código de retiro <b>${esc(o.pin)}</b></p>`:''}</section>
  <div class="mp-cuerpo">${preguntaPedido(o,{E,conf,def,fin,lista,paso,pendiente,s,env,rc})}${window.FeriaPromos?.pedido?.(o)||''}${cambioBtn}${notif}${detalle}<button type="button" class="btn w big seguir ${fin?'':'ghost'}" data-act="nuevo">Seguir comprando</button></div>`;
}
// La página «Tu pedido» del diseño nuevo (dueño, 24 dic 2026: «simplifica muchísimo más esto»): UNA tarjeta con el estado, qué pasa ahora,
// para cuándo y el total. Si el cliente tiene algo que hacer, esa pregunta va de primera. Debajo, renglones: cambiar, ver detalle y seguir comprando.
function pedidoCalma(o,x){
  const {E,env,conf,def,fin,lista,s,total,est,cambio,pasos,items,costoEnvio,dif,pesado,acc,notif,bit,P,pagado,uc,fac,aprox}=x,m=o.pago||{};
  const preg=preguntaPedido(o,x),tranquila=/^<section class="preg calma"/.test(preg);
  const para=!tranquila&&!fin&&!lista?`<p class="mp-para">Para ${esc(fdia(o.retiro.at))} ${o.retiro.modo==='asap'?'más o menos ':''}a las ${esc(fh(o.retiro.at))}</p>`:'';
  const go=`<i class="mp-go" aria-hidden="true"></i>`;
  const filaP=(id,act,ico,t,at='')=>`<button type="button" class="mp-fila"${id?` id="${id}"`:''} data-act="${act}"${at}><span class="mp-fila-i" aria-hidden="true">${ico}</span><b>${t}</b>${go}</button>`;
  const dl=(a,b)=>b?`<div class="mp-dl"><span>${a}</span><b>${b}</b></div>`:'';
  // El pago en un renglón; los datos para copiar o el botón del comprobante solo salen cuando toca pagar
  const vuelto=m.metodo==='efectivo'&&+m.conCuanto>total?` · con ${$c(m.conCuanto)}, vuelto ${$c(+m.conCuanto-total)}`:'';
  const ePago=m.estado==='verificado'||o.cobro?'pagado':m.estado==='reportado'?'la tienda lo está revisando':m.metodo==='sinpe'?(def||lista?'por pagar':'se paga cuando confirmés el total'):'al recibirlo';
  const toca=(m.metodo==='sinpe'&&((m.estado==='reportado'&&!o.comprobante)||(m.estado==='pendiente'&&!conf&&(lista||(E==='alistando'&&def)))))||(m.metodo==='link'&&lista&&m.estado!=='verificado');
  const cuando=[bit.map(([a,b])=>`${a==='Recibido por la tienda'?'Recibido':a} ${b}`).join(' · ')].filter(Boolean)[0]||'';
  const detalle=`<details class="mp-detalle" id="tlDetalle"${C.detOpen?' open':''}><summary class="mp-fila"><span class="mp-fila-i" aria-hidden="true">🧾</span><b>Ver detalle</b></summary><div class="mp-det">
    ${uc?`<p class="mp-cambio" id="tlUltimoCambio">✏️ ${esc(uc.txt)}</p>`:''}
    ${E!=='cancelado'?`<p class="grupo-h">Qué pediste</p>
    <div class="grupo items">${items}${window.FeriaPromos?.lineas?.(o)||''}${costoEnvio?`<div class="it"><span class="e">🛵</span><span class="t"><b>Envío Uber</b></span><span class="pz">${$c(costoEnvio)}</span><span class="ck"></span></div>`:''}${pesado&&Math.abs(dif)>=1?`<div class="it ajuste"><span class="e">⚖️</span><span class="t"><b>Ajuste por peso</b></span><span class="pz">${dif>0?'+':'−'}${$c(Math.abs(dif))}</span><span class="ck"></span></div>`:''}${o.premio?`<div class="it premio"><span class="e">🎁</span><span class="t"><b>Premio con hojas</b><small>${+o.premio.hojas} 🍃</small></span><span class="pz">−${$c(o.premio.valor)}</span><span class="ck"></span></div>`:''}<div class="it total"><span class="e"></span><span class="t"><b>${def?'Total definitivo':conf?'Total por confirmar':'Total estimado'}</b></span><span class="pz">${def?$c(total):$t(total)}</span><span class="ck"></span></div></div>`:''}
    <p class="grupo-h">Entrega y pago</p>
    <div class="grupo mp-dls">${dl(env?'Envío a tu casa desde':'Lo recogés en',esc(nombreSuc(s)||'ARAMO')+(o.retiro.carro?' · te lo llevamos al carro':''))}${dl('Cuándo',esc(cuandoDe(o)))}${env?dl('Dirección',`${env.senas?esc(env.senas)+' · ':''}<a href="${mapaUrl(env)}" target="_blank" rel="noopener">Ver en el mapa</a>`):''}${env?dl('Uber',env.uber?'Pedido a las '+esc(fh(env.uber)):env.rango&&!def&&!(+env.costoUber>0)?`Entre ${$c(env.rango.min)} y ${$c(env.rango.max)}: te lo confirmamos con el total`:'Lo pedimos cuando esté listo'):''}${dl('A nombre de',esc([o.cliente?.nombre,fmtTel(o.cliente?.tel||'')].filter(Boolean).join(' · ')))}${E==='cancelado'?'':dl('Pago',`${esc(P.n||'')} · ${ePago}${vuelto}`)}${fac?dl('Factura',esc([fac.nombre,fac.cedula].filter(Boolean).join(' · '))):''}${cuando&&E!=='cancelado'?dl('Cómo va',esc(cuando)):''}</div>
    ${toca?pagoHtml(o,total,aprox):''}
    ${E==='entregado'&&N.hojasDe(o)?`<div class="ganaste"><span>🍃</span><div><b>+${N.hojasDe(o)} hojas</b><small>Ganaste con este pedido · <button type="button" class="link" data-act="perfil">ver mi perfil</button></small></div></div>`:''}
    ${E==='entregado'?`<div class="card2 centro"><h3>¿Qué tal estuvo todo?</h3><div class="caritas">${['😍','🙂','😐'].map((c,i)=>`<button type="button" class="${o.rating===3-i?'on':''}" data-act="rating" data-v="${3-i}" aria-label="Calificar ${3-i}">${c}</button>`).join('')}</div><button type="button" class="btn ghost w" style="margin-top:12px" data-act="suscribir">🔁 Repetir este pedido cada semana</button></div>`:''}
    ${['nuevo','alistando'].includes(E)&&pagado?'<p class="mp-det-n">Ya pagaste: si querés cambiar algo, escribile a la tienda.</p>':''}
    <div class="grupo acciones-l">${acc}</div>
  </div></details>`;
  return `<section class="mp-estado f-${est.k}${cambio?' cambio':''}${tranquila?'':' corto'}"><div class="mp-ico">${svgI(ICO_ESTADO[est.k]||'cesta')}</div><h2 class="mp-t${est.big.length>13?' largo':''}">${esc(est.big)}</h2><p class="mp-ref">Pedido ${esc(o.ref)}</p>${pasos}${tranquila?preg:para}${lista&&!env?`<p class="mp-cod">Al llegar, decí tu nombre y tu pedido <b>${esc(o.ref)}</b></p>`:''}</section>
  <div class="mp-cuerpo">${tranquila?'':preg}${window.FeriaPromos?.pedido?.(o)||''}${notif}<div class="mp-filas">${N.puedeCambiar(o)?filaP('tlCambiarPedido','cambiar-pedido','✏️','Cambiar mi pedido'):''}${E==='entregado'?filaP('','repetir','🔁','Pedir lo mismo otra vez',` data-id="${o.id}"`):''}${detalle}</div><button type="button" class="link seguir" data-act="nuevo">Seguir comprando</button></div>`;
}
// Los dos botones de arriba del SINPE: subir la foto del comprobante o avisar que ya pagó
const sinpeAcciones=(o,solo)=>`<div class="dos-b sinpe-acc">${solo?'':'<button type="button" class="btn big ghost" data-act="ya-pague">Ya pagué</button>'}<label class="btn big sinpe-subir" for="tlSinpeFile"${solo?' style="grid-column:1/-1"':''}>📷 Subir comprobante</label></div><input id="tlSinpeFile" type="file" accept="image/*,application/pdf" hidden>`;
// El pago, dentro de "Ver detalle". Lo que hay que hacer ya salió arriba en la tarjeta (preguntaPedido).
function pagoHtml(o,total,aprox){
  const t=T(),m=o.pago||{},M=N.PAGOS[m.metodo]||N.PAGOS.efectivo,def=!!N.definitivo?.(o);
  if(o.estado==='cancelado')return '';
  if(N.faseDe?.(o)==='confirmacion')return ''; // la cotización se responde en la tarjeta de arriba
  if(m.estado==='verificado')return `<div class="card2"><h3>✅ Pago confirmado</h3><p>${M.n} · ${$c(total)}</p></div>`;
  if(m.metodo==='sinpe'){
    if(m.estado==='reportado')return `<div class="card2"><h3>📲 Pago reportado</h3><p>Le avisaste a la tienda que pagaste ${$c(total)}.${o.comprobante?' Ya recibió tu comprobante.':''} Falta que ARAMO lo confirme.</p>${o.comprobante?'':sinpeAcciones(o,true)}</div>`;
    if(o.estado==='listo'||(o.estado==='alistando'&&def)){
      const sp=N.sinpeDe(o.sucursal),num=telDig(sp.numero);
      return `<div class="card2"><h3>📲 Pagá por SINPE Móvil</h3>
        ${num?`<div class="copia"><div><small>Número</small>${esc(fmtTel(num))}${sp.nombre?` · ${esc(sp.nombre)}`:''}</div><button type="button" data-act="copiar" data-v="${num}">Copiar</button></div>`:'<p>El número SINPE todavía está pendiente de configurar por la tienda.</p>'}
        <div class="copia"><div><small>Monto</small>${$c(total)}</div><button type="button" data-act="copiar" data-v="${Math.round(total)}">Copiar</button></div>
        <div class="copia"><div><small>Descripción</small>${esc(o.ref)}</div><button type="button" data-act="copiar" data-v="${esc(o.ref)}">Copiar</button></div>
        <p>${def?'<b>Total definitivo.</b> Es el de la cotización que confirmaste.':'<b>Total estimado.</b> Puede cambiar un poco cuando la tienda termine de pesar.'}</p></div>`;
    }
    return `<div class="card2"><h3>📲 SINPE Móvil</h3><p>Cuando confirmes la cotización de la tienda vas a ver aquí el monto para pagar. Todavía no transfieras.</p></div>`;
  }
  if(m.metodo==='link'&&o.estado==='listo'&&t.linkTarjeta)
    return `<div class="card2 w"><h3>🔗 Pagá con tarjeta</h3><div class="monto">${$c(total)}</div><button type="button" class="btn w" data-act="link-pago">Abrir pago seguro</button><p class="centro" style="margin-top:8px"><button type="button" class="link" data-act="ya-pague">Ya pagué</button></p></div>`;
  const vuelto=m.metodo==='efectivo'&&+m.conCuanto>total?` Llevás ${$c(m.conCuanto)}: tu vuelto es ${$c(+m.conCuanto-total)}.`:'';
  return `<div class="card2"><h3>${M.e} ${M.n}</h3><p>${aprox?'Total estimado':'Total'} ${$c(total)}.${vuelto}</p></div>`;
}

// ══════════════ Pintar ══════════════
function pintarChips(){
  const v=$('tlVivo');if(!v)return;
  const en=N.modo()==='nube';v.classList.toggle('on',en);v.title=en?'Tienda en vivo':'Esperando conexión con la tienda';
}
function actualizarMeta(){
  const t=T(),title=t.shareTitle||'Pedí frutas y verduras en ARAMO',desc=t.shareDescription||'Armá tu canasta, elegí tienda y recibila lista.';
  document.title=title;document.querySelector('meta[name="description"]')?.setAttribute('content',desc);document.querySelector('meta[property="og:title"]')?.setAttribute('content',title);document.querySelector('meta[property="og:description"]')?.setAttribute('content',desc);if(t.shareImage)document.querySelector('meta[property="og:image"]')?.setAttribute('content',t.shareImage);
}
// Las pantallas entran deslizándose (adelante desde la derecha, atrás desde la izquierda).
// --t mantiene la fase de las animaciones continuas aunque la pantalla se vuelva a pintar.
const VISTA_POS={armar:0,cat:1,canasta:2,cambio:2,lista:3,entrega:3,datos:3,pedido:5,mis:1,perfil:1};
let _pos=-1,_mt=0;
function vistaActual(){
  if(C.actual)return 'pedido';
  if(['armar','cat','mis','perfil'].includes(C.paso))return C.paso;
  if(C.cambio&&(C.paso==='cambio'||C.paso==='canasta'||C.paso==='lista'))return 'cambio';
  return cestaN()?C.paso:'canasta';
}
// Lo último que se pintó: si llegan datos de la nube y nada de lo que se ve cambió, no se repinta (así no hay parpadeos)
let _sigMesa='';
function pintarMesa(anim,red){
  const m=$('tlMesa'),o=pedidoVisto(),vista=vistaActual(),pos=VISTA_POS[vista]??0;
  const html=C.actual&&!o?titulo('No encontramos ese pedido en este teléfono',{volver:'armar',volverTxt:'Volver a la tienda'})
    :o?mesaPedido(o):vista==='canasta'?mesaCanasta():vista==='lista'?mesaLista():vista==='cambio'?mesaCambio():vista==='entrega'?mesaEntrega():vista==='datos'?mesaDatos():vista==='cat'?mesaCat():vista==='mis'?mesaMis():vista==='perfil'?mesaPerfil():mesaArmar();
  const sig=vista+'|'+(C.actual||'')+'|'+html+'|'+(vista==='armar'?JSON.stringify([T().promos,T().faq])+!!window.__aramoInstallPrompt:vista==='entrega'?JSON.stringify(C.direcciones):'');
  if(red&&!anim&&m.firstChild&&sig===_sigMesa){C.pulso=false;C.ultimo=null;C.toque=null;return;}
  _sigMesa=sig;
  m.style.setProperty('--t',-(performance.now()/1000%60).toFixed(3)+'s');
  // Un repintado por datos nuevos (sin animación) no repite la entrada: si no, todo se apaga y vuelve.
  if(!anim){clearTimeout(_mt);m.classList.remove('adelante','atras','fade');}
  m.innerHTML=html;
  mejorarEntrega();
  mejorarPago();
  mejorarHome();
  mejorarPedido(o);
  document.body.dataset.pantalla=vista;
  document.body.dataset.est=o?estadoDe(o).k:'';
  document.body.dataset.cat=vista==='cat'?C.pasillo:'';
  if(anim&&!MINI&&vista!=='canasta'){ // "Tu canasta" sale completa y quieta al instante
    const dir=_pos<0||pos===_pos?'fade':pos>_pos?'adelante':'atras';
    // reiniciar la animación obliga a acomodar toda la pantalla (void offsetWidth): solo si la anterior seguía puesta
    const seguia=m.classList.contains('adelante')||m.classList.contains('atras')||m.classList.contains('fade');
    m.classList.remove('adelante','atras','fade');if(seguia)void m.offsetWidth;m.classList.add(dir);
    clearTimeout(_mt);_mt=setTimeout(()=>m.classList.remove(dir),900);
  }
  _pos=pos;
  if(vista==='armar'||vista==='cat')pintarGrid();
  if(o)pintarQR(o);
  C.pulso=false;C.ultimo=null;C.toque=null;
}
function pintarBit(){
  sincronizarPerfilAuth();
  $('tlBitN').hidden=true; // el único contador es el de la canasta; los pedidos se ven en el perfil
  const ri=$('tlReini');if(ri)ri.hidden=MINI||!cestaN()||!!C.actual||!!C.cambio;
  const su=$('tlSuc');if(su){const s=suc(C.retiro.suc)||sucs()[0];su.textContent=s?sucursalCorta(s):'';}
  const av=$('tlAvatar');if(av){const nom=perfilNombre(),ok=!!N.authEstado?.().verificado&&perfilOk();av.className=ok?'av-ini n-'+miCuenta().nivel.k:'';av.innerHTML=ok?esc(nom[0].toUpperCase()):PERSONA;}
  if((H?.tipo==='perfil'||H?.tipo==='pedidos')&&cuentaActiva())pintarHoja();   // el formulario de entrar o crear la cuenta no se repinta mientras se escribe
  pintarMenu();pintarNav();
}
// El «Menú» (volver al Inicio de ARAMO) es SOLO del personal (dueño, 1 ene 2027): sale si alguien del personal entró en este aparato.
// Un cliente no lo ve ni llega al Inicio desde La Feria.
function esPersonal(){
  try{if(window.AramoPerfil?.quien?.())return true;}catch{}
  try{if(N.authEstado?.().personal)return true;}catch{}
  try{const p=window.opener;if(p&&!p.closed&&p.location.origin===location.origin&&p.AramoPerfil?.quien?.())return true;}catch{}   // en la compu, La Feria abre en otra ventana desde el menú
  return false;
}
function pintarMenu(){
  const ver=!MINI&&esPersonal();
  document.querySelector('a.tl-back')?.toggleAttribute('hidden',!ver);
  $('tlInicio')?.toggleAttribute('hidden',CALMA()||ver);   // en el diseño nuevo, «Inicio» está en la barra de abajo
}
addEventListener('pageshow',()=>pintarMenu());
// La barra de abajo: Inicio (el de La Feria), Mis pedidos y Mi perfil. Se esconde mientras se está pidiendo (canasta, entrega, datos).
const NAV=[['inicio','casa','Inicio'],['mis','paquete','Mis pedidos'],['perfil','persona','Mi perfil']];
function pintarNav(){
  const nav=$('tlNav');if(!nav)return;
  const v=vistaActual(),ver=CALMA()&&!MINI&&!window.__ARAMO_ANOTAR&&['armar','cat','mis','perfil','pedido'].includes(v);
  nav.hidden=!ver;document.documentElement.classList.toggle('fe-con-nav',ver);
  if(!ver)return;
  const aqui=v==='mis'||v==='pedido'?'mis':v==='perfil'?'perfil':'inicio',n=misPedidos().filter(abierto).length;
  const h=NAV.map(([k,i,t])=>`<button type="button" class="fe-bb${k===aqui?' on':''}" data-act="nav" data-v="${k}"${k===aqui?' aria-current="page"':''}><i aria-hidden="true">${svgI(i)}</i><span>${t}</span>${k==='mis'&&n?`<em class="fe-n" aria-label="${n} en curso">${n}</em>`:''}</button>`).join('');
  if(nav._h!==h){nav._h=h;nav.innerHTML=h;}
}
// Con el teclado abierto en el teléfono la barra de abajo se quita, para que no tape lo que se escribe
const escribe=el=>!!el?.matches?.('input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea');
let _tec=0;
document.addEventListener('focusin',e=>{if(escribe(e.target)&&matchMedia('(pointer:coarse)').matches){clearTimeout(_tec);document.documentElement.classList.add('fe-teclado');}});
document.addEventListener('focusout',()=>{clearTimeout(_tec);_tec=setTimeout(()=>{if(!escribe(document.activeElement))document.documentElement.classList.remove('fe-teclado');},200);});
// Abajo, oscura: "Canasta · 5 · ₡6.800 →". Solo mientras elegís productos (Inicio y categorías); en Tu canasta el botón es "Pagar y pedir".
function pintarBar(){
  const bar=$('tlBar'),inn=$('tlBarIn'),n=cestaN(),o=pedidoVisto();
  let h='';
  if(!o&&!C.actual&&n&&!MINI&&(C.paso==='armar'||C.paso==='cat')){
    const ult=ultimoPuesto();
    h=`<button type="button" class="tk" data-act="siguiente" aria-label="Ver mi canasta"><span class="tk-ico" id="tlTk">${(ult?[ult]:[]).map(x=>`<i>${foto(x.k,x.p.e)}</i>`).join('')}</span><span class="tk-t"><strong>${C.cambio?'Tu pedido '+esc(C.cambio.ref):'Canasta'} · ${n} · <span id="tlTot">${$t(_totBar)}</span></strong></span><span class="tk-go" aria-hidden="true">→</span></button>`;
  }
  bar.classList.toggle('hide',!h);
  if(h){const tb=cestaTotal();inn.innerHTML=h;contar($('tlTot'),_totBar,tb,$t);_totBar=tb;}
}
// Los números suben o bajan contando, en vez de saltar.
let _totBar=0;const _raf={};
function contar(el,de,a,fmt=$c){
  if(!el)return;cancelAnimationFrame(_raf[el.id]);
  if(de===a||MINI||matchMedia('(prefers-reduced-motion: reduce)').matches){el.textContent=fmt(a);return;}
  const t0=performance.now(),d=de===0?900:480;
  const paso=t=>{const k=Math.min(1,(t-t0)/d),e=1-Math.pow(1-k,3);el.textContent=fmt(Math.round(de+(a-de)*e));if(k<1)_raf[el.id]=requestAnimationFrame(paso);};
  _raf[el.id]=requestAnimationFrame(paso);
}
function pintarQR(o){
  const el=$('tlQR');if(!el)return;
  if(CALMA())el.hidden=!window.qrcode; // sin la librería (sin señal) queda solo el código en números, no un cuadro con una canasta
  if(!window.qrcode){el.innerHTML='<div style="display:grid;place-items:center;height:100%;font-size:40px">🧺</div>';return;}
  const q=window.qrcode(0,'M');q.addData('ARAMO:'+o.ref+':'+o.pin);q.make();
  el.innerHTML=q.createSvgTag({cellSize:4,margin:0,scalable:true});
}
function render(anim,red){
  const y=window.scrollY,fa=document.activeElement,foco=fa&&fa.id&&fa.matches('input,textarea')?{id:fa.id,s:fa.selectionStart,e:fa.selectionEnd}:null;
  pintarChips();pintarMesa(anim,red);pintarBit();pintarBar();ligar();
  if(!anim)window.scrollTo(0,y);
  if(foco){const el=$(foco.id);if(el){el.focus({preventScroll:true});try{el.setSelectionRange(foco.s,foco.e);}catch{}}}
}

// ══════════════ Hojas (producto, receta y mis pedidos) ══════════════
let H=null;
function abrirHoja(h){
  const ya=!!H;H=h;pintarHoja();
  $('tlSheet').classList.add('open');$('tlSheetBg').classList.add('open');$('tlSheet').scrollTop=0;
  if(!MINI&&!ya)history.pushState({paso:C.paso,id:C.actual,cat:C.pasillo,hoja:1},'',location.pathname+location.search);
}
function cerrarHoja(desdeHist){
  if(!H)return;H=null;
  $('tlSheet').classList.remove('open');$('tlSheetBg').classList.remove('open');
  if(!desdeHist&&!MINI)history.back();
}
const CERRAR='<div class="sheet-grip"></div><button type="button" class="sheet-x" data-act="h-x" aria-label="Cerrar"><span aria-hidden="true">✕</span> Cerrar</button>';
function pintarHoja(){
  const el=$('tlSheet');if(!H)return;
  if(H.tipo==='prod'){
    const p0=prod(H.k),p=conUnidad(p0,H.u),en=!!C.cesta[H.k],us=unidadesDe(p0),u=unidadDe(p,H.u),otras=unidadesEditar(p0,H.u);
    el.innerHTML=`${CERRAR}
      <div class="ficha c-${esc(p.c||'')}"><span class="ficha-e${FOTOS[p.k]?' con-foto':''}">${foto(p.k,p.e)}</span><h2>${esc(p.n)}</h2><p class="sub">${p.d?esc(p.d)+' · ':''}${porU(p)}</p></div>
      ${us.length>1&&!H.otras&&!p.libre?`<p class="grupo-h">¿Cómo lo querés?</p>${seg(us.map(x=>`<button type="button" class="${u===x?'on':''}" data-act="h-u" data-v="${x}">${x==='kg'?'⚖️ Por kilo':'🔢 Por unidad'}</button>`).join(''),'unid-sel')}`:''}
      ${H.otras||p.libre?`<div class="pl-uni" role="group" aria-label="Otra unidad">${otras.map(k=>`<button type="button" class="${k===u?'on':''}" data-act="h-u" data-v="${k}">${NOM_U[k]||fu(k,2)}</button>`).join('')}</div>${p.libre?'<p class="pl-nota">La tienda te confirma el precio antes de que pagués.</p>':''}`:otras.length>us.length?'<button type="button" class="link h-otra" data-act="h-otras">Pedirlo en otra unidad (caja, rollo…)</button>':''}
      <p class="grupo-h">¿Cuánto? <small>escribí el número</small></p>
      <div class="big-step"><button type="button" data-act="h-menos" aria-label="Menos">−</button><label class="cant"><input id="tlHQ" type="text" inputmode="${u==='kg'?'decimal':'numeric'}" enterkeyhint="done" autocomplete="off" maxlength="6" value="${esc(numTxt(H.q))}" aria-label="Cantidad"><small id="tlHU"></small></label><button type="button" data-act="h-mas" aria-label="Más">+</button></div>
      <p class="conv" id="tlHConv"></p>
      ${p.mad?`<p class="grupo-h">¿Para cuándo?</p>${seg(Object.entries(MAD).map(([k,n])=>`<button type="button" class="${H.mad===k?'on':''}" data-act="h-mad" data-v="${k}">${n}</button>`).join(''),'chico')}`:''}
      <input class="inp" id="tlHNota" placeholder="Nota (opcional): grandes, bien rojos…" value="${esc(H.nota)}" autocomplete="off">
      <div class="hoja-a">${en?`<button type="button" class="btn ghost rojo" data-act="h-quitar">Quitar</button>`:''}<button type="button" class="btn" data-act="h-ok" id="tlHOk"></button></div>`;
    refrescarProd();
    const qi=$('tlHQ');
    qi.addEventListener('focus',()=>setTimeout(()=>qi.select(),0));
    qi.addEventListener('input',()=>{H.q=+qi.value.replace(',','.').replace(/[^\d.]/g,'')||0;refrescarProd();});
    qi.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();qi.blur();ACT['h-ok']($('tlHOk'));}});
    $('tlHNota').addEventListener('input',e=>{H.nota=e.target.value;});
  }else if(H.tipo==='receta'){
    const r=RECETAS().find(x=>x.k===H.k),L=ingredientes(r,H.personas,H.off).sort((a,b)=>porNombre(a.p,b.p)),tot=N.redondear5(L.filter(x=>x.on).reduce((t,x)=>t+x.q*x.p.p,0));
    el.innerHTML=`${CERRAR}
      ${fotoReceta(r.k)?`${imgReceta(fotoReceta(r.k),'re-hero')}<div class="ficha ficha-plato"><h2>${esc(r.n)}</h2><p class="sub">${esc(r.desc||'')}</p></div>`:`<div class="ficha rc-${esc(r.c||'')}"><span class="ficha-e">${r.e}</span><h2>${esc(r.n)}</h2><p class="sub">${esc(r.desc||'')}</p></div>`}
      <p class="grupo-h">¿Para cuántas personas? <small>${H.personas}</small></p>
      <div class="gente">${[1,2,3,4,5,6,7,8].map(i=>`<button type="button" class="${i<=H.personas?'on':''}${i===H.personas?' ult':''}" data-act="h-per" data-v="${i}" aria-label="${i} ${i===1?'persona':'personas'}">🧑<small>${i}</small></button>`).join('')}</div>
      <p class="grupo-h">Ingredientes <small>tocá para quitar</small></p>
      <div class="grupo">${L.map(x=>`<button type="button" class="ing${x.on?' on':''}" data-act="h-ing" data-k="${x.p.k}" ${x.p.agotado?'disabled':''}><span class="ck">${x.on?'✓':''}</span><span class="e">${foto(x.p.k,x.p.e)}</span><span class="t"><b>${esc(x.p.n)}</b><small>${x.p.agotado?'Agotado hoy':esc(qtxt(x.q,x.p.u))}</small></span><span class="pz">${$t(x.q*x.p.p)}</span></button>`).join('')}</div>
      <button type="button" class="btn big w hoja-b" data-act="h-receta" ${L.some(x=>x.on)?'':'disabled'}>Agregar a mi canasta · ${$t(tot)}</button>`;
  }else if(H.tipo==='perfil'||H.tipo==='pedidos'){
    el.innerHTML=hojaPerfil();
    ligarPerfil();
    if(cuentaActiva()&&perfilOk()&&!H.editar){const c=miCuenta();contar($('tlHojas'),_hojasVis,c.saldo,String);_hojasVis=c.saldo;}
  }else window.FeriaPromos?.hoja?.(H,el);   // promesa, raspadita y «llegó feo» (feria-promos.js)
}
// ══════════════ Mi perfil: hojas 🍃, nivel y consumo ══════════════
const miCuenta=()=>N.cuentaCliente(misPedidos());
const mesTxt=d=>new Date(d).toLocaleDateString('es-CR',{month:'long',year:'numeric'});
// El premio apartado se aplica si alcanzan las hojas y el pedido es al menos del valor del descuento
function cuentaActiva(){return!!N.authEstado?.().verificado;}
function premioSel(){const L=N.lealtad();if(!C.premio||!L.activa||!cuentaActiva()||!perfilOk())return null;const p=L.premios.find(x=>x.k===C.premio);return p&&miCuenta().saldo>=+p.hojas&&+p.valor<=cestaTotal()?p:null;}
function costoEnvioActual(){const s=suc(C.retiro.suc);if(!(esEnvio()&&s&&C.retiro.ubi))return 0;if(window.FeriaPromos?.envioGratis?.())return 0;const c=+envioEstimado(s,C.retiro.ubi).costo;return Number.isFinite(c)?c:0;}
const totalPagar=()=>{const t=Math.max(0,cestaTotal()-(+premioSel()?.valor||0)+costoEnvioActual());return Number.isFinite(t)?t:0;};
function hojasEstimadas(){const L=N.lealtad();return L.activa&&cuentaActiva()?Math.floor(totalPagar()/L.porHoja)*(L.dobles||window.FeriaPromos?.hojasDobles?.()?2:1):0;}
// A domicilio solo se paga por SINPE Móvil (o con el link de pago, si la tienda lo tiene)
// Por ahora solo SINPE Móvil. Tarjeta, efectivo y link siguen preparados: se prenden con tienda.pagoTarjeta=true.
function metodosPago(){const t=T(),env=esEnvio();return Object.entries(N.PAGOS).filter(([k])=>k==='sinpe'||(t.pagoTarjeta===true&&(k!=='link'||t.linkTarjeta)&&(!env||k==='link')));}
const PERSONA='<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
let _hojasVis=0,_comoAbierto=false,_consumoAbierto=false;
function filaPedido(o){
  const cls={nuevo:'run',alistando:'run',listo:'ok',entregado:'ok',cancelado:'bad'},nom={nuevo:'Recibido',alistando:'Alistando',listo:'Lista',entregado:'Entregado',cancelado:'Cancelado'};
  return `<button type="button" class="bit-r" data-act="ver" data-id="${o.id}"><span class="e pila">${[...(o.items||[])].sort(porNombre).slice(0,3).map(i=>`<i>${foto(i.k,i.e)}</i>`).join('')}</span><span class="t"><b>${esc(o.ref)} · ${$t(N.totalDe(o))}</b><small>${esc(fdia(o.created).replace(/^(\w)/,c=>c.toUpperCase()))} · ${esc(fh(o.created))}</small></span><span class="s ${cls[o.estado]||''}">${nom[o.estado]||o.estado}</span></button>`;
}
function cuentaPerfilHtml(){
  const a=N.authEstado?.()||{},email=perfilCorreo(),pendiente=!!a.user&&!a.verificado;
  if(!a.disponible)return `<div class="cuenta-segura perfil-cuenta"><b>📱 Cuenta temporal</b><small>La conexión para iniciar sesión todavía no está disponible. Podés continuar como invitado y hacer el pedido con tus datos de contacto.</small></div>`;
  if(a.verificado)return `<div class="cuenta-segura perfil-cuenta"><b>🔐 Cuenta activa</b><small>${esc(email||'Correo asociado')} · tu historial y tus hojas están asociados a tu cuenta.</small><button type="button" class="btn ghost" data-act="perfil-salir">Cerrar sesión</button></div>`;
  return `<div class="cuenta-segura perfil-cuenta" id="tlCuentaPerfil"><b>${pendiente?'📧 Confirmá tu correo':'🔐 Iniciar sesión'}</b><small>${pendiente?'Revisá tu correo para confirmar la cuenta. Después iniciá sesión aquí para mantenerla abierta.':'Iniciá sesión para ver tus hojas, compras, pedidos, consumo, premios y datos. Si todavía no tenés cuenta, podés crearla con estos mismos datos.'}</small><label class="g-fila"><span class="g-l">Nombre <small>para crear cuenta</small></span><input id="tlPNom" autocomplete="name" placeholder="Tu nombre" value="${esc(C.perfil.nombre)}"></label><label class="g-fila"><span class="g-l">Teléfono <small>para crear cuenta</small></span><input id="tlPTel" type="tel" inputmode="tel" autocomplete="tel" placeholder="8888-8888" value="${esc(C.perfil.tel)}"></label><label class="g-fila"><span class="g-l">Correo</span><input id="tlPEmail" type="email" autocomplete="email" placeholder="vos@correo.com" value="${esc(email)}"></label><label class="g-fila"><span class="g-l">Contraseña</span><input id="tlPPass" type="password" autocomplete="current-password" placeholder="Mínimo 8 caracteres"></label><label class="legal-check" id="tlConsent"><input type="checkbox" id="tlConsentOn"> Para crear la cuenta: acepto el <a href="privacidad.html" target="_blank" rel="noopener">aviso de privacidad</a> y las <a href="condiciones.html" target="_blank" rel="noopener">condiciones</a>.</label><div class="auth-line"><button type="button" class="btn" data-act="perfil-cuenta-entrar">Iniciar sesión</button><button type="button" class="btn ghost" data-act="perfil-cuenta-crear">Crear cuenta</button></div><button type="button" class="link" data-act="perfil-recuperar">Olvidé mi contraseña</button></div>`;
}
function ligarPerfil(){
  const on=(id,fn)=>{const el=$(id);if(el)el.addEventListener('input',()=>fn(el.value));};
  on('tlPNom',v=>{C.perfil.nombre=v;guardar();});
  on('tlPTel',v=>{C.perfil.tel=v;guardar();});
  on('tlPEmail',v=>{C.authEmail=v;C.perfil.correo=v;guardar();});
  on('tlPPass',v=>{C.authPassword=v;});
  if(CALMA()){ // lo que se abrió se queda abierto aunque la hoja se vuelva a pintar
    const co=$('tlSheet').querySelector('.ca-fe-consumo');if(co)co.addEventListener('toggle',()=>{_consumoAbierto=co.open;});
  }
  const f=$('tlSheet').querySelector('form.fe-form');if(f)f.addEventListener('submit',e=>e.preventDefault());
  ['tlPEmail','tlPPass','tlPNom','tlPTel','tlConsentOn'].forEach(id=>{const el=$(id);if(el)el.addEventListener('input',()=>{const er=$(id+'Err'),g=$('tlGenErr');if(er)er.hidden=true;if(g)g.hidden=true;el.removeAttribute('aria-invalid');});});
  const pp=$('tlPPass');if(pp){pp.value=C.authPassword||'';medirClave();pp.addEventListener('input',medirClave);}   // lo escrito no se pierde al pasar de «Iniciar sesión» a «Crear cuenta»
  const ac=$('tlConsentOn');if(ac&&H)ac.addEventListener('change',()=>{H.acepta=ac.checked;});
}
// Qué tan buena es la contraseña, mientras se escribe
function medirClave(){
  const m=$('tlFuerza'),v=$('tlPPass')?.value||'';if(!m)return;
  const n=!v?0:v.length<8?1:v.length>=12||(v.length>=10&&/\d/.test(v)&&/\D/.test(v))?3:2;
  m.dataset.n=n;m.querySelector('small').textContent=!v?'Mínimo 8 caracteres':n===1?`Faltan ${8-v.length} ${8-v.length===1?'carácter':'caracteres'}`:n===2?'Buena contraseña':'Muy buena contraseña';
}
// Los textos de los botones de la cuenta: en reposo y mientras trabajan
const TXT_CUENTA={'perfil-cuenta-entrar':['Iniciar sesión','Entrando…'],'perfil-cuenta-crear':['Crear mi cuenta','Creando tu cuenta…'],'perfil-recuperar':['Olvidé mi contraseña','Enviando el enlace…']};
// «Iniciar sesión» y «Crear cuenta» son dos pantallas que se distinguen de un vistazo (dueño, 1 ene 2027). H.modo: 'entrar' | 'crear' | 'correo'
function hojaCuenta(){
  const a=N.authEstado?.()||{},modo=H?.modo||(a.user&&!a.verificado?'correo':'entrar'),email=C.authEmail||perfilCorreo();
  const cab=(ic,t,p)=>`<div class="fe-acc-cab"><span class="fe-acc-i" aria-hidden="true">${icoC(ic,30)}</span><h2>${t}</h2><p>${p}</p></div>`;
  const marco=(clase,dentro)=>`${CERRAR}<div class="perfil-acceso fe-acc fe-${clase}">${dentro}</div>`;
  const boton=(act,cls,tipo='button')=>{const oc=H?.ocupado===act;return `<button type="${tipo}" class="${cls}" data-act="${act}"${oc?' disabled':''}>${TXT_CUENTA[act][oc?1:0]}</button>`;};
  const otro=(p,v,t)=>`<div class="fe-otro"><span>${p}</span><button type="button" class="btn ghost w" data-act="cuenta" data-v="${v}">${t}</button></div>`;
  if(!a.disponible)return marco('entrar',cab('nube','Sin conexión para la cuenta','Todavía no se puede iniciar sesión. Igual podés pedir sin cuenta.'));
  if(modo==='correo')return marco('correo',cab('mensaje','Revisá tu correo',`Te mandamos un mensaje a <b>${esc(email||'tu correo')}</b>. Tocá el enlace y después iniciá sesión aquí.`)
    +`<button type="button" class="btn big w" data-act="cuenta" data-v="entrar">Ya lo confirmé: iniciar sesión</button>`+otro('¿El correo estaba mal?','crear','Cambiar el correo'));
  const err=id=>`<p class="fe-err" id="${id}Err" role="alert" hidden></p>`;
  const campo=(id,et,attrs,val='')=>`<label class="fe-campo" for="${id}"><span>${et}</span><input id="${id}" ${attrs} value="${esc(val)}" aria-describedby="${id}Err"></label>${err(id)}`;
  const clave=(auto,ph)=>`<div class="fe-campo"><label for="tlPPass">Contraseña</label><div class="fe-clave"><input id="tlPPass" type="password" autocomplete="${auto}" placeholder="${ph}" aria-describedby="tlPPassErr"><button type="button" class="fe-ver" data-act="clave-ver" aria-pressed="false">Ver</button></div></div>`;
  const correo=campo('tlPEmail','Correo','type="email" inputmode="email" autocomplete="email" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="vos@correo.com"',email);
  if(modo==='crear')return marco('crear',cab('regalo','Creá tu cuenta','Guardá tus pedidos y ganá hojas con cada compra.')
    +`<form class="fe-form" id="tlCuentaPerfil" novalidate>
      ${campo('tlPNom','Nombre','autocomplete="name" placeholder="Tu nombre"',C.perfil.nombre)}
      ${campo('tlPTel','Teléfono','type="tel" inputmode="tel" autocomplete="tel" placeholder="8888-8888" maxlength="20"',C.perfil.tel)}
      ${correo}
      ${clave('new-password','Inventá una')}<div class="fe-fuerza" id="tlFuerza" data-n="0"><span aria-hidden="true"><i></i><i></i><i></i></span><small aria-live="polite">Mínimo 8 caracteres</small></div>${err('tlPPass')}
      <label class="legal-check" id="tlConsent"><input type="checkbox" id="tlConsentOn"${H?.acepta?' checked':''}> Acepto el <a href="privacidad.html" target="_blank" rel="noopener">aviso de privacidad</a> y las <a href="condiciones.html" target="_blank" rel="noopener">condiciones</a>.</label>${err('tlConsentOn')}
      <p class="fe-err fe-gen" id="tlGenErr" role="alert" hidden></p>
      ${boton('perfil-cuenta-crear','btn big w','submit')}
    </form>`+otro('¿Ya tenés cuenta?','entrar','Iniciar sesión'));
  return marco('entrar',cab('persona','Hola de nuevo','Entrá con el correo y la contraseña de tu cuenta.')
    +`<form class="fe-form" id="tlCuentaPerfil" novalidate>
      ${correo}
      ${clave('current-password','La de tu cuenta')}${err('tlPPass')}
      <p class="fe-err fe-gen" id="tlGenErr" role="alert" hidden></p>
      ${boton('perfil-cuenta-entrar','btn big w','submit')}
      ${boton('perfil-recuperar','link fe-olvido')}
    </form>`+otro('¿Primera vez?','crear','Crear cuenta'));
}
// Errores en palabras normales, junto a su campo (si el campo no está a la vista, en un aviso)
function errorEn(id,msg){
  const p=$(id+'Err'),el=$(id);
  if(p){p.textContent=msg;p.hidden=false;}else toast(msg);
  if(el){el.setAttribute('aria-invalid','true');el.focus({preventScroll:false});}
  else p?.scrollIntoView({block:'nearest'});
}
function errorCuenta(e,modo){
  const m=String(e?.message||e||'');
  if(/correo válido|invalid.*(email|format)|email.*invalid/i.test(m))return errorEn('tlPEmail','Ese correo no está completo. Ejemplo: vos@correo.com');
  if(/invalid.*(login|credential)/i.test(m))return errorEn('tlGen','El correo o la contraseña no coinciden.');
  if(/already (registered|exists)|already been registered/i.test(m))return errorEn('tlPEmail','Ese correo ya tiene cuenta. Tocá «Iniciar sesión».');
  if(/not confirmed/i.test(m))return errorEn('tlGen','Falta confirmar tu correo: buscá nuestro mensaje (mirá también en spam).');
  if(/rate limit|security purposes|too many/i.test(m))return errorEn('tlGen','Fueron muchos intentos seguidos. Esperá un minuto y probá otra vez.');
  if(/password|contraseña/i.test(m))return errorEn('tlPPass','Esa contraseña no sirve: usá 8 caracteres o más.');
  if(/fetch|network|failed|timeout|no respond/i.test(m))return errorEn('tlGen','No hay conexión. Revisá el internet y probá otra vez.');
  if(/todavía no está disponible/i.test(m))return errorEn('tlGen',m);
  errorEn('tlGen',modo==='crear'?'No se pudo crear la cuenta. Probá otra vez en un momento.':modo==='recuperar'?'No se pudo enviar el enlace. Probá otra vez en un momento.':'No se pudo iniciar sesión. Probá otra vez en un momento.');
}
function ocupar(act,si){
  if(H)H.ocupado=si?act:'';
  const b=$('tlSheet').querySelector(`[data-act="${act}"]`);if(b){b.disabled=si;b.textContent=TXT_CUENTA[act][si?1:0];}
}
const esCorreo=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
function abrirCuenta(modo){const h={tipo:'perfil',modo:modo||''};if(H){H=h;pintarHoja();$('tlSheet').scrollTop=0;}else abrirHoja(h);}
// «Mi perfil» es una pantalla; si venía de una hoja, la reemplaza sin dejarla en el historial
function irPerfil(){
  if(!H){ir('perfil');return;}
  cerrarHoja(true);C.actual=null;C.paso='perfil';C.animGrid=true;
  if(!MINI)history.replaceState({paso:C.paso,id:null,cat:C.pasillo},'',location.pathname+location.search);
  render(true);arriba();
}
// Ya entró o creó la cuenta: se cierra la hoja y queda donde estaba, con su canasta
function cuentaLista(msg){C.authPassword='';cargarDirecciones();toast(msg);if(H)cerrarHoja();render();}
function hojaAcceso(){
  if(CALMA())return hojaCuenta();
  return `${CERRAR}<div class="perfil-acceso"><span class="pf-ico" aria-hidden="true">🔐</span><h2>Iniciar sesión</h2><p>Entrá para ver tus hojas 🍃, compras, pedidos, consumo, premios, pedidos anteriores y tus datos.</p>${cuentaPerfilHtml()}<div class="cuenta-segura invitado-aviso"><b>¿Querés comprar sin cuenta?</b><small>También podés continuar como invitado. En el pedido solo te pediremos el nombre y el teléfono necesarios para atenderte.</small></div></div>`;
}
function hojaPerfil(){
  sincronizarPerfilAuth();
  const P=C.perfil,L=N.lealtad(),a=N.authEstado?.()||{},email=perfilCorreo(),dark=temaActual()==='dark',ped=misPedidos();
  if(!a.verificado||(CALMA()&&H?.modo))return hojaAcceso();
  const lista=ped.length?`<div class="grupo">${ped.slice(0,20).map(filaPedido).join('')}</div>`:'<p class="vacio"><b>🧺</b>Todavía no tenés pedidos. Los que hagás aparecen aquí con su estado.</p>';
  const extras=`<div class="grupo" style="margin-top:14px">${perfilOk()&&!H.editar?`<button type="button" class="fila-link" data-act="perfil-editar"><span class="e">✏️</span><span class="t"><b>Cambiar mis datos</b><small>${esc(P.nombre)} · ${esc(fmtTel(P.tel))}</small></span><span class="go" aria-hidden="true">›</span></button>`:''}<button type="button" class="fila-link" data-act="tema"><span class="e">${dark?'☀️':'🌙'}</span><span class="t"><b>${dark?'Usar tema claro':'Usar tema oscuro'}</b></span></button></div>`;
  if(!perfilOk()||H.editar){
    const cuenta=a.verificado?`<div class="cuenta-segura perfil-cuenta"><b>🔐 Cuenta activa</b><small>${esc(email||'Correo asociado')}</small></div>`:a.disponible?`<div class="grupo"><label class="g-fila"><span class="g-l">Correo</span><input id="tlPEmail" type="email" autocomplete="email" placeholder="vos@correo.com" value="${esc(email)}"></label><label class="g-fila"><span class="g-l">Contraseña</span><input id="tlPPass" type="password" autocomplete="current-password" placeholder="Mínimo 8 caracteres"></label><small class="nota">La contraseña solo se usa para crear o iniciar sesión; no se muestra ni se guarda en este teléfono.</small></div>`:'<p class="nota">Podés crear el perfil en este teléfono. La cuenta con correo aparecerá aquí cuando la nube esté disponible.</p>';
    const accion=a.disponible&&!a.verificado?(H.editar?'Guardar y proteger cuenta':'Crear perfil y cuenta'):(H.editar?'Guardar mis datos':'Crear mi perfil');
    return `${CERRAR}<div class="pf-nuevo">
      <span class="pf-ico" aria-hidden="true">🍃</span>
      <h2>${H.editar?'Tus datos':'Creá tu perfil ARAMO'}</h2>
      <p>${H.editar?'Así te reconocemos en la tienda y te avisamos de tu pedido.':'Ganá <b>hojas 🍃</b> con cada compra, subí de nivel y canjealas por descuentos.'}</p>
      ${H.editar?'':`<div class="pf-pasos"><span>🛒<small>Comprás</small></span><i>→</i><span>🍃<small>Ganás hojas</small></span><i>→</i><span>🎁<small>Canjeás</small></span></div>`}
      <div class="grupo"><label class="g-fila"><span class="g-l">Nombre</span><input id="tlPNom" placeholder="Tu nombre" autocomplete="given-name" value="${esc(P.nombre)}"></label><label class="g-fila"><span class="g-l">Teléfono</span><input id="tlPTel" placeholder="8888-8888" inputmode="tel" autocomplete="tel" maxlength="20" value="${esc(P.tel)}"></label></div>
      ${cuenta}
      <button type="button" class="btn big w" data-act="perfil-crear">${accion}</button>
      ${H.editar?'<button type="button" class="btn ghost w" style="margin-top:8px" data-act="perfil-cancelar">Cancelar</button>':''}</div>
    ${ped.length?`<p class="grupo-h">Mis pedidos</p>${lista}`:''}${extras}`;
  }
  const c=miCuenta(),desde=P.desde||c.desde||new Date().toISOString(),fin=o=>['entregado','cancelado'].includes(o.estado);
  const activos=ped.filter(o=>!fin(o)),previos=ped.filter(fin);
  const meses=mesesDe(c),max=Math.max(1,...meses.map(m=>m.v));
  // Calma: hojas, pedido en curso, premios y pedidos; el consumo en un renglón que se abre; la cuenta al final
  if(CALMA()){const S=bloquesSocio(_hojasVis);return `${CERRAR}
  ${S.cabeza}
  ${activos.length?`<p class="grupo-h">Tu pedido en curso</p><div class="grupo en-curso">${activos.map(filaPedido).join('')}</div>`:''}
  ${S.premios}
  ${previos.length?`<p class="grupo-h">Pedidos anteriores</p><div class="grupo">${previos.slice(0,20).map(filaPedido).join('')}</div>`:''}
  ${S.consumo}
  ${cuentaPerfilHtml()}${extras}`;}
  return `${CERRAR}
  <div class="socio n-${c.nivel.k}"><i class="so-brillo" aria-hidden="true"></i>
    <div class="so-top"><span class="so-marca">ARAMO<small>socio</small></span><span class="so-nivel">${c.nivel.e} ${c.nivel.n}</span></div>
    <div class="so-hojas"><b id="tlHojas">${_hojasVis}</b><span>hojas 🍃</span></div>
    <div class="so-bar"><i style="--a:${c.avance.toFixed(3)}"></i></div>
     <p class="so-sig">${c.sig?`Te faltan <b>${c.falta} 🍃</b> para ${c.sig.e} ${c.sig.n}`:'¡Llegaste al nivel más alto! 👑'}</p>
     <div class="so-pie"><span>${esc(perfilNombre())}</span><span>Socio desde ${esc(mesTxt(desde))}</span></div></div>
  ${cuentaPerfilHtml()}
  ${L.activa&&L.dobles?'<div class="dobles">🔥 <b>Hojas dobles</b> · cada pedido vale el doble</div>':''}
  ${c.pendientes?`<p class="en-camino">🍃 +${c.pendientes} hojas en camino · se suman cuando recibás tu pedido</p>`:''}
  ${activos.length?`<p class="grupo-h">Tu pedido en curso</p><div class="grupo en-curso">${activos.map(filaPedido).join('')}</div>`:''}
  <div class="stats"><div><b>${$c(c.gastado)}</b><span>Comprado</span></div><div><b>${c.pedidos}</b><span>${c.pedidos===1?'Pedido':'Pedidos'}</span></div><div><b>${c.kilos?kg(c.kilos)+' kg':'—'}</b><span>De frescura</span></div>${c.ahorro?`<div><b>${$c(c.ahorro)}</b><span>Ahorrado</span></div>`:''}</div>
  <p class="grupo-h">Tu consumo <small>últimos 6 meses</small></p>
  <div class="grafico">${meses.map((m,i)=>`<div class="gb${i===5?' hoy':''}"><em>${m.v?$c(m.v).replace('₡',''):''}</em><i style="--h:${(m.v/max).toFixed(3)};--d:${i}"></i><small>${esc(m.n)}</small></div>`).join('')}</div>
  ${c.top.length?`<p class="grupo-h">Lo que más llevás</p><div class="top">${c.top.slice(0,4).sort(porNombre).map((t,i)=>`<div class="tp" style="--i:${i}"><span class="tp-f">${foto(t.k,t.e)}</span><b>${esc(t.n)}</b><small>${t.veces} ${t.veces===1?'vez':'veces'}</small></div>`).join('')}</div>`:''}
  ${L.activa&&L.premios.length?`<p class="grupo-h">Tus premios <small>1 🍃 por cada ${$c(L.porHoja)}</small></p><div class="premios">${L.premios.map(p=>{const ok=c.saldo>=+p.hojas,usar=C.premio===p.k;return `<div class="prem${ok?' ok':''}${usar?' usar':''}"><span class="pr-e">🎁</span><span class="t"><b>${esc(p.n)}</b><small>${ok?(usar?'✓ Se descuenta en tu próximo pedido':'¡Ya lo podés canjear!'):`Te faltan ${+p.hojas-c.saldo} 🍃`}</small><span class="pr-bar"><i style="--a:${Math.min(1,c.saldo/+p.hojas).toFixed(3)}"></i></span></span><span class="pr-h">${+p.hojas}<small>🍃</small></span>${ok&&!usar?`<button type="button" class="btn" data-act="premio-usar" data-k="${esc(p.k)}">Usar</button>`:''}</div>`;}).join('')}</div>`:''}
  ${previos.length?`<p class="grupo-h">Pedidos anteriores</p><div class="grupo">${previos.slice(0,20).map(filaPedido).join('')}</div>`:''}${extras}`;
}
const mesesDe=c=>{const hoy=new Date();return [...Array(6)].map((_,i)=>{const d=new Date(hoy.getFullYear(),hoy.getMonth()-5+i,1),k=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0');return{k,n:d.toLocaleDateString('es-CR',{month:'short'}).replace('.',''),v:c.meses[k]||0};});};
// Las tres partes del socio (hojas y nivel, premios, consumo): las usan la hoja de siempre y la pantalla «Mi perfil»
function bloquesSocio(hojas){
  const c=miCuenta(),L=N.lealtad(),desde=C.perfil.desde||c.desde||new Date().toISOString(),meses=mesesDe(c),max=Math.max(1,...meses.map(m=>m.v));
  const cabeza=`<div class="socio n-${c.nivel.k}"><i class="so-brillo" aria-hidden="true"></i>
    <div class="so-top"><span class="so-marca">ARAMO<small>socio</small></span><span class="so-nivel">${c.nivel.e} ${c.nivel.n}</span></div>
    <div class="so-hojas"><b id="tlHojas">${hojas}</b><span>hojas 🍃</span></div>
    <div class="so-bar"><i style="--a:${c.avance.toFixed(3)}"></i></div>
     <p class="so-sig">${c.sig?`Te faltan <b>${c.falta} 🍃</b> para ${c.sig.e} ${c.sig.n}`:'¡Llegaste al nivel más alto! 👑'}</p>
     <div class="so-pie"><span>${esc(perfilNombre())}</span><span>Socio desde ${esc(mesTxt(desde))}</span></div></div>
  ${L.activa&&L.dobles?'<div class="dobles">🔥 <b>Hojas dobles</b> · cada pedido vale el doble</div>':''}
  ${c.pendientes?`<p class="en-camino">🍃 +${c.pendientes} hojas en camino · se suman cuando recibás tu pedido</p>`:''}`;
  const premios=L.activa&&L.premios.length?`<p class="grupo-h">Tus premios <small>1 🍃 por cada ${$c(L.porHoja)}</small></p><div class="premios">${L.premios.map(p=>{const ok=c.saldo>=+p.hojas,usar=C.premio===p.k;return `<div class="prem${ok?' ok':''}${usar?' usar':''}"><span class="pr-e">🎁</span><span class="t"><b>${esc(p.n)}</b><small>${ok?(usar?'✓ Se descuenta en tu próximo pedido':'¡Ya lo podés canjear!'):`Te faltan ${+p.hojas-c.saldo} 🍃`}</small><span class="pr-bar"><i style="--a:${Math.min(1,c.saldo/+p.hojas).toFixed(3)}"></i></span></span><span class="pr-h">${+p.hojas}<small>🍃</small></span>${ok&&!usar?`<button type="button" class="btn" data-act="premio-usar" data-k="${esc(p.k)}">Usar</button>`:''}</div>`;}).join('')}</div>`:'';
  const consumo=`<details class="ca-fe-consumo"${_consumoAbierto?' open':''}><summary><b>Tu consumo</b><small>lo comprado y los kilos</small></summary>
  <div class="stats"><div><b>${$c(c.gastado)}</b><span>Comprado</span></div><div><b>${c.pedidos}</b><span>${c.pedidos===1?'Pedido':'Pedidos'}</span></div><div><b>${c.kilos?kg(c.kilos)+' kg':'—'}</b><span>De frescura</span></div>${c.ahorro?`<div><b>${$c(c.ahorro)}</b><span>Ahorrado</span></div>`:''}</div>
  <p class="grupo-h">Por mes <small>últimos 6 meses</small></p>
  <div class="grafico">${meses.map((m,i)=>`<div class="gb${i===5?' hoy':''}"><em>${m.v?$c(m.v).replace('₡',''):''}</em><i style="--h:${(m.v/max).toFixed(3)};--d:${i}"></i><small>${esc(m.n)}</small></div>`).join('')}</div>
  ${c.top.length?`<p class="grupo-h">Lo que más llevás</p><div class="top">${c.top.slice(0,4).sort(porNombre).map((t,i)=>`<div class="tp" style="--i:${i}"><span class="tp-f">${foto(t.k,t.e)}</span><b>${esc(t.n)}</b><small>${t.veces} ${t.veces===1?'vez':'veces'}</small></div>`).join('')}</div>`:''}</details>`;
  return{c,cabeza,premios,consumo};
}
function abrirProd(k){
  track('product_view',{k,nombre:prod(k)?.n||k});
  const p=prod(k);if(!p)return;
  k=claveEnCesta(k);
  const c=C.cesta[k];if(p.agotado&&!c){toast(p.n+' está agotado hoy');return;}
  const u=esLibre(p,c?.u)?c.u:unidadDe(p,c?.u),paso=pasoU(conUnidad(p,u),u);abrirHoja({tipo:'prod',k,u,q:c?limpiaQ(c.q,u)||paso:paso,mad:c?.mad||'',nota:c?.nota||''});
}
const numTxt=q=>+q>0?String(+(+q).toFixed(2)).replace('.',','):'';
function convTxt(p,u,q){
  if(p.libre)return '';
  const us=unidadesDe(p);
  if(us.length<2||!(q>0))return p.u==='kg'?'Se cobra lo que pese de verdad':'';
  const otra=us.find(x=>x!==u),v=deBase(p,aBase(p,q,u),otra);
  return `≈ ${qtxt(v,otra)}`+(p.u==='kg'?' · se cobra lo que pese':' · se cobra por unidad');
}
function refrescarProd(){
  if(H?.tipo!=='prod')return;
  const p=conUnidad(prod(H.k),H.u),u=unidadDe(p,H.u),q=limpiaQ(H.q,u),en=!!C.cesta[H.k],b=$('tlHOk');
  const un=$('tlHU');if(un)un.textContent=fu(u,q||1);
  const cv=$('tlHConv');if(cv)cv.textContent=convTxt(p,u,q);
  if(b){b.disabled=!q;b.textContent=q?`${en?'Listo':'Agregar'}${+p.p>0?' · '+$c(N.redondear5(aBase(p,q,u)*p.p)):''}`:'Escribí cuánto querés';}
}

// ══════════════ Sellar ══════════════
const estados={};
misPedidos().forEach(o=>{estados[o.id]=o.estado+'|'+(N.faseDe?.(o)||'')+'|'+o.sucursal;});
// Un solo envío a la vez: con dos toques seguidos en «Enviar pedido» salía un segundo pedido vacío (la canasta ya se había vaciado)
let _enviando=false;
async function hacerPedido(){if(_enviando)return;_enviando=true;try{await hacerPedidoYa();}finally{_enviando=false;}}
async function hacerPedidoYa(){
  // Ya hay un pedido abierto en esta tienda: lo de la canasta se suma a ese pedido (mismo Uber, no se cobra otro envío)
  const ya=!C.cambio&&!C.aparte&&cambiableActivo(C.retiro.suc);
  if(ya){await unirAlPedido(ya);return;}
  const falta=faltaAlgo();if(falta){avisarFalta(falta);return;}
  if(!metodosPago().some(([k])=>k===C.pago.metodo))C.pago.metodo='sinpe';
  const s=suc(C.retiro.suc),h=horaRetiro(),pr=premioSel(),L=N.lealtad();
  if(s&&h&&T().capacidadPorHora){const hay=await N.cupoHorario?.(s.k,h,+T().capacidadPorHora);if(hay===false){toast('Esa hora ya se llenó. Elegí otra.');ir('entrega');return;}}
  const items=cestaItems().filter(x=>!x.p.agotado);
  if(!items.length){toast('Tu canasta está vacía');return;}
  const ee=esEnvio()&&C.retiro.ubi?envioEstimado(s,C.retiro.ubi):null;
  // costo = lo que paga el cliente (suma en el total); uberEst = lo que se estima que cuesta el Uber; tienda = lo que pone ARAMO
  const envio=ee?{...C.retiro.ubi,senas:(C.retiro.senas||'').trim(),costo:ee.costo,uberEst:ee.uber,tienda:ee.tienda,pct:ee.pct,km:ee.km==null?null:+(+ee.km).toFixed(2),estimado:true,rango:N.rangoEnvio(ee,cestaTotal())}:null;
  const itemData=items.map(itemDe);
  const wa=C.wa&&!C.wa.cambio?C.wa:null;   // lista pegada de WhatsApp: el pedido lleva el texto para consultarlo
  // Igual que la nube: cuentan todos los pedidos de hoy, también los cancelados (menos los que la nube nunca recibió)
  const pedidosHoy=misPedidos().filter(o=>!o.borrado&&!o.rechazoNube&&fechaClave(new Date(o.created||0))===fechaClave()).length;
  if(pedidosHoy>=5){toast('Ya llegaste al máximo de 5 pedidos por día.');return;}
  // Promos (feria-promos.js): regalo del primer pedido, premio de la raspadita y lo que hay que reponer. Si el envío
  // va gratis, alPedir lo deja en ₡0 (ARAMO pone todo el Uber).
  const pp=window.FeriaPromos?.alPedir?.(envio)||null;
  const o=N.crear({
    ...(pp?.promos?.length?{promos:pp.promos}:{}),...(pp?.reponer?.length?{reponer:pp.reponer}:{}),
    ...(wa?{origen:'whatsapp',textoOriginal:textoParaPedido(wa.texto)}:{}),
    id:N.nuevoId(),ref:N.nuevoRef(),pin:N.nuevoPin(),estado:'nuevo',sucursal:s.k,
    cliente:{nombre:C.perfil.nombre.trim(),tel:telDig(C.perfil.tel),correo:C.perfil.correo||N.authEstado?.().email||''},
    retiro:{modo:C.retiro.modo,at:h.toISOString(),entrega:C.retiro.entrega,carro:C.retiro.entrega==='carro',placa:C.retiro.entrega==='carro'?C.retiro.placa.trim():'',envio},
    pago:{metodo:C.pago.metodo,conCuanto:C.pago.metodo==='efectivo'?+C.pago.conCuanto||0:0,estado:'pendiente'},
    factura:C.factura.quiere?{tipo:C.factura.tipo||'fisica',cedula:cedulaDig(C.factura.cedula),nombre:String(C.factura.nombre||'').trim().slice(0,80),correo:C.factura.correo.trim()}:null,
    ...(aceptado()?{consentimiento:aceptado()}:{}),
    sust:C.sust,nota:C.nota.trim(),
    items:itemData,
    premio:pr?{k:pr.k,n:pr.n,hojas:+pr.hojas,valor:+pr.valor}:null,hojasX:L.activa&&L.dobles?2:1,
    totalEst:totalPagar(),canal:N.modo(),
    marketing:{source:REF_FROM?'referral':'direct',referrer:REF_FROM||'',refCode:REF_CODE,...(window.FeriaPromos?.origen?.()?{origen:window.FeriaPromos.origen()}:{})},
  });
  if(REF_FROM)track('referral_order',{ref:REF_FROM,sucursal:s.k,total:+totalPagar()||0});
  if(!C.perfil.desde)C.perfil.desde=o.created;
  C.mis=[o.id,...C.mis.filter(x=>x!==o.id)];C.cesta={};C.nota='';C.premio=null;C.paso='armar';C.aparte=false;guardar();
  try{navigator.storage?.persist?.();}catch{} // que el navegador no borre solo el perfil y los pedidos
  estados[o.id]=o.estado;
  const enviado=await N.esperarEnvio(o.id);
  // La nube no lo aceptó (5 pedidos hoy, tienda cerrada, cantidad no válida…): la canasta vuelve y se dice por qué
  const rz=N.rechazo?.(o.id);
  if(rz){C.cesta=cestaDeItems(o.items).cesta;C.wa=wa;C.paso='canasta';guardar();toast('La tienda no recibió el pedido: '+rz);buzz([60,40,60]);render();return;}
  if(enviado)fiesta(o.items.map(i=>i.e));sellado(o.ref,enviado?'¡Pedido enviado!':'Pedido guardado en este teléfono',enviado);buzz([30,40,30]);toast(enviado?'✅ Pedido '+o.ref+' enviado a ARAMO · la tienda ya lo recibió':'⏳ Pedido '+o.ref+' guardado · sincronizando con la tienda');
  ver(o.id);
}
function msgTienda(o){
  const s=suc(o.sucursal),M=N.PAGOS[o.pago.metodo];
  const enlaceTienda=N.modo()==='nube'?N.enlace('APP.html','encargo',{id:o.id,ref:o.ref,pin:o.pin}):N.enlace('APP.html','encargo',o);
  return [
    `🧺 *Pedido de La Feria · ${o.ref}*`,
    `👤 ${o.cliente.nombre} · ${fmtTel(o.cliente.tel)}`,
    `📍 ${s?.n||''} (${s?.zona||''}) · ${o.retiro.modo==='asap'?'lo antes posible, ':''}${cuandoDe(o)} · ${entregaTxt(o.retiro)}`,
    o.retiro.envio?`🗺️ Entregar en: ${mapaUrl(o.retiro.envio)}${o.retiro.envio.senas?' · '+o.retiro.envio.senas:''}`:'',
    `${M?.e||'💳'} ${M?.n||''}${o.pago.conCuanto?' · paga con '+$c(o.pago.conCuanto):''}`,
    '',
    ...o.items.map(i=>`• ${i.pide?qtxt(i.pide.q,i.pide.u)+' (≈ '+qtxt(i.q,i.u)+')':qtxt(i.q,i.u)} ${i.n}${i.mad?' · '+(MAD[i.mad]||'').toLowerCase():''}${i.nota?' · '+i.nota:''}`),
    '',
    o.premio?`🎁 Premio con hojas: −${$c(o.premio.valor)} (${o.premio.hojas} 🍃)`:'',
    `Total aproximado: ${$c(N.totalDe(o))} (la tienda pesa y te confirma el total)`,
    `Si algo no hay: ${SUST[o.sust]?.n.toLowerCase()}`,
    o.nota?`📝 ${o.nota}`:'',
    '',
    `Abrir en Pedidos 👉 ${enlaceTienda}`,
  ].filter((l,i,a)=>l!==''||a[i-1]!=='').join('\n');
}
// window.open con 'noopener' SIEMPRE devuelve null: antes eso hacía que La Feria también se fuera al link (WhatsApp, mapa)
function abrir(url){const w=window.open(url,'_blank');if(w){try{w.opener=null;}catch{}}else location.href=url;}

// ══════════════ Avisos en vivo ══════════════
// En un equipo de la tienda el Taller no suena ni manda notificaciones: ahí solo avisa el
// Mostrador cuando llega un pedido nuevo. Al cliente sí le suena cuando su canasta está lista.
const silencio=()=>!MINI&&!!LS.get('aramo_local',null);
// La tienda volvió a avisar que falta la respuesta (o.reaviso={at,n}): suena otra vez y se vuelve a abrir la hoja de la cotización.
// Cada aviso sale UNA vez (se recuerda en el teléfono) y uno viejo, de hace más de 3 minutos, no salta al abrir la página.
const reavVistos=new Set(LS.get('cn_reav_vistos',[])),reavPrimera={};
function reavisar(o,callado,aviso,url){
  const at=o.reaviso?.at||'',primera=!reavPrimera[o.id];reavPrimera[o.id]=1;
  if(!at)return;
  const k=o.id+'|'+at;if(reavVistos.has(k))return;
  reavVistos.add(k);LS.set('cn_reav_vistos',[...reavVistos].slice(-40));
  if(primera&&Date.now()-Date.parse(at)>3*6e4)return;
  if(o.estado==='cancelado'||N.faseDe?.(o)!=='confirmacion')return;
  toast('🧾 La tienda espera tu respuesta del pedido '+o.ref);if(!callado){buzz([90,60,90]);campana();}
  aviso.mostrar('🧾 Falta tu respuesta · pedido '+o.ref,'La tienda ya pesó tu pedido. Decile si te parece el total: '+$c(N.totalDe(o))+'.',{tag:'pedido-'+o.id,url,fijo:true});
  cotVistas.delete(cotKey(o));LS.set('cn_cot_vistas',[...cotVistas].slice(-40));
}
function vigilar(){
  const callado=silencio(),aviso=callado?{mostrar(){}}:N.avisos,url=location.href.split('#')[0];
  misPedidos().forEach(o=>{
    const f=N.faseDe?.(o)||'',actual=o.estado+'|'+f+'|'+o.sucursal,antes=estados[o.id];estados[o.id]=actual;
    if(!antes||antes===actual){reavisar(o,callado,aviso,url);return;}
    if(o.reaviso?.at){reavPrimera[o.id]=1;reavVistos.add(o.id+'|'+o.reaviso.at);LS.set('cn_reav_vistos',[...reavVistos].slice(-40));}   // cambió de estado: el aviso normal ya sale abajo
    const [eA,fA,sA]=antes.split('|'),nom=nombreSuc(suc(o.sucursal));
    if(o.estado==='cancelado'&&eA!=='cancelado'){
      if(o.rechazo?.por==='cliente')return; // lo hizo este mismo cliente: ya tiene su pantalla de gracias
      const por=o.rechazo?.por==='tienda';
      toast(por?'✖️ La tienda no pudo hacer tu pedido '+o.ref+(o.motivo?': '+o.motivo:''):'El pedido '+o.ref+' fue cancelado');
      if(!callado)buzz([90,60,90]);
      if(por)aviso.mostrar('✖️ La tienda no pudo hacer tu pedido '+o.ref,o.motivo||'Abrí La Feria para ver el motivo.',{tag:'pedido-'+o.id,url});
    }
    else if(sA&&sA!==o.sucursal){
      toast('🔀 Tu pedido '+o.ref+' pasó a '+nom);
      aviso.mostrar('🔀 Tu pedido pasó a '+nom,'Pedido '+o.ref+' · ahí te lo van a preparar.',{tag:'pedido-'+o.id,url});
    }
    else if(f==='confirmacion'&&fA!=='confirmacion'){toast('🧾 Revisá el total de tu pedido '+o.ref);if(!callado){buzz([90,60,90]);campana();}aviso.mostrar('🧾 Confirmá tu pedido '+o.ref,'La tienda ya lo pesó. Decile si te parece el total: '+$c(N.totalDe(o))+'.',{tag:'pedido-'+o.id,url,fijo:true});}
    else if(o.estado==='listo'&&eA!=='listo'){toast('✅ ¡Tu pedido '+o.ref+' está listo!');if(!callado){buzz([90,60,90,60,160]);campana();}aviso.mostrar('✅ Tu pedido '+o.ref+' está listo',o.retiro.envio?'Va en camino con Uber a tu ubicación.':'Te espera en '+(suc(o.sucursal)?.n||'ARAMO')+'. Total '+$c(N.totalDe(o))+'.',{tag:'pedido-'+o.id,url});}
    else if(eA==='nuevo'&&o.estado==='alistando'){toast('✅ La tienda recibió tu pedido '+o.ref);if(!callado)buzz([60,40,60]);aviso.mostrar('✅ La tienda recibió tu pedido '+o.ref,'Ya lo están revisando y pesando.',{tag:'pedido-'+o.id,url});}
    else if(o.estado==='entregado'){const h=N.hojasDe(o);toast(h?`🛍️ ¡Entregada! Ganaste ${h} 🍃`:'🛍️ ¡Entregada! Gracias');if(h)fiesta(['🍃','🍃','🌿']);}
  });
  revisarCotizacion();
}
// ══════════════ Cotización pendiente: lo primero que ve el cliente ══════════════
// Al abrir La Feria con una cotización de la tienda sin responder, sale primero esa pantalla: total nuevo,
// qué cambió, y dos botones grandes (Confirmar / Rechazar). Rechazar deja el pedido cancelado por el cliente.
const COT={id:null,modo:'ver',motivo:'',ref:'',total:0};
// La pantalla de confirmar o rechazar sale UNA sola vez por cotización: se recuerda en el teléfono (aunque se recargue la página).
// Solo vuelve a salir si hay una cotización NUEVA (por ejemplo después de cambiar el pedido). Mientras no se responda, la pregunta sigue en "Mi pedido".
const cotVistas=new Set(LS.get('cn_cot_vistas',[]));
const cotKey=o=>o.id+'|'+(o.cotizacion?.at||'');
const cotVista=o=>cotVistas.has(cotKey(o));
function marcarCot(o){if(!o)return;cotVistas.add(cotKey(o));LS.set('cn_cot_vistas',[...cotVistas].slice(-40));}
window.addEventListener('pagehide',()=>{if(COT.id&&$('tlCot')&&COT.modo!=='gracias')marcarCot(N.get(COT.id));});
// La plantilla del pedido semanal: solo lo que se pidió, quién y a dónde. Antes se copiaba el pedido entero, así que cada
// semana salía como «Entregado», con la cotización, los pesos, el premio y la confirmación del pedido viejo.
function plantillaSemanal(o){
  const r=o.retiro||{},e=r.envio;
  return{sucursal:o.sucursal,cliente:{...o.cliente},estado:'nuevo',log:[],hojasX:1,sust:o.sust,nota:o.nota||'',factura:o.factura||null,consentimiento:o.consentimiento,
    retiro:{modo:r.modo,at:r.at,entrega:r.entrega,carro:!!r.carro,placa:r.placa||'',envio:e?{lat:e.lat,lng:e.lng,acc:e.acc,senas:e.senas||'',costo:+e.costo||0,uberEst:+e.uberEst||+e.costoUber||0,tienda:+e.tienda||0,pct:e.pct,km:e.km,estimado:true}:null},
    pago:{metodo:o.pago?.metodo||'sinpe',conCuanto:0,estado:'pendiente'},
    items:(o.items||[]).filter(i=>i.estado!=='nohay').map(i=>({k:i.k,n:i.n,e:i.e,u:i.u,q:+i.q,p:+i.p,cabys:i.cabys||'',...(i.pide?{pide:i.pide}:{}),mad:i.mad||'',nota:i.nota||''}))};
}
// Si la nube no aceptó la respuesta del cliente: se vuelve a lo que dice la nube y se avisa (nada de WhatsApp: todo es dentro de la app)
async function respuestaRechazada(id){const m=N.rechazo?.(id)||N.ultimoError;await N.restaurarDeNube?.(id);toast(m||'No pudimos avisarle a la tienda. Probá de nuevo en un momento.');render();}
// La copia del teléfono queda con una versión más nueva que la de la nube, así que releer el pedido no basta para saber si la
// nube dijo que no: se pregunta directo por su «no» (N.rechazo).
const noAceptada=id=>!!N.rechazo?.(id);
const MOTIVOS_COT=['Es más caro de lo que pensé','Ya no lo necesito','Cambió mucho mi pedido'];
const pendienteCot=()=>misPedidos().find(o=>o.estado!=='cancelado'&&N.faseDe?.(o)==='confirmacion'&&!cotVista(o))||null;
function quitarCot(){$('tlCot')?.remove();document.body.classList.remove('cot-abierta');}
function revisarCotizacion(){
  if(MINI)return;
  if(COT.modo==='gracias'&&$('tlCot')){pintarCot(null);return;}
  const o=pendienteCot();
  if(!o){quitarCot();COT.id=null;COT.modo='ver';return;}
  if(COT.id!==o.id){COT.id=o.id;COT.modo='ver';COT.motivo='';}
  pintarCot(o);
}
function pintarCot(o){
  let el=$('tlCot');
  if(!el){el=document.createElement('div');el.id='tlCot';el.className='cot-ov';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');el.setAttribute('aria-label','Cotización de tu pedido');document.body.appendChild(el);document.body.classList.add('cot-abierta');}
  let h='';
  if(COT.modo==='gracias'){
    h=`<div class="cot-in cot-gracias"><span class="cot-ico" aria-hidden="true">🙏</span><h2>Gracias por avisarnos</h2><p>Rechazaste la cotización del pedido <b>${esc(COT.ref)}</b> (${$c(COT.total)}). Quedó anotado y la tienda ya lo sabe.</p><p>Cuando quieras volver a pedir, aquí estamos.</p><button type="button" class="cot-b ok" data-act="cot-cerrar">🏠 Volver a la tienda</button></div>`;
  }else if(COT.modo==='rechazar'&&o){
    h=`<div class="cot-in"><p class="cot-kick">Pedido ${esc(o.ref)}</p><h2>¿Por qué lo rechazás?</h2><p class="cot-sub">Es opcional, pero nos ayuda a mejorar.</p>
      <div class="cot-motivos">${MOTIVOS_COT.map(m=>`<button type="button" class="cot-chip${COT.motivo===m?' on':''}" data-act="cot-motivo" data-v="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      <div class="cot-bot"><button type="button" class="cot-b no" data-act="cot-rechazar-ok" data-id="${o.id}">✖ Sí, rechazar el pedido</button><button type="button" class="cot-b ghost" data-act="cot-volver">‹ Volver a la cotización</button></div></div>`;
  }else if(o){
    h=`<div class="cot-in"><p class="cot-kick">Pedido ${esc(o.ref)} · ${esc(nombreSuc(suc(o.sucursal)))}</p><h2>Revisá tu cotización</h2><p class="cot-sub">Ya pesamos tu pedido. ¿Te parece el total?</p>
      ${cotizacionInner(o)}${cotBotones(o)}<button type="button" class="link cot-luego" data-act="cot-luego" data-id="${o.id}">Ver mi pedido primero</button></div>`;
  }
  const sc=el.scrollTop;el.innerHTML=h;el.scrollTop=sc;
}
async function rechazarCotizacion(id,motivo){
  const o0=N.get(id);if(!o0||N.faseDe?.(o0)!=='confirmacion')return;
  const total=N.totalDe(o0),ref=o0.ref,m=String(motivo||'').trim();
  await N.cambiar(id,x=>{
    if(N.faseDe?.(x)!=='confirmacion')return;
    x.estado='cancelado';x.motivo='Lo rechazó el cliente'+(m?': '+m:'');
    x.rechazo={por:'cliente',at:new Date().toISOString(),motivo:m,total};
    x._ev={tipo:'cot-no',monto:total};
  },'cliente','Rechazó la cotización'+(m?' · '+m:''));
  if(N.modo()==='nube'&&N.refrescarPedido)await N.refrescarPedido(id);
  const x=N.get(id);
  if(x?.estado==='cancelado'&&!noAceptada(id)){COT.modo='gracias';COT.ref=ref;COT.total=total;marcarCot(o0);pintarCot(null);render();}
  else{await respuestaRechazada(id);revisarCotizacion();}
}
async function marcarRecibido(ok){
  const o=pedidoVisto();if(!o||o.estado!=='listo')return;
  const total=N.totalDe(o);
  await N.cambiar(o.id,x=>{x.recibidoCliente={ok,at:new Date().toISOString()};x._ev={tipo:ok?'recibido-ok':'recibido-no',monto:total};},'cliente',ok?'El cliente dice que ya lo recibió':'El cliente dice que NO lo recibió');
  if(N.modo()==='nube'&&N.refrescarPedido)await N.refrescarPedido(o.id);
  const y=N.get(o.id);
  if(y?.recibidoCliente&&y.recibidoCliente.ok===ok&&!noAceptada(o.id)){toast(ok?'✅ ¡Gracias! Anotamos que lo recibiste':'Avisamos a la tienda: te van a escribir enseguida');buzz(ok?[30,40,30]:[60,40,60]);if(ok)fiesta(['🍃','✨','🌿']);render();}
  else await respuestaRechazada(o.id);
}
function campana(){
  try{
    const a=new (window.AudioContext||window.webkitAudioContext)();
    [880,1175,1568].forEach((f,i)=>{const o=a.createOscillator(),g=a.createGain();o.frequency.value=f;o.connect(g);g.connect(a.destination);const t=a.currentTime+i*.14;g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(.18,t+.02);g.gain.exponentialRampToValueAtTime(.0001,t+.35);o.start(t);o.stop(t+.4);});
  }catch{}
}

// ══════════════ Efectos ══════════════
let _tt=0;
function toast(m,acc){
  // Un solo sistema de avisos (aramo-ui.js). acc = {txt, fn} es el botón del aviso (Deshacer, Ver…).
  AramoUI.aviso(m,{id:'tlToast',icono:false,arriba:true,deshacer:acc?acc.fn:null,textoDeshacer:acc&&acc.txt});
}
function volar(p,desde){
  const a=desde.getBoundingClientRect();
  const s=document.createElement('span');s.className='vuelo';
  if(FOTOS[p.k]){s.classList.add('con-foto');s.innerHTML=foto(p.k,p.e);}else s.textContent=p.e;
  s.style.left=(a.left+a.width/2-14)+'px';s.style.top=(a.top+a.height/2-14)+'px';
  document.body.appendChild(s);
  requestAnimationFrame(()=>{
    const b=$('tlTk')?.getBoundingClientRect()||{left:24,top:innerHeight-66,width:40,height:40};
    const y=Math.min(b.top+b.height/2,innerHeight-46);
    s.style.transform=`translate(${b.left+b.width/2-(a.left+a.width/2)}px,${y-(a.top+a.height/2)}px) scale(.45)`;s.style.opacity='.25';
  });
  setTimeout(()=>{s.remove();const i=$('tlTk');if(i){i.classList.remove('bump');void i.offsetWidth;i.classList.add('bump');}},740);
}
function fiesta(emos){
  if(MINI)return;
  const f=document.createElement('div');f.className='fiesta';
  const set=emos?.length?emos:['🍅','🥑','🍌','🥕'];
  for(let i=0;i<24;i++){const s=document.createElement('span');s.textContent=set[i%set.length];s.style.left=Math.random()*100+'%';s.style.animationDelay=(Math.random()*.6)+'s';s.style.fontSize=(20+Math.random()*16)+'px';f.appendChild(s);}
  document.body.appendChild(f);setTimeout(()=>f.remove(),2600);
}
function sellado(ref,tit,ok=true){
  if(MINI)return;
  const f=document.createElement('div');f.className='sellado';f.setAttribute('aria-hidden','true');
  f.innerHTML=`<div class="${ok?'ok-c':'wait-c'}">${ok?'<svg viewBox="0 0 52 52"><path d="M14 27l8 8 16-17"/></svg>':'<span>…</span>'}</div><b>${esc(tit||'¡Pedido enviado!')}</b><small>Pedido ${esc(ref)}</small>`;
  document.body.appendChild(f);setTimeout(()=>f.remove(),2400);
}
async function copiar(v){
  try{await navigator.clipboard.writeText(v);}catch{const t=document.createElement('textarea');t.value=v;document.body.appendChild(t);t.select();try{document.execCommand('copy');}catch{}t.remove();}
  toast('Copiado: '+v);buzz(10);
}

// ══════════════ Eventos ══════════════
let _qt=0;
function marcarBusqueda(){const v=!!C.q,x=$('tlLimpiar');if(x)x.hidden=!v;}
function limpiarBusqueda(){C.q='';C.parse=null;const q=$('tlQ');if(q)q.value='';marcarBusqueda();const el=$('tlParse');if(el)el.innerHTML='';pintarGrid();}
function ligar(){
  const f=$('tlAsk'),q=$('tlQ');
  if(f&&q){
    const buscar=()=>{C.q=q.value;marcarBusqueda();const L=pareceLista(C.q)?listaParaRevisar(C.q):null;C.parse=L&&L.some(x=>x.p)?L:null;if(C.q.trim()&&!cat().some(p=>norm(p.n).includes(norm(C.q))))track('search_empty',{q:C.q.trim().slice(0,80)});$('tlParse').innerHTML=parseHtml();pintarGrid();};
    f.addEventListener('submit',e=>{e.preventDefault();clearTimeout(_qt);buscar();q.blur();});
    q.addEventListener('paste',e=>{const t=e.clipboardData?.getData('text')||'';if(!/\n/.test(t.trim()))return;e.preventDefault();q.value=limpiarPegado(t);clearTimeout(_qt);buscar();});
    q.addEventListener('input',()=>{C.q=q.value;marcarBusqueda();clearTimeout(_qt);_qt=setTimeout(buscar,240);});
  }
  const on=(id,fn)=>{const el=$(id);if(el)el.addEventListener('input',()=>fn(el.value));};
  on('tlDatosNom',v=>{C.perfil.nombre=v;guardar();});
  on('tlDatosTel',v=>{C.perfil.tel=v;guardar();});
  on('tlDatosCorreo',v=>{C.perfil.correo=v;C.factura.correo=v;guardar();});
  on('tlNota',v=>{C.nota=v;guardar();});
  on('tlSenas',v=>{C.retiro.senas=v;guardar();});
  on('tlPlaca',v=>{C.retiro.placa=v;guardar();});
  on('tlCedula',v=>{C.factura.cedula=v;guardar();pintarBar();});
  on('tlFacNom',v=>{C.factura.nombre=v;guardar();pintarBar();});
  on('tlCorreo',v=>{C.factura.correo=v;guardar();pintarBar();});
  const fi=$('tlFacturaOn');if(fi)fi.addEventListener('change',e=>{C.factura.quiere=e.target.checked;guardar();render();});
  const cm=$('tlMesa').querySelector('.ca-fe-consumo');if(cm)cm.addEventListener('toggle',()=>{_consumoAbierto=cm.open;});   // «Tu consumo» en «Mi perfil»
  const info=$('tlInfoPedido');if(info)info.addEventListener('toggle',()=>{C.infoOpen=info.open;guardar();});
  on('tlUbiLink',v=>{const c=leerCoords(v);if(c){C.retiro.ubi=c;guardar();toast('📍 Ubicación lista');C.pulso=true;render();}else if(v.length>12)toast('Ese link no trae la ubicación; usá el botón 📍');});
}
const ACT={
  tile(el){abrirProd(el.dataset.k);},
  mas(el){const x=linea(el.dataset.k);if(!x)return;setQ(x.k,x.q+pasoU(x.p,x.u));C.toque=x.k;buzz(6);render();},
  // al llegar a cero se quita (con Deshacer); en "Tu canasta" la fila se va deslizando
  menos(el){
    const k=el.dataset.k,p=conUnidad(prod(k),C.cesta[k]?.u);if(!p)return;
    const x=linea(k),q=x?+(x.q-pasoU(p,x.u)).toFixed(2):0;
    if(q>0){setQ(k,q);C.toque=k;buzz(6);render();return;}
    const antes=C.cesta[k],pos=Object.keys(C.cesta).indexOf(k),fila=el.closest('.linea');
    const quitar=()=>{setQ(k,0);render();toast(`${p.e} ${p.n} quitado`,{txt:'Deshacer',fn:()=>{const L=Object.entries(C.cesta);L.splice(Math.max(0,pos),0,[k,antes]);C.cesta=Object.fromEntries(L);guardar();C.toque=k;render();}});};
    buzz(10);
    if(fila&&!MINI){fila.classList.add('sale');setTimeout(quitar,230);}else quitar();
  },
  // empezar de cero: vacía la canasta y vuelve al inicio (con Deshacer)
  reiniciar(){
    if(!cestaN())return;
    const antes={cesta:JSON.parse(JSON.stringify(C.cesta)),nota:C.nota,paso:C.paso,wa:C.wa};
    C.cesta={};C.nota='';C.parse=null;C.q='';guardar();buzz([20,30,20]);
    ir('armar');
    toast('🧺 Empezamos de cero',{txt:'Deshacer',fn:()=>{C.cesta=antes.cesta;C.nota=antes.nota;C.wa=antes.wa;guardar();ir(antes.paso==='armar'||antes.paso==='cat'?antes.paso:'canasta');}});
  },
  'wa-pegar'(){abrirWA();},
  info(el){abrirProd(el.dataset.k);},
  // un cuadro de La Feria abre su categoría (← de la banda vuelve al Inicio)
  pasillo(el){
    C.pasillo=el.dataset.k;C.animGrid=true;
    ir('cat');
  },
  cat(el){ACT.pasillo({dataset:{k:el.dataset.c}});},
  recetas(){C.pasillo='recetas';C.animGrid=true;limpiarBusqueda();ir('cat');},
  receta(el){abrirHoja({tipo:'receta',k:el.dataset.k,personas:C.personas,off:new Set()});},
  'mas-recetas'(){C.verRecetas=!C.verRecetas;render();},
  'rec-cat'(el){C.recCat=el.dataset.k;C.verRecetas=false;render();},
  sumar(el){abrirProd(el.dataset.k);},
  avisame(){N.avisos.pedir().then(async r=>{const push=r==='granted'?await N.avisos.push?.():false;toast(r==='granted'?(push?'🔔 Listo: te avisamos aunque cerrés la app':'🔔 Avisos activados en este teléfono'):'Tu navegador no permitió avisos; revisá el pedido desde la app');render();});},
  'limpiar-q'(){limpiarBusqueda();$('tlQ')?.focus();},
  ir(el){ir(el.dataset.p);},
  // de Inicio o de una categoría a Tu canasta (si no hay nada, avisa)
  siguiente(){
    if(C.cambio){ir('cambio');return;}
    const f=faltaArmar();
    if(f){avisarFalta(f);return;}
    ir('canasta');
  },
  // Entrega y Tus datos: "Listo" revisa lo suyo y vuelve a Tu canasta (si falta algo, lo marca sin salir)
  'listo-entrega'(){const f=faltaRetiro();if(f&&f.p==='entrega'){marcarCampo(f);return;}ir('canasta');},
  'listo-datos'(){const f=faltaDatos()||faltaPago();if(f){marcarCampo(f);return;}ir('canasta');},
  tema(){const t=temaActual()==='dark'?'light':'dark';document.documentElement.dataset.theme=t;try{localStorage.setItem('cn_theme',t);}catch{}pintarTema();if(C.paso==='perfil')render();else pintarBit();},
  // la barra de abajo
  nav(el){
    const v=el.dataset.v,p=v==='mis'?'mis':v==='perfil'?'perfil':'armar';
    if(p==='armar'){C.q='';C.parse=null;}
    if(C.paso===p&&!C.actual){if(p==='armar')render(true);arriba();return;}
    ir(p);
  },
  personas(el){C.personas=Math.min(8,Math.max(1,(+C.personas||4)+(+el.dataset.v)));guardar();buzz(5);render();},
  cuenta(el){abrirCuenta(el.dataset.v);},
  'clave-ver'(el){const i=$('tlPPass');if(!i)return;const ver=i.type==='password';i.type=ver?'text':'password';el.textContent=ver?'Ocultar':'Ver';el.setAttribute('aria-pressed',String(ver));i.focus();},
  ver(el){ver(el.dataset.id);},
  nuevo(){C.q='';C.parse=null;ir('armar');},
  repetir(el){
    const o=N.get(el.dataset.id);if(!o)return;let n=0;
    o.items.forEach(i=>{const p=prod(i.k);if(p&&!p.agotado&&i.estado!=='nohay'){const ul=unidadLibreDe(i.k);C.cesta[i.k]={q:i.pide?i.pide.q:i.q,...(ul?{u:ul}:i.pide?{u:i.pide.u}:{}),mad:i.mad||'',nota:i.nota||''};n++;}});
    guardar();C.pulso=true;
    // Exprés: si ya sabemos entrega y pago, va directo a revisar y sellar
    ir('canasta');
  },
  'parse-t'(el){const x=C.parse[+el.dataset.i];if(x.p&&!x.p.agotado)x.on=!x.on;$('tlParse').innerHTML=parseHtml();},
  'parse-ed'(el){const i=+el.dataset.i;C.parse.forEach((x,j)=>{x.edit=j===i?!x.edit:false;});pintarParse();buzz(5);},
  // cambiar la unidad deja el mismo número: «30 kilos» → «30 unidades»
  'parse-u'(el){const x=C.parse[+el.dataset.i],a=el.dataset.v;if(a===(x.u||x.p.u))return;parsePoner(+el.dataset.i,x.q,a);pintarParse();buzz(5);},
  'parse-mas'(el){const x=C.parse[+el.dataset.i],u=x.u||x.p.u;parsePoner(+el.dataset.i,x.q+pasoU(conUnidad(x.p,u),u));pintarParse();buzz(5);},
  'parse-menos'(el){const x=C.parse[+el.dataset.i],u=x.u||x.p.u,s=pasoU(conUnidad(x.p,u),u);if(x.q-s>=s-1e-9)parsePoner(+el.dataset.i,x.q-s);pintarParse();buzz(5);},
  'parse-no'(){limpiarBusqueda();},
  'parse-ok'(){
    const ok=C.parse.filter(x=>x.p&&x.on);
    ok.forEach(x=>sumarEn(x.p.k,x.q,x.u||x.p.u));
    guardar();C.parse=null;C.q='';C.pulso=true;
    fiesta(ok.map(x=>x.p.e));render();
  },
  sust(el){C.sust=el.dataset.k;guardar();render();},
  suc(el){C.retiro.suc=el.dataset.k;_cat=null;guardar();C.pulso=true;render();},
  cuando(el){C.retiro.modo=el.dataset.v;asegurarRetiro();guardar();C.pulso=true;render();},
  dia(el){C.retiro.dia=+el.dataset.d;C.retiro.hora=null;asegurarRetiro();guardar();render();},
  hora(el){C.retiro.hora=el.dataset.h;guardar();C.pulso=true;render();},
  entrega(el){C.retiro.entrega=el.dataset.v;C.retiro.carro=false;guardar();C.pulso=true;render();if(el.dataset.v==='envio'&&!C.retiro.ubi){setTimeout(()=>$('tlUbiBtn')?.scrollIntoView({block:'center',behavior:'smooth'}),80);tomarUbicacion();}},
  'ubi-gps'(){tomarUbicacion();},
  direccion(el){const d=C.direcciones.find(x=>x.id===el.dataset.id);if(!d)return;C.retiro.ubi={lat:+d.lat,lng:+d.lng,acc:null};C.retiro.senas=d.senas||'';guardar();render();},
  'guardar-direccion'(){guardarDireccionActual();},
  metodo(el){C.pago.metodo=el.dataset.k;guardar();C.pulso=true;render();},
  'fact-tipo'(el){C.factura.tipo=el.dataset.v;guardar();render();},
  con(el){C.pago.conCuanto=+el.dataset.v;guardar();render();},
  'edit-perfil'(){abrirHoja({tipo:'perfil',editar:true});setTimeout(()=>$('tlPNom')?.focus(),60);},
  pedir(){hacerPedido();},
  compartir(){compartirARAMO();},
  'wa-tienda'(){const o=pedidoVisto();abrir(N.wa(N.waDe(o?.sucursal),`Hola, sobre mi pedido ${o?.ref||''} de ARAMO: `));},
  'ya-pague'(){N.cambiar(C.actual,o=>{o.pago.estado='reportado';o.pago.reportado=new Date().toISOString();o._ev={tipo:'sinpe-reportado',monto:N.totalDe(o),metodo:(N.PAGOS[o.pago.metodo]||{}).n||''};},'cliente','El cliente avisó que pagó').then(()=>{toast('¡Gracias! La tienda lo confirma al entregarte');render();});},
  'actualizar-pedido'(){
    const o=pedidoVisto();if(!o)return;
    toast('🔄 Revisando el estado de tu pedido…');
    const refresco=N.refrescarPedido?N.refrescarPedido(o.id):N.conectar({ids:C.mis}).then(()=>N.get(o.id));
    Promise.resolve(refresco).then(()=>{
      const actualizado=N.get(o.id);
      render();
      if(actualizado?.estado==='cancelado')toast('✖️ El pedido está cancelado');
      else if(N.faseDe?.(actualizado)==='confirmacion')revisarCotizacion();
      else if(actualizado?.estado==='listo')toast('✅ ¡La tienda ya lo marcó como listo!');
      else if(actualizado?.estado==='entregado')toast('🛍️ Tu pedido ya fue entregado');
      else if(N.modo()!=='nube')toast('⏳ Esperando conexión con la tienda');
      else toast('⏳ La tienda todavía lo está alistando');
    });
  },
  'paso6'(){
    $('tlStep6')?.scrollIntoView({behavior:'smooth',block:'center'});
  },
  'link-pago'(){abrir(T().linkTarjeta);},
  instalar(){if(!_installPrompt)return;_installPrompt.prompt();_installPrompt.userChoice.finally(()=>{_installPrompt=null;window.__aramoInstallPrompt=null;render();});},
  promo(el){const p=(T().promos||[]).find(x=>x.k===el.dataset.k);if(p?.producto)abrirProd(p.producto);},
  // Cambiar un pedido ya enviado: el mismo pedido y el mismo Uber
  'cambiar-pedido'(){const o=pedidoVisto();if(o)entrarCambio(o);},
  'pedido-aparte'(){C.aparte=true;guardar();pintarMesa();},
  'pedido-unir'(){C.aparte=false;guardar();pintarMesa();},
  'unir-pedido'(el){const o=N.get(el.dataset.id);if(o)entrarCambio(o,JSON.parse(JSON.stringify(C.cesta)));},
  'cambio-salir'(){salirCambio(true);},
  'cambio-enviar'(){enviarCambios();},
  'cambio-poner'(el){const o=ordenCambio(),i=o?.items.find(x=>x.k===el.dataset.k);if(!i)return;const {cesta}=cestaDeItems([i]);Object.assign(C.cesta,cesta);guardar();render();},
  'confirmar-cotizacion'(el){
    const id=el?.dataset?.id||pedidoVisto()?.id,o=id&&N.get(id);if(!o||N.faseDe?.(o)!=='confirmacion')return;
    const total=N.totalDe(o);
    N.cambiar(o.id,x=>{x.fase='alistando';x.confirmacion={at:new Date().toISOString(),por:'cliente',total:N.totalDe(x)};x._ev={tipo:'cot-ok',monto:N.totalDe(x)};},'cliente','El cliente confirmó la cotización').then(async()=>{
      if(N.modo()==='nube'&&N.refrescarPedido)await N.refrescarPedido(o.id);
      const y=N.get(o.id);
      if(y&&(N.faseDe?.(y)==='confirmacion'||noAceptada(o.id))){await respuestaRechazada(o.id);return;}
      marcarCot(o);quitarCot();COT.id=null;COT.modo='ver';
      toast('✅ Cotización confirmada · la tienda termina de alistar');buzz([30,40,30]);
      if(C.actual!==o.id)ver(o.id);else render();
    });
  },
  'cot-luego'(el){marcarCot(N.get(el.dataset.id));quitarCot();COT.id=null;ver(el.dataset.id);},
  'cot-rechazar'(el){COT.id=el.dataset.id;COT.modo='rechazar';COT.motivo='';if($('tlCot'))pintarCot(N.get(el.dataset.id));else{const o=N.get(el.dataset.id);if(o)pintarCot(o);}},
  'cot-motivo'(el){COT.motivo=COT.motivo===el.dataset.v?'':el.dataset.v;pintarCot(N.get(COT.id));},
  'cot-volver'(){COT.modo='ver';pintarCot(N.get(COT.id));},
  'cot-rechazar-ok'(el){rechazarCotizacion(el.dataset.id,COT.motivo);},
  'cot-cerrar'(){quitarCot();COT.modo='ver';COT.id=null;ir('armar');},
  'recibido-si'(){marcarRecibido(true);},
  'recibido-no'(){marcarRecibido(false);},
  suscribir(){const o=pedidoVisto();if(!o)return;const at=new Date(o.retiro?.at||Date.now()),next=new Date(Date.now()+7*864e5);N.guardarSuscripcion({sucursal:o.sucursal,weekday:at.getDay(),at_time:String(at.getHours()).padStart(2,'0')+':'+String(at.getMinutes()).padStart(2,'0'),next_run:next.toISOString().slice(0,10),data:plantillaSemanal(o)}).then(()=>toast('✅ Pedido semanal activado')).catch(e=>toast(e.message||'Verificá tu cuenta para activarlo'));},
  'sub-accept'(el){const o=pedidoVisto(),i=+el.dataset.i;if(!o)return;N.cambiar(o.id,x=>{const it=x.items[i];if(it?.subPropuesta){Object.assign(it,it.subPropuesta);it.subAceptada=true;it.estado='';delete it.subPropuesta;x.subacciones={i,accion:'aceptar'};}},'cliente','Cliente aceptó una sustitución').then(()=>{toast('✅ Cambio aceptado');render();});},
  'sub-reject'(el){const o=pedidoVisto(),i=+el.dataset.i;if(!o)return;N.cambiar(o.id,x=>{const it=x.items[i];if(it){it.subAceptada=false;it.subRechazada=true;delete it.subPropuesta;x.subacciones={i,accion:'rechazar'};}},'cliente','Cliente rechazó una sustitución').then(()=>{toast('Anotado: no querés el cambio');render();});},
  mapa(){const o=pedidoVisto(),s=suc(o?.sucursal);abrir('https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(s?.mapa||s?.n||'ARAMO'));},
  cancelar(){
    const o=pedidoVisto();if(!o||o.estado!=='nuevo')return;
    if(!confirm('¿Cancelar el pedido '+o.ref+'?'))return;
    N.cambiar(o.id,x=>{if(x.estado==='nuevo'){x.estado='cancelado';x.motivo='Lo canceló el cliente';x._ev={tipo:'cancelado-cliente',monto:N.totalDe(x)};}},'cliente','El cliente canceló el pedido').then(x=>{
      if(x?.estado!=='cancelado'){toast('Ya lo están alistando; escribile a la tienda');render();return;}
      toast('Pedido cancelado');render();
    });
  },
  rating(el){N.cambiar(C.actual,o=>{o.rating=+el.dataset.v;},'cliente','Calificó con '+el.dataset.v).then(()=>{toast('¡Gracias por contarnos!');render();});},
  copiar(el){copiar(el.dataset.v);},
  // perfil y lealtad
  // Con cuenta: la pantalla «Mi perfil». Sin cuenta: la hoja para iniciar sesión (o crearla, data-v="crear"); la canasta no se toca
  perfil(el){
    if(CALMA()){if(cuentaActiva())irPerfil();else abrirCuenta(el?.dataset?.v);return;}
    if(H){H.tipo='perfil';H.editar=false;pintarHoja();$('tlSheet').scrollTop=0;}else abrirHoja({tipo:'perfil'});
  },
  'perfil-editar'(){H.editar=true;pintarHoja();$('tlSheet').scrollTop=0;$('tlPNom')?.focus();},
  'perfil-cancelar'(){H.editar=false;pintarHoja();},
  'perfil-crear'(){
    const nm=$('tlPNom'),tl=$('tlPTel'),n=nm.value.trim(),t=tl.value,a=N.authEstado?.()||{};
    if(n.length<2){toast('Escribí tu nombre');nm.classList.add('falta');nm.focus();return;}
    if(telDig(t).length!==8){toast('El teléfono debe tener 8 números');tl.classList.add('falta');tl.focus();return;}
    const nuevo=!perfilOk(),regresaPago=C.paso==='datos';
    const email=String($('tlPEmail')?.value||C.perfil.correo||C.authEmail||'').trim(),pass=String($('tlPPass')?.value||C.authPassword||'');
    C.perfil={...C.perfil,nombre:n,tel:t,correo:email,desde:C.perfil.desde||new Date().toISOString()};C.authEmail=email;guardar();
    if(a.disponible&&!a.verificado){
      if(!email){toast('Escribí tu correo para crear la cuenta');$('tlPEmail')?.focus();return;}
      if(!pass){toast('Escribí una contraseña de al menos 8 caracteres');$('tlPPass')?.focus();return;}
      N.registrarCorreo(email,pass,{full_name:n,phone:telDig(t)}).then(async r=>{
        C.authPassword='';
        if(r.confirmacion){H.editar=false;render();toast('📧 Cuenta creada. Revisá tu correo y luego iniciá sesión aquí.');return;}
        cargarDirecciones();if(N.avisos.permiso?.()==='granted')await N.avisos.push?.();toast('✅ Cuenta creada: tus pedidos viajan con vos');
        if(C.paso==='datos'){cerrarHoja();render();}else{H.editar=false;render();}
      }).catch(e=>toast(e.message||'No se pudo crear la cuenta'));
      return;
    }
    if(regresaPago){cerrarHoja();render();}else{H.editar=false;render();$('tlSheet').scrollTop=0;}
    if(nuevo){fiesta(['🍃','🌱','🍃','✨']);buzz([20,40,20]);toast('🎉 ¡Listo, '+n.split(/\s+/)[0]+'! Ya sos socio ARAMO');}else toast('✅ Datos guardados');
  },
  'perfil-cuenta-entrar'(){
    const email=String($('tlPEmail')?.value||C.perfil.correo||C.authEmail||'').trim(),pass=String($('tlPPass')?.value||C.authPassword||'');
    C.authEmail=email;C.authPassword=pass;C.perfil.correo=email;guardar();
    if(!esCorreo(email)){errorEn('tlPEmail',email?'Ese correo no está completo. Ejemplo: vos@correo.com':'Escribí tu correo');return;}
    if(pass.length<8){errorEn('tlPPass',pass?'La contraseña tiene al menos 8 caracteres':'Escribí tu contraseña');return;}
    ocupar('perfil-cuenta-entrar',true);
    N.entrarCorreo(email,pass).then(async()=>{if(H)H.ocupado='';if(N.avisos.permiso?.()==='granted')await N.avisos.push?.();cuentaLista('✅ Sesión iniciada: tus pedidos y hojas están protegidos');}).catch(e=>{ocupar('perfil-cuenta-entrar',false);errorCuenta(e,'entrar');});
  },
  'perfil-cuenta-crear'(){
    const email=String($('tlPEmail')?.value||C.perfil.correo||C.authEmail||'').trim(),pass=String($('tlPPass')?.value||C.authPassword||'');
    const n=String($('tlPNom')?.value||C.perfil.nombre||'').trim(),t=String($('tlPTel')?.value||C.perfil.tel||'').trim();
    if(n.length<2){errorEn('tlPNom','Escribí tu nombre');return;}
    if(telDig(t).length!==8){errorEn('tlPTel','Escribí un teléfono de 8 números');return;}
    C.perfil={...C.perfil,nombre:n,tel:t};
    C.authEmail=email;C.authPassword=pass;C.perfil.correo=email;guardar();
    if(!esCorreo(email)){errorEn('tlPEmail',email?'Ese correo no está completo. Ejemplo: vos@correo.com':'Escribí tu correo');return;}
    if(pass.length<8){errorEn('tlPPass','La contraseña lleva al menos 8 caracteres');return;}
    if(!$('tlConsentOn')?.checked){errorEn('tlConsentOn','Marcá la casilla para crear la cuenta');return;}
    const consentimiento={at:new Date().toISOString(),version:CONSENT_V};
    ocupar('perfil-cuenta-crear',true);
    N.registrarCorreo(email,pass,{full_name:perfilNombre(),phone:telDig(perfilTelefono()),consentimiento}).then(async r=>{
      C.consent=consentimiento;guardar();if(H)H.ocupado='';   // aceptó: queda con su fecha y versión
      if(r.confirmacion){C.authPassword='';if(H){H.modo='correo';pintarHoja();$('tlSheet').scrollTop=0;}toast('📧 Cuenta creada. Revisá tu correo y luego iniciá sesión aquí.');return;}
      if(N.avisos.permiso?.()==='granted')await N.avisos.push?.();cuentaLista('✅ Cuenta creada: tus pedidos viajan con vos');
    }).catch(e=>{ocupar('perfil-cuenta-crear',false);errorCuenta(e,'crear');});
  },
  'perfil-recuperar'(){
    const email=String($('tlPEmail')?.value||C.perfil.correo||C.authEmail||'').trim();
    if(!esCorreo(email)){errorEn('tlPEmail','Escribí tu correo y volvé a tocar «Olvidé mi contraseña»');return;}
    ocupar('perfil-recuperar',true);
    N.recuperarCorreo(email).then(()=>{ocupar('perfil-recuperar',false);toast('📧 Si el correo existe, te llegará un enlace para cambiar la contraseña');}).catch(e=>{ocupar('perfil-recuperar',false);errorCuenta(e,'recuperar');});
  },
  'perfil-salir'(){N.salir().then(()=>{toast('Sesión cerrada en este teléfono');if(H)pintarHoja();else render();});},
  'premio-usar'(el){C.premio=el.dataset.k;guardar();if(H)pintarHoja();else render();buzz(10);toast('🎁 Listo: se descuenta en tu próximo pedido');},
  premio(el){C.premio=el.dataset.k||null;guardar();buzz(6);render();},
  // hojas
  'h-x'(){cerrarHoja();},
  'h-otras'(){H.otras=true;pintarHoja();},
  'h-mas'(){const p=conUnidad(prod(H.k),H.u),u=unidadDe(p,H.u);H.q=limpiaQ((limpiaQ(H.q,u)||0)+pasoU(p,u),u);pintarHoja();buzz(6);},
  'h-menos'(){const p=conUnidad(prod(H.k),H.u),u=unidadDe(p,H.u),s=pasoU(p,u),q=limpiaQ(H.q,u);H.q=q-s>=s-1e-9?limpiaQ(q-s,u):(q>s?s:(q||s));pintarHoja();buzz(6);},
  // cambiar de kilo a unidad (o al revés) conserva más o menos la misma cantidad
  'h-u'(el){const p=prod(H.k),a=el.dataset.v,de=esLibre(p,H.u)?H.u:unidadDe(p,H.u);if(de===a)return;const q=limpiaQ(H.q,de);H.u=a;if(esLibre(p,a)||esLibre(p,de)){H.q=limpiaQ(q,a)||pasoU(conUnidad(p,a),a);pintarHoja();buzz(5);return;}H.q=q?deBase(p,aBase(p,q,de),a):pasoU(p,a);pintarHoja();buzz(5);},
  'h-mad'(el){H.mad=H.mad===el.dataset.v?'':el.dataset.v;pintarHoja();},
  'h-quitar'(){delete C.cesta[H.k];guardar();cerrarHoja();render();},
  'h-ok'(el){
    if(!H||H.tipo!=='prod')return;
    const p0=prod(H.k),p=conUnidad(p0,H.u),u=unidadDe(p,H.u),q=limpiaQ(H.q,u);
    if(!q){toast('Escribí cuánto querés');$('tlHQ')?.focus();return;}
    // Si le cambió la unidad a una que va en su propio renglón, ese renglón toma el lugar del de antes (y si ya existía, se suman)
    const nuevo=!C.cesta[H.k],k=claveDe(p0,u),v={q,...(u!==p0.u?{u}:{}),mad:H.mad||'',nota:(H.nota||'').trim()};
    if(!nuevo&&k!==H.k){
      if(C.cesta[k]){delete C.cesta[H.k];sumarEn(k,q,u);const c=C.cesta[k];if(v.nota&&!String(c.nota||'').includes(v.nota))c.nota=[c.nota,v.nota].filter(Boolean).join(' · ').slice(0,120);}
      else C.cesta=Object.fromEntries(Object.entries(C.cesta).map(e=>e[0]===H.k?[k,v]:e));
    }else C.cesta[k]=v;
    guardar();
    if(nuevo){C.ultimo=k;C.pulso=true;buzz(8);if(el&&!MINI)volar(p,el);}
    cerrarHoja();render();
  },
  'h-per'(el){H.personas=+el.dataset.v;C.personas=H.personas;guardar();pintarHoja();buzz(5);},
  'h-ing'(el){const k=el.dataset.k;H.off.has(k)?H.off.delete(k):H.off.add(k);pintarHoja();},
  'h-receta'(){
    const r=RECETAS().find(x=>x.k===H.k),L=ingredientes(r,H.personas,H.off).filter(x=>x.on);
    L.forEach(x=>sumar(x.p.k,x.q));
    guardar();cerrarHoja();C.pulso=true;fiesta(L.map(x=>x.p.e));buzz([20,30,20]);
    if(C.actual)ir('armar');else render();
  },
};
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]');if(!el||el.disabled)return;
  const f=ACT[el.dataset.act]||window.FeriaPromos?.act?.[el.dataset.act];if(!f)return;
  e.preventDefault();e.stopPropagation();f(el);
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&H){cerrarHoja();return;}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches?.('[role="button"][data-act]')){e.preventDefault();e.target.click();}
});
$('tlSheetBg').addEventListener('click',()=>cerrarHoja());
$('tlBitBtn').addEventListener('click',()=>ACT.perfil());
// Lo que necesita feria-promos.js de La Feria (promesa, promos, raspadita y «llegó feo»)
window.FeriaApp={C,abrirHoja,cerrarHoja,render,toast,fiesta,buzz,misPedidos,cuentaActiva,esEnvio,cestaTotal,suc,foto,track,qtxt,
  hoja:()=>H,unir:()=>!C.cambio&&!C.aparte&&cambiableActivo(C.retiro.suc),envioListo:()=>{const s=suc(C.retiro.suc);const e=esEnvio()&&s&&C.retiro.ubi?envioEstimado(s,C.retiro.ubi):null;return e&&!e.fuera?e:null;},
  hacer:(acc,el)=>ACT[acc]?.(el||document.body)};

// Tema: el del teléfono (claro u oscuro), o el que el cliente eligió
function temaActual(){return document.documentElement.dataset.theme==='light'?'light':'dark';}
function pintarTema(){const d=temaActual()==='dark';document.querySelector('meta[name="theme-color"]').content=d?'#0b120e':'#f8f7f2';}
pintarTema();
DESK.addEventListener?.('change',()=>render());

// ══════════════ Arranque ══════════════
N.on(tipo=>{
  if(tipo==='tienda'){asegurarRetiro();_cat=null;actualizarMeta();avisarAgotados();}
  if(tipo==='auth'){
    const a=N.authEstado?.()||{};
    sincronizarPerfilAuth();
    if(a.email){C.authEmail=a.email;C.perfil.correo=a.email;guardar();}
    if(a.verificado){cargarDirecciones();if(C.mis.length===0&&!a.personal){C.mis=N.lista().map(o=>o.id);guardar();}}
    pintarMenu();
    if(!H)render(false,true);else pintarHoja();
  }
  // Con cuenta: los pedidos de la cuenta que llegan de la nube (otro teléfono, teléfono nuevo) entran a «mis pedidos»
  // Al personal la nube le manda TODOS los pedidos de la tienda: esos no son «mis pedidos» (ahí quedan solo los hechos en este aparato)
  if(tipo==='encargo'&&cuentaActiva()&&!N.authEstado?.().personal){const tel=telDig(C.perfil.tel),nuevos=N.lista().filter(o=>o&&o.id&&!o.borrado&&!C.mis.includes(o.id)&&(!tel||telDig(o.cliente?.tel)===tel)).map(o=>o.id);
    if(nuevos.length){C.mis=[...C.mis,...nuevos].sort((a,b)=>Date.parse(N.get(b)?.created||0)-Date.parse(N.get(a)?.created||0));guardar();}}
  if(tipo==='encargo'||tipo==='tienda'){
    if(C.cambio&&!N.puedeCambiar(N.get(C.cambio.id))){toast('Tu pedido ya avanzó: ya no se puede cambiar');salirCambio(true);}
    vigilar();if(!H)render(false,true);else pintarBit();}
  if(tipo==='modo')pintarChips();
});
function importarHash(){
  const m=location.hash.match(/^#e=(.+)$/);if(!m)return false;
  const o=N.unpack(m[1]);if(!o?.id)return false;
  N.importar(o);C.mis=[o.id,...C.mis.filter(x=>x!==o.id)];guardar();C.actual=o.id;
  if(!estados[o.id]){const x=N.get(o.id);estados[o.id]=x?.estado+'|'+(N.faseDe?.(x)||'')+'|'+x?.sucursal;}
  vigilar();
  return true;
}
// Siempre abre en el inicio: el pedido en curso se ve arriba en su franja de color (un toque y entrás).
asegurarRetiro();
if(C.cambio){ // quedó un cambio a medias: se sigue si el pedido todavía se puede cambiar; si no, se vuelve a la canasta de antes
  const oc=N.get(C.cambio.id);
  if(N.puedeCambiar(oc)){C.retiro.suc=oc.sucursal;_cat=null;}
  else{C.cesta=C.cambio.prev?.cesta||{};if(C.cambio.prev?.suc)C.retiro.suc=C.cambio.prev.suc;C.cambio=null;_cat=null;guardar();}
}
importarHash();
// Entrar desde el Inicio de una tienda (puerta.js manda ?tienda=moravia|angeles, 2026-12-14): La Feria abre en ESA tienda, cada vez
// (antes abría en la última que había usado el aparato). Se borra de la dirección enseguida (así recargar o compartir no lo repite ni se
// anota como QR: no es ?de=). Un pedido que se está cambiando NO se toca; la canasta se conserva (es la misma de cambiar de tienda a mano) y se cobra a los precios de la tienda nueva.
{const P=new URLSearchParams(location.search),kT=P.get('tienda');
if(kT!==null){P.delete('tienda');try{history.replaceState(null,'',location.pathname+(P.toString()?'?'+P.toString():'')+location.hash);}catch{}
if(!MINI&&!C.cambio&&suc(kT)&&suc(kT).activa!==false&&C.retiro.suc!==kT){C.retiro.suc=kT;_cat=null;asegurarRetiro();guardar();}}}
window.addEventListener('hashchange',()=>{if(importarHash()){history.replaceState({paso:C.paso,id:C.actual,cat:C.pasillo},'',location.pathname+location.search);render(true);arriba();}});
// ══════════════ Equipo de la tienda ══════════════
// El personal que entró ve «Menú» para volver al Inicio de ARAMO (pintarMenu). Los avisos de pedidos nuevos
// y el acceso al Mostrador viven únicamente en la app de la tienda (APP.html), nunca aquí.
// ⌂ vuelve al menú al instante. En la compu el Taller se abrió en otra pestaña desde el menú:
// se cierra esta y queda la del menú (que nunca se fue). En el celular abre el menú guardado.
document.querySelector('.tl-back')?.addEventListener('click',e=>{
  try{
    if(window.name==='aramo-taller'&&window.opener&&!window.opener.closed&&window.opener.location.origin===location.origin){
      e.preventDefault();window.opener.focus();window.close();
      setTimeout(()=>{location.href='APP.html';},300); // si el navegador no deja cerrarla
    }
  }catch{}
});
if(!MINI){
  history.replaceState({paso:C.paso,id:C.actual,cat:C.pasillo},'',location.pathname+location.search);
  N.conectar({ids:C.mis});
  if('serviceWorker' in navigator){
    // Versión nueva publicada: se recarga sola en cuanto el cliente está en el inicio sin nada
    // abierto, o cuando deja la app en segundo plano. Nunca a mitad de un pedido.
    let habia=!!navigator.serviceWorker.controller,nueva=false;   // la primera vez que se abre, el primer cambio es solo la instalación; los demás son versiones nuevas
    const recargar=()=>{if(nueva&&(document.visibilityState==='hidden'||((C.paso==='armar'||C.paso==='cat')&&!C.actual&&!H&&!C.q&&!C.parse&&!_waHoja)))location.reload();};
    navigator.serviceWorker.addEventListener('controllerchange',()=>{if(habia){nueva=true;recargar();}habia=true;});
    document.addEventListener('visibilitychange',recargar);
    document.addEventListener('click',()=>setTimeout(recargar,0),true);
    navigator.serviceWorker.register('./service-worker.js',{updateViaCache:'none'}).then(reg=>{
      document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')reg.update().catch(()=>{});});
    }).catch(()=>{});
  }
}
document.querySelector('script[src*="qrcode"]')?.addEventListener('load',()=>{const o=pedidoVisto();if(o)pintarQR(o);}); // la librería del QR baja sin frenar la pantalla
window.addEventListener('beforeunload',()=>{if(cestaN())track('cart_abandon',{items:cestaN(),total:cestaTotal(),paso:C.paso});});
// El Taller solo se desplaza en vertical. Evita que un arrastre horizontal
// accidental active Atrás/Adelante del navegador en el teléfono.
let _touchX=0,_touchY=0;
document.addEventListener('touchstart',e=>{const t=e.touches?.[0];if(t){_touchX=t.clientX;_touchY=t.clientY;}},{passive:true});
document.addEventListener('touchmove',e=>{const t=e.touches?.[0];if(!t)return;const dx=t.clientX-_touchX,dy=t.clientY-_touchY;if(Math.abs(dx)>18&&Math.abs(dx)>Math.abs(dy)*1.15)e.preventDefault();},{passive:false});
render(true);
actualizarMeta();
revisarCotizacion();
window.ARAMO_CANASTA_APP={C,leerLista,limpiarPegado,hacerPedido,ir,ver};
})();
