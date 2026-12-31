// control-puente.js — el puente entre ARAMO y el Control (control.html). 2026-11-24.
// Le pasa al cierre semanal lo que ARAMO ya sabe, para que nadie lo vuelva a digitar:
//   · Compras  → de cada Cierre de compras terminado (los de este aparato y los de la nube), por tienda y forma de pago.
//   · Ventas   → de los cobros del Mostrador (pedidos de La Feria), por tienda y forma de pago.
// Lo que se escribe a mano en el Control siempre manda sobre lo que llega solo.
//   · POS      → el resumen de cada día que publica el POS de la tienda (2026-11-26): ventas por forma de pago, cada
//                tiquete con su hora (para la caja exacta de cada turno), los fiados y las cajas. Llega por la nube
//                (tabla aramo_pos_dia) o, si el POS corre en este mismo aparato, por localStorage 'aramo_pos_dia'.
//   · Reinicio → la marca de "dejar todo en cero" (tabla aramo_reinicio); el Control decide qué borra.
(function(){
'use strict';
const SUPA_URL='https://gtzkrdefkcbrjzwoehth.supabase.co';
const SUPA_KEY='eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Imd0emtyZGVma2Nicmp6d29laHRoIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Nzk5OTUxMzMsImV4cCI6MjA5NTU3MTEzM30.S32-f2m32VR-oAQaeOLi0XjZZqlBlotJFMQxsOuQh48';   // la llave pública de siempre (la misma de APP.html y aramo-nube.js)
const P={tienda:null,nube:[],pos:new Map(),sinTabla:false,sinPos:false,reinicio:null,cargado:false,v:0,memo:new Map(),live:null,realtime:false};
const dos=n=>String(n).padStart(2,'0');
const diaDe=t=>{const d=new Date(t);return isNaN(d)?'':d.getFullYear()+'-'+dos(d.getMonth()+1)+'-'+dos(d.getDate());};
const leer=(k,d)=>{try{const v=JSON.parse(localStorage.getItem(k));return v??d;}catch(e){return d;}};
// La copia local del POS (aramo_pos_dia) se lee y traduce UNA vez: antes cada repintada la volvía a leer miles de veces y el
// Control se congelaba varios segundos en el celular. Se vuelve a leer cuando cambia en otra pestaña (evento storage).
let _posLoc=null;
const posLocal=()=>_posLoc||(_posLoc=leer('aramo_pos_dia',{})||{});
window.addEventListener('storage',e=>{if(e.key==='aramo_pos_dia'||e.key===null)_posLoc=null;});
// Lo mismo con cada día ya «normalizado» (se guarda junto al objeto de ese día; si llega uno nuevo, se calcula de nuevo)
const _normPOS=new WeakMap();
const normalPOS=(o,f)=>{if(!o||typeof o!=='object')return normalizarPOS(o,f);let m=_normPOS.get(o);if(m===undefined){m=normalizarPOS(o,f);_normPOS.set(o,m);}return m;};
const avisar=()=>{P.v++;P.memo.clear();try{window.dispatchEvent(new Event('aramo-puente'));}catch(e){}};

// El POS actual publica `ventas` como una lista de tiquetes. El Control
// historicamente leia un resumen agrupado. Normalizamos ambos formatos aqui,
// una sola vez, para que el dato llegue igual al Inicio, Ventas y Finanzas.
const nPOS=v=>{const n=Number(v);return Number.isFinite(n)?n:0;};
const cortoPOS=v=>String(v||'').replace(/^.*-/,'');
const horaPOS=v=>{const s=String(v||''),m=s.match(/(?:T|\s)(\d{1,2}:\d{2})/);return m?m[1]:/^\d{1,2}:\d{2}/.test(s)?s.slice(0,5):'';};
function normalizarPOS(raw,fecha){
  if(!raw||typeof raw!=='object')return raw;
  const p={...raw,fecha:raw.fecha||fecha},rows=Array.isArray(raw.ventas)?raw.ventas:null;
  if(rows){
    const esDesecho=v=>String(v&&v.estado||'').toLowerCase()==='desecho'||String(v&& (v.metodo||v.metodo_pago)||'').toLowerCase()==='desecho';
    const completadas=rows.filter(v=>String(v&&v.estado||'').toLowerCase()==='completada'&&!esDesecho(v));
    const activas=completadas;
    const sumaCampo=key=>rows.reduce((t,v)=>t+nPOS(v&&v[key]),0);
    const sumaFiado=rows.reduce((t,v)=>t+(String(v&& (v.metodo||v.metodo_pago)||'').toLowerCase()==='fiado'?nPOS(v&&v.total):0),0);
    const ventas={
      efectivo:nPOS(raw.efectivo)||sumaCampo('efectivo'),
      sinpe:nPOS(raw.sinpe)||sumaCampo('sinpe'),
      tarjeta:nPOS(raw.tarjeta)||sumaCampo('tarjeta'),
      fiado:nPOS(raw.fiado)||sumaFiado,
      otros:nPOS(raw.otros),
      total:nPOS(raw.total)||completadas.reduce((t,v)=>t+nPOS(v&&v.total),0),
      n:nPOS(raw.n)||completadas.length,
    };
    if(!ventas.otros)ventas.otros=Math.max(0,ventas.total-ventas.efectivo-ventas.sinpe-ventas.tarjeta-ventas.fiado);
    p.ventas=ventas;
    p.tiquetes=Array.isArray(raw.tiquetes)&&raw.tiquetes.length?raw.tiquetes:activas.map(v=>{
      const m=String(v&& (v.metodo||v.metodo_pago)||'').toLowerCase()||'efectivo',t=nPOS(v&&v.total),ef=nPOS(v&&v.efectivo),sp=nPOS(v&&v.sinpe),ta=nPOS(v&&v.tarjeta);
      const responsable=String(v&& (v.vendedor||v.cajero||v.usuario)||'');
      const q={n:cortoPOS(v&& (v.numero||v.n)),h:horaPOS(v&& (v.fecha||v.h)),t,m,c:responsable,responsable,vendedor:String(v&& (v.vendedor||responsable)||''),caja:v&& (v.caja_id??v.caja??null),ef};
      const d=nPOS(v&& (v.descuento??v.descuento_total));if(d)q.d=d;
      if(m==='mixto'||ef+sp+ta>0&&Math.abs(ef+sp+ta-t)>0.01)q.p={efectivo:ef,sinpe:sp,tarjeta:ta};
      if(v&&v.sinpe_destino)q.sa=String(v.sinpe_destino);
      if(v&&v.cliente_nombre)q.cl=String(v.cliente_nombre).slice(0,60);
      if(v&&v.origen_id)q.o=String(v.origen_id);
      return q;
    });
    if(!Array.isArray(p.fiados))p.fiados=activas.filter(v=>String(v&& (v.metodo||v.metodo_pago)||'').toLowerCase()==='fiado').map(v=>{const responsable=String(v&& (v.vendedor||v.cajero||v.usuario)||'');return {n:cortoPOS(v&& (v.numero||v.n)),h:horaPOS(v&& (v.fecha||v.h)),cliente:v&& (v.cliente_nombre||''),t:nPOS(v&&v.total),c:responsable,responsable,vendedor:String(v&& (v.vendedor||responsable)||''),tel:v&& (v.cliente_tel||'')};});
    p.descuentos=nPOS(raw.descuentos)||completadas.reduce((t,v)=>t+nPOS(v&& (v.descuento??v.descuento_total)),0);
    p.desechos=nPOS(raw.desechos)||rows.filter(esDesecho).reduce((t,v)=>t+nPOS(v&&v.total),0);
    if(!raw.anuladas||typeof raw.anuladas!=='object'){
      const anuladas=rows.filter(v=>String(v&&v.estado||'').toLowerCase()==='anulada'&&!esDesecho(v));
      p.anuladas={n:anuladas.length,total:anuladas.reduce((t,v)=>t+nPOS(v&&v.total),0)};
    }
    if(Array.isArray(raw.departamentos)){
      const total=ventas.total,esVerd=d=>/verd|frut|hortal|vegetal/i.test(String(d&&d.nombre||''));
      const declarado=nPOS(raw.bodega);
      const bodega=declarado||raw.departamentos.filter(d=>!esVerd(d)).reduce((t,d)=>t+nPOS(d&&d.total),0);
      const verdureria=Math.max(0,total-bodega);
      const parte=(v,totalDep)=>total>0?Math.round(v*totalDep/total):0;
      const b={total:bodega,n:0},vv={total:verdureria,n:ventas.n};
      ['efectivo','sinpe','tarjeta','fiado','otros'].forEach(k=>{b[k]=parte(ventas[k],bodega);vv[k]=ventas[k]-b[k];});
      p.departamentos={verduleria:vv,bodega:b};
    }
  }else if(raw.ventas&&typeof raw.ventas==='object'){
    p.ventas={...raw.ventas};['efectivo','sinpe','tarjeta','fiado','otros','total','n'].forEach(k=>{p.ventas[k]=nPOS(p.ventas[k]);});
  }
  if(Array.isArray(p.fiados))p.fiados=p.fiados.map(f=>{const responsable=f&& (f.responsable||f.vendedor||f.c||f.cajero)||'';return {...f,t:nPOS(f&& (f.t??f.monto)),n:f&& (f.n||f.numero)||'',h:f&& (f.h||horaPOS(f.fecha))||'',c:f&& (f.c||f.cajero)||responsable,responsable,vendedor:f&& (f.vendedor||responsable)||'',tel:f&& (f.tel||f.telefono)||''};}).filter(f=>f.t>0);
  if(Array.isArray(p.fiadoPagos))p.fiadoPagos=p.fiadoPagos.map(f=>{const recibio=f&& (f.recibio||f.usuario||f.c||f.cajero)||'';return {...f,t:nPOS(f&& (f.t??f.monto)),m:String(f&& (f.m||f.metodo)||'').toLowerCase(),h:f&& (f.h||horaPOS(f.fecha))||'',cliente:f&& (f.cliente||f.cliente_nombre)||'',c:f&& (f.c||f.usuario||f.cajero)||recibio,recibio};}).filter(f=>f.t>0);
  return p;
}

// Actualización en vivo del resumen del POS. Supabase Realtime es el camino
// rápido; el sondeo corto de abajo queda como respaldo si el proyecto todavía
// no tiene aramo_pos_dia agregado a la publicación realtime.
function tomarFilaPOS(row,notificar=true){
  if(!row||row.tienda!==P.tienda||!row.fecha||!row.datos)return false;
  const k=P.tienda+'|'+row.fecha,old=P.pos.get(k),raw=normalizarPOS(row.datos,row.fecha),at=String(row.updated_at||raw.at||'');
  const oldAt=String(old&&((old.updated_at)||old.at)||'');
  if(old&&at&&oldAt&&Date.parse(at)<Date.parse(oldAt))return false;
  const datos={...raw,at:raw.at||at,updated_at:at};P.pos.set(k,datos);
  try{
    const local=posLocal(),prev=local[k],prevAt=String(prev&&((prev.updated_at)||prev.at)||'');
    if(!prev||!at||!prevAt||Date.parse(at)>=Date.parse(prevAt)){
      local[k]=datos;
      const viejo=diaDe(Date.now()-75*864e5);Object.keys(local).forEach(x=>{const f=x.split('|')[1]||'';if(f&&f<viejo)delete local[x];});   // no crece para siempre
      localStorage.setItem('aramo_pos_dia',JSON.stringify(local));
    }
  }catch(e){}
  P.traido=Date.now();
  if(notificar)avisar();return true;
}

let liveIntentos=0;
function conectarPOSRealtime(){
  if(P.live||!P.tienda)return;
  const S=window.supabase;
  if(!S||typeof S.createClient!=='function'){
    if(liveIntentos++<40)setTimeout(conectarPOSRealtime,500);
    return;
  }
  try{
    const cliente=S.createClient(SUPA_URL,SUPA_KEY,{realtime:{params:{eventsPerSecond:10}}});
    P.live=cliente.channel('control-pos-'+P.tienda).on('postgres_changes',{event:'*',schema:'public',table:'aramo_pos_dia',filter:'tienda=eq.'+P.tienda},payload=>{
      if(payload.eventType==='DELETE'){const row=payload.old||{};if(row.fecha)P.pos.delete(P.tienda+'|'+row.fecha);avisar();return;}
      tomarFilaPOS(payload.new);
    }).subscribe(status=>{
      P.realtime=status==='SUBSCRIBED';
      avisar();
      if(status==='CHANNEL_ERROR'||status==='TIMED_OUT'){
        P.realtime=false;try{P.live.unsubscribe();}catch(e){}P.live=null;
        setTimeout(conectarPOSRealtime,500);
      }
    });
  }catch(e){P.live=null;P.realtime=false;}
}

// Cierres de compras terminados: los de la nube más los de este aparato, sin repetir.
function cierres(){
  const m=new Map();
  P.nube.forEach(c=>{if(c&&c.id)m.set(c.id,c);});
  (leer('aramo_cierres',[])||[]).forEach(c=>{if(c&&c.id&&!m.has(c.id))m.set(c.id,c);});
  // 2026-11-28 · un cierre que se archivó dos veces (mismo arranque, misma firma, mismo total) es UNA compra
  const vistos=new Set();
  return[...m.values()].filter(c=>{const k=[c.inicio,c.firma||'',Math.round(+c.total||0),(c.provs||[]).length,(c.gastos||[]).length,c.pedido||''].join('|');if(vistos.has(k))return false;vistos.add(k);return true;});
}
// los cierres de compras de un día en los que esa tienda compró algo (tal cual se guardaron)
function cierresDia(dia,tienda){
  tienda=tienda||P.tienda;
  return cierres().filter(c=>diaDe(c.inicio)===dia&&c.tiendas&&c.tiendas[tienda]&&c.tiendas[tienda].pago);
}
function comprasDe(dia,tienda){
  const r={efectivo:0,tarjeta:0,sinpe:0,n:0};
  cierres().forEach(c=>{
    if(diaDe(c.inicio)!==dia)return;
    const t=c.tiendas&&c.tiendas[tienda];if(!t||!t.pago)return;
    r.efectivo+=+t.pago.efectivo||0;r.tarjeta+=+t.pago.tarjeta||0;r.sinpe+=+t.pago.sinpe||0;r.n++;
  });
  return r;
}
// Cobros del Mostrador (pedidos de clientes ya cobrados). Los pedidos de prueba no cuentan.
// 2026-11-28 · Un cobro de Pedidos (antes "Mostrador") que ya entró al POS como venta se cuenta UNA sola vez: con las
// ventas del POS.
//  · Lo cobró el POS mismo (cobro.porPOS): nunca se cuenta aquí.
//  · Se le mandó al POS (cobro.aPOS: pos-mostrador.js lo registra con origen_id = cobro.aPOS y el tiquete del resumen lo
//    trae en "o"), o ya tiene número de venta del POS (cobro.venta / posVenta.numero): deja de contarse aquí cuando el
//    resumen del POS ya lo trae. Mientras no lo traiga, se cuenta como cobro de Pedidos (así no se pierde).
//    El POS lo puede registrar otro día (cuando abren la caja): por eso se busca también en los días de al lado.
const corto=n=>String(n||'').replace(/^.*-/,'');
const masDias=(d,n)=>diaDe(new Date(d+'T12:00:00').getTime()+n*864e5);
function yaEnPOS(o,dia,tienda){
  const c=o&&o.cobro;if(!c)return false;
  const nums=[c.venta,o.posVenta&&o.posVenta.numero].filter(Boolean).map(corto);
  if(!c.aPOS&&!nums.length)return false;
  for(let i=-1;i<=3;i++){
    const ps=posDia(masDias(dia,i),tienda),tq=ps&&Array.isArray(ps.tiquetes)?ps.tiquetes:null;
    if(tq&&tq.some(x=>x&&((c.aPOS&&x.o===c.aPOS)||(i===0&&nums.includes(String(x.n))))))return true;
  }
  return false;
}
// un cobro mixto se parte en lo que de verdad entró por cada lado (antes iba todo a "tarjeta")
function partesCobro(c){
  const T=+c.total||0,p=c.pagos;
  if(c.metodo==='mixto'&&p){const s=Math.min(T,Math.max(0,+p.sinpe||0)),t=Math.min(T-s,Math.max(0,+p.tarjeta||0));return{efectivo:T-s-t,sinpe:s,tarjeta:t};}
  return{efectivo:c.metodo==='efectivo'?T:0,sinpe:c.metodo==='sinpe'?T:0,tarjeta:c.metodo!=='efectivo'&&c.metodo!=='sinpe'?T:0};
}
function cobrosLista(dia,tienda){
  const N=window.AramoNube;let L=[];
  try{if(N&&typeof N.lista==='function')L=N.lista()||[];}catch(e){}
  return L.filter(o=>o&&o.cobro&&!o.cobro.porPOS&&!o.prueba&&o.sucursal===tienda&&diaDe(o.cobro.fecha)===dia&&(+o.cobro.total||0)&&!yaEnPOS(o,dia,tienda));
}
function cobrosDe(dia,tienda){
  const r={efectivo:0,tarjeta:0,sinpe:0,n:0};
  cobrosLista(dia,tienda).forEach(o=>{const p=partesCobro(o.cobro);r.efectivo+=p.efectivo;r.sinpe+=p.sinpe;r.tarjeta+=p.tarjeta;r.n++;});
  return r;
}
// ── El POS ──
// El resumen de un día: {v, tienda, fecha, at, ventas:{efectivo,sinpe,tarjeta,fiado,otros,total,n}, descuentos,
//   anuladas:{n,total}, desechos, tiquetes:[{n,h,t,m,ef,p,sa,d,c,caja}], fiados:[{n,h,cliente,t}], cajas:[…]}
// Cada tiquete es una venta completada. "ef" es lo que entró en EFECTIVO (igual a t si se pagó en efectivo; la parte
// en efectivo si fue mixto, con p:{efectivo,sinpe,tarjeta}; 0 en los demás). Regla: ventas.efectivo = suma de ef.
const efDe=t=>t&&t.ef!=null?(+t.ef||0):(t&&t.m==='efectivo'?(+t.t||0):0);
const parteDe=(t,mt)=>!t?0:mt==='efectivo'?efDe(t):t.m===mt?(+t.t||0):(t.m==='mixto'&&t.p?(+t.p[mt]||0):0);
function posDia(fecha,tienda){
  tienda=tienda||P.tienda;const k=tienda+'|'+fecha;
  const loc0=posLocal()[k]||null,nub0=P.pos.get(k)||null,loc=normalPOS(loc0,fecha),nub=normalPOS(nub0,fecha);
  if(loc&&nub)return(Date.parse(loc.at)||0)>=(Date.parse(nub.at)||0)?loc:nub;
  return loc||nub;
}
// lo que el Control muestra del POS de ese día
function pos(fecha,tienda){
  const p=posDia(fecha,tienda);if(!p)return null;const v=p.ventas||{},tq=Array.isArray(p.tiquetes)?p.tiquetes:[];
  // a quién le llegó cada SINPE (campo "sa" del tiquete, si el POS lo manda): así se sabe quién tiene esa plata
  const sp={};tq.forEach(t=>{const x=parteDe(t,'sinpe');if(x>0){const k=String(t.sa||'').trim()||'Sin anotar';sp[k]=(sp[k]||0)+x;}});
  const resumenVentas={n:+v.n||tq.length,total:+v.total||0,efectivo:+v.efectivo||0,sinpe:+v.sinpe||0,tarjeta:+v.tarjeta||0,fiado:+v.fiado||0,otros:+v.otros||0};
  return{sinpePara:tq.some(t=>t&&t.sa)?sp:null,at:p.at||'',...resumenVentas,ventas:resumenVentas,
    descuentos:+p.descuentos||0,anuladas:p.anuladas||{n:0,total:0},desechos:+p.desechos||0,cajas:Array.isArray(p.cajas)?p.cajas:[],exacto:tq.length>0,
    departamentos:p.departamentos&&p.departamentos.verduleria?p.departamentos:null};   // (2026-11-29) Verdurería y Bodega, por forma de pago
}
// cada venta en efectivo con su hora: con eso la caja de cada turno sale exacta
function cajaMovs(fecha,tienda){
  const p=posDia(fecha,tienda);if(!p)return null;
  const ok=h=>/^\d{1,2}:\d{2}/.test(h||''),hh=h=>{const m=String(h).match(/^(\d{1,2}):(\d{2})/);return dos(+m[1])+':'+m[2];};
  const L=(Array.isArray(p.tiquetes)?p.tiquetes:[]).filter(t=>efDe(t)>0&&ok(t.h)).map(t=>({time:hh(t.h),amount:efDe(t),note:t.n||''}));
  // 2026-11-28 · lo que un cliente pagó de su fiado en efectivo: entra al cajón, pero NO es una venta nueva
  // (la venta ya se contó el día que se le fió). Sin esto salía como "plata de más" y se sumaba otra vez.
  fiadoPagos(fecha,tienda).forEach(x=>{if(x.metodo==='efectivo'&&ok(x.h))L.push({time:hh(x.h),amount:x.monto,note:'Pago de fiado'+(x.cliente?' · '+x.cliente:''),fiado:true});});
  // ventas anuladas cuando su turno ya había cerrado: entraron a ese turno y salieron del cajón al anularlas
  (Array.isArray(p.cajaAnuladas)?p.cajaAnuladas:[]).forEach(x=>{if(x&&(+x.ef||0)&&ok(x.h))L.push({time:hh(x.h),amount:+x.ef,note:'Venta anulada o devuelta'+(x.n?' · '+x.n:'')});});
  return L.length?L:null;
}
// 2026-12-30 · lo que el POS anotó que salió del cajón (gasto, plata guardada, devoluciones). El Control lo muestra como salida del turno
// por su hora. Solo «Gasto» baja la ganancia. Las compras del local no vienen aquí: esas ya entran por Inversiones.
const SALIDAS_POS={gasto:'Gasto',guardado:'Se guardó o entregó plata',cliente:'Devolución a un cliente',otro:'Salida de efectivo',
  devolucion:'Devolvieron un producto',anulacion:'Factura anulada',pago:'Pago de fiado anulado'};
// «23:26» → «11:26 p. m.», como salen las demás salidas del Control
const hora12=t=>{const x=/^(\d{1,2}):(\d{2})/.exec(String(t||''));if(!x)return'';const h=+x[1];return(h%12||12)+':'+x[2]+(h<12?' a. m.':' p. m.');};
function salidas(fecha,tienda){
  const p=posDia(fecha,tienda);if(!p||!Array.isArray(p.salidas))return[];
  return p.salidas.filter(x=>x&&(+x.t||0)>0).map(x=>({id:'pos:'+fecha+':'+x.id,enlace:'pos:'+fecha+':'+x.id,pos:true,gasto:x.tipo==='gasto',amount:+x.t,at:hora12(x.h),
    concept:(SALIDAS_POS[x.tipo]||'Salida de efectivo')+(x.motivo?' · '+x.motivo:'')+(x.c?' ('+x.c+')':'')}));
}
// los pagos de fiado que el POS recibió ese día (no son ventas: es plata de ventas de otros días)
function fiadoPagos(fecha,tienda){
  const p=posDia(fecha,tienda);if(!p||!Array.isArray(p.fiadoPagos))return[];
  return p.fiadoPagos.filter(x=>x&&(+x.t||0)>0).map(x=>({h:x.h||'',cliente:x.cliente||'',monto:+x.t,metodo:String(x.m||'').toLowerCase(),cajero:x.c||'',recibio:x.recibio||x.c||'',caja:x.caja??null}));
}
function fiados(fecha,tienda){
  const p=posDia(fecha,tienda);if(!p||!Array.isArray(p.fiados))return[];
  return p.fiados.filter(f=>f&&(+f.t||0)>0).map(f=>({id:'pf:'+fecha+':'+(f.n||f.cliente||''),concept:f.cliente||'Cliente',amount:+f.t,hora:f.h||'',n:f.n||'',date:fecha,tel:f.tel||'',cajero:f.c||'',responsable:f.responsable||f.vendedor||f.c||'',vendedor:f.vendedor||f.responsable||f.c||''}));
}
// (2026-11-30) las facturas de un día tal como las manda el POS: {n,h,t,m,c (quién vendió),cl (cliente),it:[{n,q,u,s}],d,sa,…}
function tiquetes(fecha,tienda){const p=posDia(fecha,tienda);return p&&Array.isArray(p.tiquetes)?p.tiquetes:[];}
// los fiados del POS de los últimos días (para "te deben")
function fiadosTodos(tienda){
  tienda=tienda||P.tienda;const fechas=new Set();
  [...P.pos.keys()].concat(Object.keys(posLocal())).forEach(k=>{if(k.startsWith(tienda+'|'))fechas.add(k.slice(tienda.length+1));});
  return[...fechas].sort().flatMap(f=>fiados(f,tienda));
}
// los pagos de fiado de todos los días que se conocen (para saber quién ya pagó)
function fiadoPagosTodos(tienda){
  tienda=tienda||P.tienda;const fechas=new Set();
  [...P.pos.keys()].concat(Object.keys(posLocal())).forEach(k=>{if(k.startsWith(tienda+'|'))fechas.add(k.slice(tienda.length+1));});
  return[...fechas].sort().flatMap(f=>fiadoPagos(f,tienda).map(x=>({...x,date:f})));
}
// ¿ya llegó algo del POS alguna vez? (para dejar de pedir las ventas a mano)
function posConectado(tienda){
  tienda=tienda||P.tienda;
  return[...P.pos.keys()].concat(Object.keys(posLocal())).some(k=>k.startsWith(tienda+'|'));
}
// Lo que llega solo, RENGLÓN POR RENGLÓN (2026-11-25): cada compra con su proveedor, sus productos y sus
// precios, cada gasto del viaje y cada cobro del Mostrador. El Control nuevo los muestra como tarjetas
// separadas y cada una se puede dejar de contar. La suma de los renglones es la misma de comprasDe/cobrosDe.
//   {id, campo, monto, titulo, origen, hora, firma, items:[{t,q,u,precio,monto}]}
const CAMPO_COMPRA={efectivo:'comprasEfectivo',sinpe:'comprasSinpe',tarjeta:'comprasTarjeta'};
const CAMPO_VENTA={efectivo:'cash',sinpe:'sinpe',tarjeta:'card',otros:'otros'};
function lineas(fecha,tienda){
  tienda=tienda||P.tienda;const k='L|'+fecha+'|'+tienda;
  if(P.memo.has(k))return P.memo.get(k);
  const out=[],m=tienda==='moravia';
  cierres().forEach(c=>{
    if(diaDe(c.inicio)!==fecha)return;
    const t=c.tiendas&&c.tiendas[tienda];if(!t||!t.pago)return;
    const suma={efectivo:0,tarjeta:0,sinpe:0};
    (c.provs||[]).forEach(p=>{
      const monto=+(m?p.tm:p.ta)||0;if(!monto)return;
      const pago=CAMPO_COMPRA[p.pago]?p.pago:'efectivo';
      const items=[];
      (p.items||[]).forEach(it=>{const mo=+(m?it.sm:it.sa)||0;if(mo)items.push({t:it.t||'',q:+(m?it.qm:it.qa)||0,u:it.u||'',precio:+it.precio||0,monto:mo});});
      (p.mas||[]).forEach(it=>{const mo=+(m?it.sm:it.sa)||0;if(!mo)return;const q=+it.q||0;items.push({t:it.t||'Algo más',q:it.para==='mitad'?q/2:q,u:'',precio:+it.precio||0,monto:mo});});
      out.push({id:'c:'+c.id+':'+p.prov,campo:CAMPO_COMPRA[pago],monto,titulo:p.prov,origen:'Cierre de compras',hora:c.inicio,firma:c.firma||'',items});
      suma[pago]+=monto;
    });
    (c.gastos||[]).forEach(g=>{
      const monto=+(m?g.gm:g.ga)||0;if(!monto)return;
      const pago=CAMPO_COMPRA[g.pago]?g.pago:'efectivo';
      out.push({id:'g:'+c.id+':'+g.id,campo:CAMPO_COMPRA[pago],monto,titulo:g.t||'Gasto del viaje',origen:'Gasto del viaje de compras',hora:c.inicio,firma:c.firma||'',items:[]});
      suma[pago]+=monto;
    });
    // un cierre sin detalle (o que no calza con su detalle): un renglón con lo que falta, para que no se pierda ni un colón
    Object.keys(suma).forEach(pago=>{
      const dif=(+t.pago[pago]||0)-suma[pago];
      if(Math.abs(dif)>=1)out.push({id:'r:'+c.id+':'+pago,campo:CAMPO_COMPRA[pago],monto:dif,titulo:'Compras del día',origen:'Cierre de compras',hora:c.inicio,firma:c.firma||'',items:[]});
    });
  });
  cobrosLista(fecha,tienda).forEach(o=>{
    const p=partesCobro(o.cobro),usados=['efectivo','sinpe','tarjeta'].filter(k=>p[k]>0);
    usados.forEach(k=>out.push({id:'v:'+o.id+(usados.length>1?':'+k:''),campo:CAMPO_VENTA[k],monto:p[k],titulo:(o.cliente&&o.cliente.nombre)||'Pedido de La Feria',origen:'Cobro de Pedidos'+(usados.length>1?' (pago mixto)':''),hora:Date.parse(o.cobro.fecha)||0,firma:'',items:[]}));
  });
  // las ventas del POS: un renglón por forma de pago (el detalle de cada tiquete vive en el POS)
  const ps=posDia(fecha,tienda);
  if(ps&&ps.ventas)['efectivo','sinpe','tarjeta','otros'].forEach(mt=>{
    const monto=+ps.ventas[mt]||0;if(!monto)return;
    const n=mt==='otros'?0:(Array.isArray(ps.tiquetes)?ps.tiquetes:[]).filter(t=>parteDe(t,mt)>0).length;
    out.push({id:'p:'+fecha+':'+mt,campo:CAMPO_VENTA[mt],monto,titulo:mt==='otros'?'Ventas del POS con otra forma de pago':'Ventas del POS',origen:'POS'+(n?' · '+n+' tiquete'+(n===1?'':'s'):''),hora:Date.parse(ps.at)||0,firma:'',items:[]});
  });
  P.memo.set(k,out);return out;
}
// Lo que llega solo para un día y una tienda, con los nombres de las casillas del cierre semanal.
function dia(fecha,tienda){
  tienda=tienda||P.tienda;const k=fecha+'|'+tienda;
  if(P.memo.has(k))return P.memo.get(k);
  const c=comprasDe(fecha,tienda),v=cobrosDe(fecha,tienda);
  const out={cash:v.efectivo,sinpe:v.sinpe,card:v.tarjeta,comprasEfectivo:c.efectivo,comprasSinpe:c.sinpe,comprasTarjeta:c.tarjeta,cierres:c.n,cobros:v.n};
  P.memo.set(k,out);return out;
}
// Resumen para el aviso de arriba: cuánto llegó solo en los últimos 30 días.
function resumen(tienda){
  tienda=tienda||P.tienda;const hace=Date.now()-30*864e5;
  const nc=cierres().filter(c=>+c.inicio>hace&&c.tiendas&&c.tiendas[tienda]&&(+c.tiendas[tienda].total||0)>0).length;
  let nv=0;try{nv=(window.AramoNube?.lista()||[]).filter(o=>o.cobro&&!o.cobro.porPOS&&!o.prueba&&o.sucursal===tienda&&Date.parse(o.cobro.fecha)>hace&&!yaEnPOS(o,diaDe(o.cobro.fecha),tienda)).length;}catch(e){}
  return{cierres:nc,cobros:nv,sinTabla:P.sinTabla,cargado:P.cargado};
}
// (2026-11-30) una sola carga a la vez; solo se avisa (y se redibuja el Control) si de verdad llegó algo nuevo
let _cargando=null,_cargandoPos=null;
function cargarNube(){if(_cargando)return _cargando;_cargando=_cargarNube().finally(()=>{_cargando=null;});return _cargando;}
function cargarPosNube(){if(_cargandoPos)return _cargandoPos;_cargandoPos=_cargarPosNube().finally(()=>{_cargandoPos=null;});return _cargandoPos;}
async function _cargarPosNube(){
  if(!P.tienda)return false;
  const antes=String(P.sinPos),H={headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY}};
  let cambio=false;
  try{
    const desde=diaDe(Date.now()-70*864e5);
    const r=await fetch(`${SUPA_URL}/rest/v1/aramo_pos_dia?select=tienda,fecha,datos,updated_at&tienda=eq.${P.tienda}&fecha=gte.${desde}&order=fecha.desc&limit=120`,{...H,cache:'no-store',headers:{...H.headers,'Cache-Control':'no-cache'}});
    if(r.ok){
      const tx=await r.text();
      if(tx!==P._txP){P._txP=tx;cambio=true;const filas=JSON.parse(tx)||[];(filas||[]).filter(f=>f&&f.datos).forEach(f=>tomarFilaPOS(f,false));}
      P.sinPos=false;P.traido=Date.now();
    }else{const e=await r.json().catch(()=>({}));if(r.status===404||/PGRST205|42P01/.test(e.code||''))P.sinPos=true;}
  }catch(e){}
  if(String(P.sinPos)!==antes)cambio=true;
  if(cambio)avisar();
  return cambio;
}
async function _cargarNube(){
  let cambio=!P.cargado;const antes=[P.sinTabla,P.sinPos,P.reinicio].join('|');
  try{
    const desde=diaDe(Date.now()-70*864e5);
    const r=await fetch(`${SUPA_URL}/rest/v1/aramo_cierres_compras?select=id,datos&fecha=gte.${desde}&order=fecha.desc&limit=400`,{cache:'no-store',headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY,'Cache-Control':'no-cache'}});
    if(r.ok){const tx=await r.text();if(tx!==P._txN){P._txN=tx;cambio=true;const filas=JSON.parse(tx);P.nube=(filas||[]).map(f=>f.datos).filter(Boolean);}P.sinTabla=false;}
    else{const e=await r.json().catch(()=>({}));if(r.status===404||/PGRST205|42P01/.test(e.code||''))P.sinTabla=true;}
  }catch(e){/* sin internet: sigue con lo de este aparato */}
  const H={headers:{apikey:SUPA_KEY,Authorization:'Bearer '+SUPA_KEY}};
  try{   // la marca de "dejar todo en cero"
    const r=await fetch(`${SUPA_URL}/rest/v1/aramo_reinicio?select=at&id=eq.general`,{...H,cache:'no-store',headers:{...H.headers,'Cache-Control':'no-cache'}});
    if(r.ok){const f=await r.json();P.reinicio=(f&&f[0]&&f[0].at)||null;}
  }catch(e){}
  if([P.sinTabla,P.sinPos,P.reinicio].join('|')!==antes)cambio=true;
  P.cargado=true;P.traido=Date.now();
  if(cambio)avisar();
  return cambio;
}
function pintarAviso(){
  const el=document.getElementById('ctlPuente');if(!el)return;
  const r=resumen();
  const partes=[r.cierres?`${r.cierres} cierre${r.cierres===1?'':'s'} de compras`:'',r.cobros?`${r.cobros} cobro${r.cobros===1?'':'s'} de Pedidos`:''].filter(Boolean);
  el.hidden=false;
  el.innerHTML=`<b>Conectado con ARAMO.</b> ${partes.length?'De los últimos 30 días '+(r.cierres+r.cobros===1?'llegó solo ':'llegaron solos ')+partes.join(' y ')+'. Se ven en las casillas moradas.':'Cuando haya un Cierre de compras o un cobro de Pedidos, sus montos llegan solos a esta hoja.'} Si escribís un número a mano, manda el tuyo.${r.sinTabla?' <span class="ctl-falta">Las compras hechas en otro teléfono todavía no llegan: falta un pegado en Supabase.</span>':''}`;
  const vivo=!!P.realtime;
  const badge=document.createElement('span');badge.className='ctl-live';badge.textContent=vivo?'EN VIVO':'AUTO · <1 s';badge.style.cssText='display:inline-block;margin-left:8px;font-size:11px;font-weight:800;letter-spacing:.04em;color:#1b704b';el.prepend(badge);
  el.classList.toggle('ctl-en-vivo',vivo);
}
function empezar(tienda){
  P.tienda=tienda;
  try{const N=window.AramoNube;if(N){N.on&&N.on(()=>avisar());N.conectar&&N.conectar();}}catch(e){}
  window.addEventListener('storage',e=>{if(e.key==='aramo_cierres'||e.key==='aramo_pos_dia')avisar();});
  window.addEventListener('aramo-puente',pintarAviso);
  // Lo del POS llega por Realtime; el sondeo rápido de respaldo corre
  // mientras Control está visible, además de al volver a la ventana o al internet.
  let ultimoGeneral=0;
  const ya=()=>{if(document.hidden)return;cargarPosNube();if(Date.now()-ultimoGeneral>2500){ultimoGeneral=Date.now();cargarNube();}};
  document.addEventListener('visibilitychange',ya);
  window.addEventListener('focus',ya);
  window.addEventListener('online',()=>{cargarPosNube();cargarNube();});
  window.addEventListener('pageshow',e=>{if(e.persisted){cargarPosNube();cargarNube();}});
  // Realtime normalmente llega en milisegundos. Si el navegador, la red o
  // Supabase no mantienen el canal, este respaldo consulta como máximo cada
  // 750 ms para que celular y computadora no queden con datos viejos.
  // (2026-12-03) Cada 3 s y no cada 0,75 s: cada consulta baja hasta 70 días del POS (datos del celular). Con Realtime conectado,
  // el respaldo pasa a cada 30 s.
  let ultimoPos=0;
  setInterval(()=>{if(document.hidden)return;if(P.realtime&&Date.now()-ultimoPos<30000)return;ultimoPos=Date.now();cargarPosNube();if(Date.now()-ultimoGeneral>9000){ultimoGeneral=Date.now();cargarNube();}},3000);
  conectarPOSRealtime();
  cargarPosNube();cargarNube();pintarAviso();
}
window.AramoPuente={dia,lineas,resumen,empezar,cargarNube,cargarPosNube,tiquetes,traido:()=>P.traido||0,tiempoReal:()=>P.realtime,comprasDe,cobrosDe,pos,posDia,posConectado,cajaMovs,salidas,fiados,fiadosTodos,fiadoPagos,fiadoPagosTodos,cierresDia,cierres,sinPos:()=>P.sinPos,reinicio:()=>P.reinicio};
})();
