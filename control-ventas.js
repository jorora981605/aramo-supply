// control-ventas.js — la pantalla Ventas del Control, rediseñada el 2026-11-29 igual que Compras (el dueño: «actualizá
// también el de ventas dentro de Control, igual bonito, y lo mismo del texto centrado»).
//   Arriba y centrado: la fecha, «Ventas», el monto y si es más o menos que un día normal; si el POS llegó y cuadra;
//   la semana en barritas. Después «Para revisar» (lo que no cuadra, anuladas, descuentos, fiados atrasados) y
//   «¿Cómo se vendió?»: efectivo, SINPE, tarjeta y fiado con su barrita; al tocar uno se ven sus renglones (y, el día
//   que el POS no mandó nada, el botón para anotarlo a mano). Abajo, lo que te deben y los fiados que pagaron.
// Las cuentas no cambian: son las mismas del motor (clComputeWeek) y de los renglones de control-cuadros.js.
// Usa las piezas de Compras (window.CMPiezas, control-compras.js) para que las dos pantallas se vean igual.
(function(){
'use strict';
if(typeof clComputeWeek!=='function')return;
const PU=window.AramoPuente||null;

(window.CX_MODULOS=window.CX_MODULOS||[]).push(u=>{
const {col,ic,sumar,hora,cuando,diaCorto,mes}=u;
const E=u.estado;
const MET=[{k:'cash',t:'Efectivo',ic:'efectivo'},{k:'sinpe',t:'SINPE',ic:'sinpe'},{k:'card',t:'Tarjeta',ic:'tarjeta'},{k:'fiado',t:'Fiado',ic:'clientes'}];
const VIEJOS=[{k:'bodega',t:'Bodega'},{k:'desechos',t:'Desechos',resta:true}];
const valor=(D,k)=>k==='fiado'?num(D.cuentasPorCobrarTotal):num(D.manual[k]);
const yLista=L=>L.length<2?(L[0]||''):L.slice(0,-1).join(', ')+' y '+L[L.length-1];
const PZ=()=>window.CMPiezas||null;
const VER=4;   // fiados a la vista antes de «Ver N más»

function posDe(f){try{return PU&&PU.pos?PU.pos(f,TIENDA):null;}catch(e){return null;}}
const cuadraPos=ps=>{const suma=ps.efectivo+ps.sinpe+ps.tarjeta+ps.fiado+ps.otros;return{suma,calza:Math.round(suma)===Math.round(ps.total)};};
// lo anotado a mano en efectivo, SINPE o tarjeta (en la hoja o aquí) el mismo día que mandó el POS
function aManoDe(f){return sumar(['cash','sinpe','card'],k=>num(clDailyRaw(f)[k])+((data.movs||[]).filter(m=>m&&m.date===f&&m.campo===k).reduce((t,m)=>t+num(m.monto),0)));}

// Lo que hay que revisar de las ventas del día: una línea cada cosa, lo grave primero.
function paraRevisar(f,ps,deben){
  const out=[],h=u.hoy();
  if(ps){
    const q=cuadraPos(ps),am=aManoDe(f);
    if(!q.calza)out.push({cl:'mal',ic:'alerta',t:'El POS no cuadra',d:`Las formas de pago suman ${fmt(q.suma)} y el POS dice ${fmt(ps.total)}`});
    if(am)out.push({cl:'ojo',ic:'nota',t:`Además hay ${fmt(am)} anotados a mano`,d:'Si es lo mismo que mandó el POS, borralo (tocá la forma de pago para verlo).'});
    if(ps.anuladas&&ps.anuladas.n)out.push({cl:'ojo',ic:'borrar',t:`${ps.anuladas.n===1?'1 tiquete anulado':ps.anuladas.n+' tiquetes anulados'} (${fmt(ps.anuladas.total)})`,d:'Revisá en el POS por qué se anularon'});
    if(ps.descuentos)out.push({cl:'info',ic:'precio',t:`Descuentos del día: ${fmt(ps.descuentos)}`,d:'Lo que se rebajó en los tiquetes'});
  }
  if(f===h){
    const venc=deben.filter(x=>x.dueDate&&x.dueDate<h);
    if(venc.length)out.push({cl:'ojo',ic:'clientes',t:venc.length===1?`${venc[0].concept||'Un cliente'} ya debía pagar ${fmt(venc[0].amount)}`:`${venc.length} fiados ya debían pagarse (${fmt(sumar(venc,x=>x.amount))})`,
      d:venc.length===1?`Quedó en pagar el ${diaCorto(venc[0].dueDate)}`:yLista(venc.map(x=>x.concept||'Cliente'))});
  }
  const orden={mal:0,ojo:1,bien:2,info:3};
  return out.sort((a,b)=>orden[a.cl]-orden[b.cl]);
}
window.Ventas={paraRevisar:f=>paraRevisar(f,posDe(f),u.fiadosPendientes().filter(x=>x.date!==f))};

/* ----- piezas ----- */
function posHTML(f,ps){
  // Realtime lo despierta al instante y el respaldo revisa como máximo cada
  // 750 ms cuando la conexión en vivo no está disponible.
  const traer=f===u.hoy()&&PU&&PU.cargarNube?`<p class="cv-traer"><button type="button" class="cx-enlace" data-cx="cv-traer">${ic('nube',15)}<span>Traer lo último del POS</span></button><small>${PU.traido&&PU.traido()?'Revisado a las '+hora(PU.traido())+' · ':''}se revisa en menos de 1 segundo</small></p>`:'';
  if(ps){
    const q=cuadraPos(ps);
    return`<p class="cx-pos cv-pos ${q.calza?'bien':'mal'}">${ic(q.calza?'listo':'alerta',16)}<span>${q.calza?'Llegó solo del POS y cuadra':'El POS no cuadra'} · ${ps.n} tiquete${ps.n===1?'':'s'}</span></p>`+traer;
  }
  if(f>u.hoy())return'';
  const con=PU&&PU.posConectado&&PU.posConectado(TIENDA);
  return`<p class="cx-pos cv-pos espera">${ic('nube',16)}<span>${con?'Las ventas llegan solas del POS: de este día todavía no ha llegado nada.':'Las ventas llegan solas del POS cuando esté conectado; mientras tanto se anotan aquí.'}</span></p>`+traer;
}
function subMetodo(m,D,ps,soloPos,n){
  if(m.k==='sinpe'&&ps&&ps.sinpePara&&Object.keys(ps.sinpePara).length)return'Le llegaron a: '+Object.entries(ps.sinpePara).map(([k,x])=>`${esc(k)} ${fmt(x)}`).join(' · ');
  if(m.k==='card'&&m.v)return`Quedan ${fmt(D.datafonoNeto)} después del ${D.cardFeePct}% de comisión`;
  if(m.k==='fiado'&&m.v)return'Vendido, todavía por cobrar';
  if(soloPos)return m.v?'Del POS':'Nada este día';
  return n?`${n} ${n===1?'renglón':'renglones'}`:'Tocá para anotar';
}
// una forma de pago: su monto, qué parte de las ventas es y su barrita; al tocarla, sus renglones
function filaMetodo(m,D,ps,soloPos,L,max,tot){
  const mios=L.filter(r=>r.campo===m.k),n=mios.filter(r=>!(r.tipo==='auto'&&(r.fuera||r.tapado))).length;
  const ab=E.abiertos.has('cvm:'+m.k),pct=m.v>0?Math.max(3,Math.round(m.v/max*100)):0,parte=tot>0&&m.v>0?Math.round(m.v/tot*100):0;
  const det=ab?`<div class="cm-q-d">${mios.map(r=>u.tarjetaRenglon(r,'ing')).join('')||`<p class="cx-nota">${soloPos?'Nada de esto este día.':'Todavía no hay nada anotado.'}</p>`}
    ${soloPos?'':`<button type="button" class="cx-segundo cv-anotar" data-cx="anotar" data-g="ing" data-c="${m.k}">${ic('mas',18)} Anotar ${esc(m.t.toLowerCase())} a mano</button>`}</div>`:'';
  return`<article class="cm-q cv-m${ab?' open':''}${m.v?'':' cero'}" data-m="${m.k}">
    <button type="button" class="cm-q-b" data-cx="cv-m" data-k="${m.k}" aria-expanded="${ab}">
      <span class="cm-q-t cv-t"><span class="cv-ico" aria-hidden="true">${ic(m.ic,18)}</span><span class="cv-n"><b>${m.t}</b><small>${subMetodo(m,D,ps,soloPos,n)}</small></span></span>
      <b class="cm-q-m">${fmt(m.v)}${parte?`<small>${parte} %</small>`:''}</b>
      <span class="cm-q-v" aria-hidden="true">${ic('bajar',18)}</span>
      <span class="cm-q-bar" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </button>${det}
  </article>`;
}
// (dueño, 2026-11-29) «en dos columnas, cada una según el departamento»: Verdurería y Bodega, como las manda el POS
// (cada tiquete repartido según lo que llevó de cada una; las dos suman exacto lo vendido)
const DEPS=[{k:'verduleria',t:'Verdurería',ic:'canasta'},{k:'bodega',t:'Bodega',ic:'tienda'}];
const MET_POS=[['efectivo','Efectivo'],['sinpe','SINPE'],['tarjeta','Tarjeta'],['fiado','Fiado']];
function depsHTML(ps){
  const dp=ps&&ps.departamentos;if(!dp)return ps?'<p class="cx-nota cv-sin-dep">Por departamento (Verdurería y Bodega) sale cuando el POS se actualice a la versión nueva.</p>':'';
  const tot=DEPS.reduce((t,d)=>t+Math.round(num((dp[d.k]||{}).total)),0);
  return`<div class="cv-deps">${DEPS.map(d=>{
    const x=dp[d.k]||{},t=Math.round(num(x.total)),pct=tot>0?Math.round(t/tot*100):0,mx=Math.max(1,...MET_POS.map(([k])=>num(x[k])));
    return`<section class="cv-dep cv-dep-${d.k}${t?'':' cero'}" aria-label="${d.t}">
      <header><span class="cv-dep-i" aria-hidden="true">${ic(d.ic,18)}</span><b>${d.t}</b></header>
      <p class="cv-dep-m"><span>${fmt(t)}</span><small>${pct} %</small></p>
      <ul>${MET_POS.map(([k,n])=>{const v=Math.round(num(x[k]));return`<li class="${v?'':'cero'}"><span>${n}</span><b>${fmt(v)}</b><i aria-hidden="true"><s style="width:${v>0?Math.max(4,Math.round(v/mx*100)):0}%"></s></i></li>`;}).join('')}</ul>
      <small class="cv-dep-n">${num(x.n)?`${x.n} tiquete${x.n===1?'':'s'}`:'Ningún tiquete'}</small>
    </section>`;}).join('')}</div>`;
}
function metodosHTML(D,ps,soloPos,L){
  const ms=MET.map(m=>({...m,v:valor(D,m.k)})),tot=ms.reduce((t,m)=>t+m.v,0),max=Math.max(1,...ms.map(m=>m.v));
  const tq=ps&&ps.n?`<p class="cv-tq">${ps.n} tiquete${ps.n===1?'':'s'} · ${fmt(Math.round(ps.total/ps.n))} por tiquete</p>`:'';
  const viejos=VIEJOS.filter(c=>valor(D,c.k)),dep=depsHTML(ps);
  return`<h2 class="cx-h2">¿Cómo se vendió?</h2>${tq}${dep}
  ${ps&&ps.departamentos?'<p class="cv-juntas">Las dos juntas, por forma de pago · tocá una para ver el detalle</p>':''}
  <div class="cm-qs">${ms.map(m=>filaMetodo(m,D,ps,soloPos,L,max,tot)).join('')}</div>
  ${viejos.length?`<p class="cx-nota">${viejos.map(c=>`${c.t}: ${c.resta?'−':''}${fmt(valor(D,c.k))}`).join(' · ')} (de registros anteriores).</p>`:''}`;
}
function debenHTML(deben){
  if(!deben.length)return'';
  const todo=E.abiertos.has('cv:deben')||deben.length<=VER+1,V=todo?deben:deben.slice(0,VER);
  return`<h2 class="cx-h2">Te deben de otros días <span>${fmt(sumar(deben,x=>x.amount))}</span></h2>
  <div class="cx-lista cv-deben">${V.map(x=>`<article class="cx-renglon"><div class="cx-renglon-b"><span class="cx-ico" aria-hidden="true">${ic('clientes',20)}</span><span class="cx-renglon-t"><b>${esc(x.concept||'Cliente')}</b><small>Fiado el ${diaCorto(x.date)} de ${mes(x.date)}${x.dueDate?' · paga el '+diaCorto(x.dueDate):''}${x.abonado?` · ya abonó ${fmt(x.abonado)} de ${fmt(x.original)}`:''}</small></span><span class="cx-renglon-m">${x.dueDate&&x.dueDate<u.hoy()?'<span class="cx-marca ojo">Atrasado</span>':''}<b>${fmt(x.amount)}</b></span></div>
    <button type="button" class="cx-enlace cx-cobro" data-cx="fiado-cobro" data-id="${esc(x.id)}" data-f="${x.date}">Marcar que ya pagó</button></article>`).join('')}</div>
  ${deben.length>VER+1?`<button type="button" class="cx-enlace cm-rev-mas" data-cx="cv-deben">${todo?'Ver menos':`Ver ${deben.length-VER} más`}</button>`:''}
  <button type="button" class="cm-ir" data-cx="ir" data-v="fiados"><span class="cm-ir-i" aria-hidden="true">${ic('libro',20)}</span><span class="cm-ir-t"><b>Todos los fiados</b><small>Quién debe, su número, quién fió y quién ya pagó y cómo</small></span><span aria-hidden="true">${ic('siguiente',18)}</span></button>`;
}
function pagaronHTML(f,fp){
  if(!fp.length)return'';
  return`<h2 class="cx-h2">Pagaron fiados ${cuando(f)} <span>${fmt(sumar(fp,x=>x.monto))}</span></h2>
  <p class="cx-nota arriba">Es plata de ventas de otros días: entra ${cuando(f)}, pero no es venta nueva (ya se contó el día que se fió).</p>
  <div class="cx-lista">${fp.map(x=>`<article class="cx-renglon"><div class="cx-renglon-b"><span class="cx-ico" aria-hidden="true">${ic('clientes',20)}</span><span class="cx-renglon-t"><b>${esc(x.cliente||'Cliente')}</b><small>${x.metodo==='efectivo'?'En efectivo: entró al cajón':x.metodo==='sinpe'?'Por SINPE':'Con tarjeta'}${x.h?' · '+esc(x.h):''}${x.cajero?' · recibió '+esc(x.cajero):''}</small></span><span class="cx-renglon-m"><span class="cx-marca bien">Pagó</span><b>${fmt(x.monto)}</b></span></div></article>`).join('')}</div>`;
}

// (2026-11-30) el dueño: «toda la información debería salir en el Control… no debería ir al POS para verla» y «que el
// usuario que lo vendió se identifique, porque ese es el responsable». Quién vendió cuánto, y cada factura con su detalle.
const METN={efectivo:'Efectivo',sinpe:'SINPE',tarjeta:'Tarjeta',fiado:'Fiado',mixto:'En dos partes',otros:'Otro'};
const cantF=(q,u)=>{const n=(+q||0).toLocaleString('es-CR',{maximumFractionDigits:3}),k=String(u||'').toLowerCase();
  return k==='kg'?n+' kg':k==='caja'?n+(+q===1?' caja':' cajas'):k==='litro'?n+' L':n+' ×';};
const FAC_VER=5;
// una línea de la factura: [índice en productos, cantidad, cobrado] · [nombre, cantidad, unidad, cobrado] · {n,q,u,s}
function linea(x,P){
  if(Array.isArray(x)){if(typeof x[0]==='number'){const p=P[x[0]]||{};return{n:p.n||'Producto',u:p.u||'',q:x[1],s:x[2]};}return{n:x[0],q:x[1],u:x[2],s:x[3]};}
  return x||{};
}
function factura(t,P){
  const k='cvf:'+(t.n||'')+':'+(t.h||''),ab=E.abiertos.has(k),it=(Array.isArray(t.it)?t.it:[]).map(x=>linea(x,P||[]));
  return`<article class="cv-fac${ab?' open':''}">
    <button type="button" class="cv-fac-b" data-cx="cv-f" data-k="${esc(k)}" aria-expanded="${ab}">
      <span class="cv-fac-h">${esc(t.h||'')}</span>
      <span class="cv-fac-t"><b>${t.cl?esc(t.cl):'Factura '+esc(t.n||'')}</b><small>${t.cl?'Factura '+esc(t.n||'')+' · ':''}${esc(METN[t.m]||t.m||'')}${t.c?' · vendió '+esc(t.c):''}</small></span>
      <b class="cv-fac-m">${fmt(t.t)}</b><span class="cm-q-v" aria-hidden="true">${ic('bajar',16)}</span>
    </button>
    ${ab?`<div class="cv-fac-d">${it.length?`<ul>${it.map(i=>`<li><span>${esc(cantF(i.q,i.u))} ${esc(i.n)}</span><b>${fmt(i.s)}</b></li>`).join('')}</ul>`:'<p class="cx-nota">El detalle de esta factura sale cuando el POS se actualice a la versión nueva.</p>'}
      ${num(t.d)?`<p class="cv-fac-x">Descuento: −${fmt(t.d)}</p>`:''}${t.sa?`<p class="cv-fac-x">SINPE a ${esc(t.sa)}</p>`:''}${t.p?`<p class="cv-fac-x">${['efectivo','sinpe','tarjeta'].filter(x=>num(t.p[x])).map(x=>METN[x]+' '+fmt(t.p[x])).join(' + ')}</p>`:''}</div>`:''}
  </article>`;
}
function facturasHTML(f){
  const T=PU&&PU.tiquetes?PU.tiquetes(f,TIENDA)||[]:[];if(!T.length)return'';
  const pd=PU&&PU.posDia?PU.posDia(f,TIENDA):null,PP=pd&&Array.isArray(pd.productos)?pd.productos:[];
  const pv=new Map();T.forEach(t=>{const k=String(t.c||'').trim()||'Sin nombre';const x=pv.get(k)||{n:k,t:0,q:0};x.t+=num(t.t);x.q++;pv.set(k,x);});
  const V=[...pv.values()].sort((a,b)=>b.t-a.t),tot=sumar(V,x=>x.t)||1;
  const ab=E.abiertos.has('cv:fac'),L=[...T].reverse(),ver=ab||L.length<=FAC_VER+1?L:L.slice(0,FAC_VER);
  return`<h2 class="cx-h2">¿Quién vendió?</h2>
  <div class="cv-quien">${V.map(x=>`<div class="cv-qv"><b>${esc(x.n)}</b><strong>${fmt(x.t)}</strong><small>${x.q} factura${x.q===1?'':'s'} · ${Math.round(x.t/tot*100)} %</small><i aria-hidden="true"><s style="width:${Math.max(4,Math.round(x.t/tot*100))}%"></s></i></div>`).join('')}</div>
  <p class="cx-nota cv-resp">Cada quien responde por lo que vendió: en el POS celular cada uno entra con su PIN.</p>
  <h2 class="cx-h2">Las facturas ${cuando(f)} <span>${T.length}</span></h2>
  <div class="cv-facs">${ver.map(t=>factura(t,PP)).join('')}</div>
  ${L.length>FAC_VER+1?`<button type="button" class="cx-enlace cm-rev-mas" data-cx="cv-fac">${ab?'Ver menos':`Ver las ${L.length}`}</button>`:''}`;
}

/* ----- la pantalla ----- */
function vVentas(){
  const D=u.dia(),f=D.date,ms=x=>typeof x.at==='number'?x.at:(Date.parse(x.at)||0),L=u.renglones(f,'ing').sort((a,b)=>ms(b)-ms(a));
  const ps=posDe(f),soloPos=!!ps,deben=u.fiadosPendientes().filter(x=>x.date!==f);
  const fp=PU&&PU.fiadoPagos?PU.fiadoPagos(f,TIENDA)||[]:[];
  const pz=PZ(),t=Math.round(num(D.ventas)),R=f>u.hoy()?[]:paraRevisar(f,ps,deben);
  const val=d=>d.ventas;
  return u.barra()+u.tiraDias()+u.cabeza(u.diaLargo(f),'Ventas',col(D.ventas),pz?pz.comparaHTML(t,pz.loNormal(f,val)):'','ing')+`
  ${posHTML(f,ps)}
  ${pz?pz.semanaBarras(f,val,'Lo vendido cada día de la semana'):''}
  ${u.ranuraDe('ingresos:arriba')}
  ${R.length&&pz?pz.revisarHTML(R):''}
  ${metodosHTML(D,ps,soloPos,L)}
  ${facturasHTML(f)}
  ${R.length||num(D.ventas)?`<button type="button" class="cm-ir" data-cx="ir" data-v="productos"><span class="cm-ir-i" aria-hidden="true">${ic('canasta',20)}</span><span class="cm-ir-t"><b>¿Qué dejó cada producto?</b><small>Lo vendido, menos lo que costó, lo botado y su parte de los gastos</small></span><span aria-hidden="true">${ic('siguiente',18)}</span></button>`:''}
  ${debenHTML(deben)}
  ${pagaronHTML(f,fp)}
  ${u.ranuraDe('ingresos:abajo')}
  ${soloPos?'':`<div class="cx-pie" data-ui-abajo><button type="button" class="cx-accion" data-cx="anotar" data-g="ing"><span>Anotar un ingreso a mano</span>${u.flecha('mas')}</button></div>`}`;
}
u.vista('ingresos',vVentas);

// el cuadro del Inicio: también dice cuántas cosas hay para revisar
u.cuadro({id:'ingresos',orden:20,vista:'ingresos',tono:'ing',icono:'efectivo',nombre:'Ventas',dato:D=>{
  let n=0;try{n=D.date>u.hoy()?0:window.Ventas.paraRevisar(D.date).filter(r=>r.cl==='mal'||r.cl==='ojo').length;}catch(e){}
  return{num:col(D.ventas),sub:'vendido '+cuando(D.date)+(n?` · ${n} para revisar`:'')};
}});

u.acciones({
  'cv-m':d=>{const k='cvm:'+d.k;E.abiertos.has(k)?E.abiertos.delete(k):E.abiertos.add(k);u.pintar();},
  'cv-deben':()=>{E.abiertos.has('cv:deben')?E.abiertos.delete('cv:deben'):E.abiertos.add('cv:deben');u.pintar();},
  'cv-fac':()=>{E.abiertos.has('cv:fac')?E.abiertos.delete('cv:fac'):E.abiertos.add('cv:fac');u.pintar();},
  'cv-f':d=>{E.abiertos.has(d.k)?E.abiertos.delete(d.k):E.abiertos.add(d.k);u.pintar();},
  'cv-traer':async()=>{
    const t=document.querySelector('[data-cx="cv-traer"] span');if(t)t.textContent='Trayendo…';
    let cambio=false;try{cambio=await (PU.cargarPosNube?PU.cargarPosNube():PU.cargarNube());}catch(e){}
    if(!cambio)u.pintar();   // si llegó algo nuevo, el Control ya se redibujó solo
  },
});
});
})();
