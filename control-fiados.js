// control-fiados.js — todos los fiados en un solo lugar (2026-11-30). El dueño: «una sección donde estén todos los fiados,
// para que una vez que cancelen poder quitarlos de la lista, y que diga también el método de pago que hicieron».
//   Arriba y centrado: cuánto se debe en total y cuántos clientes. «Por cobrar»: un cliente por tarjeta, con su número,
//   cada fiado (día, factura, quién fió) y «Ya pagó todo» (pregunta UNA vez cómo pagó). «Ya pagaron»: cada pago con su
//   forma de pago, el día y quién lo recibió; lo marcado aquí se puede deshacer («Todavía debe»).
// Los fiados salen solos del POS (con nombre y número, obligatorios al fiar) y de lo anotado a mano. Las cuentas son las
// mismas de siempre (fiadosPendientes de control-cuadros.js); marcar un pago usa la misma regla (fiadoCobro): si pagó en
// efectivo, entra al cajón de hoy sin ser venta nueva.
(function(){
'use strict';
if(typeof clComputeWeek!=='function')return;
const PU=window.AramoPuente||null;

(window.CX_MODULOS=window.CX_MODULOS||[]).push(u=>{
const {col,ic,sumar,diaCorto,mes,hora}=u;
const E=u.estado;
const COMO={efectivo:'En efectivo',sinpe:'Por SINPE',tarjeta:'Con tarjeta'};
const telTxt=t=>t&&t.length===8?t.slice(0,4)+'-'+t.slice(4):'';
const clave=n=>String(n||'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').replace(/\s+/g,' ');
const VER_PAG=6;

// los que deben, juntos por cliente (el número y quién fió vienen del POS)
function grupos(){
  const extra=new Map();
  try{if(PU&&PU.fiadosTodos)PU.fiadosTodos(TIENDA).forEach(r=>extra.set(r.id,r));}catch(e){}
  const m=new Map();
  u.fiadosPendientes().forEach(x=>{
    const e=extra.get(x.id)||{},y={...x,tel:x.tel||e.tel||'',cajero:x.cajero||e.cajero||'',responsable:x.responsable||x.fiadoPor||x.vendedor||e.responsable||e.vendedor||e.cajero||''},k=clave(y.concept)||'cliente';
    const g=m.get(k)||{k,n:String(y.concept||'Cliente').trim()||'Cliente',tel:'',L:[],total:0,desde:y.date};
    g.L.push(y);g.total+=num(y.amount);if(!g.tel&&y.tel)g.tel=y.tel;if(y.date<g.desde)g.desde=y.date;m.set(k,g);
  });
  return[...m.values()].sort((a,b)=>b.total-a.total||a.desde.localeCompare(b.desde));
}
// los que ya pagaron (últimos 45 días): lo marcado aquí y lo que recibió el POS
function pagados(){
  const out=[],hace=clDateAdd(u.hoy(),-45);
  Object.entries(data.fiadoComo||{}).forEach(([id,x])=>{
    if(!x)return;const f=String(x.at||'').slice(0,10)||x.f||'';if(f<hace)return;
    out.push({id,cliente:x.cliente||'Cliente',monto:num(x.monto),como:x.como,f,h:x.at?hora(x.at):'',por:x.recibio||x.por||'',aqui:true,fid:x.f||f});
  });
  try{if(PU&&PU.fiadoPagosTodos)PU.fiadoPagosTodos(TIENDA).forEach(p=>{if(p.date>=hace)out.push({cliente:p.cliente||'Cliente',monto:num(p.monto),como:p.metodo,f:p.date,h:p.h||'',por:p.recibio||p.cajero||'',aqui:false});});}catch(e){}
  return out.sort((a,b)=>(b.f+(b.h||'')).localeCompare(a.f+(a.h||'')));
}
const diaTxt=f=>`${diaCorto(f)} de ${mes(f)}`;
const atrasado=g=>g.desde<=clDateAdd(u.hoy(),-15);
function tarjeta(g){
  const varios=g.L.length>1;
  const wa=g.tel?`https://wa.me/506${g.tel}?text=${encodeURIComponent(`Hola ${g.n}, le saluda ARAMO. Le recordamos que tiene pendiente ${fmt(g.total)} de fiado. ¡Muchas gracias!`)}`:'';
  return`<article class="cf-cli${atrasado(g)?' viejo':''}">
    <header class="cf-cab"><span class="cf-av" aria-hidden="true">${esc(g.n.slice(0,1).toUpperCase())}</span>
      <span class="cf-q"><b>${esc(g.n)}</b><small>${g.tel?telTxt(g.tel):'<em>Sin número</em>'} · ${g.L.length} fiado${varios?'s':''} · desde el ${diaTxt(g.desde)}</small></span>
      <strong class="cf-m">${fmt(g.total)}</strong></header>
    <ul class="cf-fiados">${g.L.map(x=>`<li><span>${diaTxt(x.date)}${x.n?' · factura '+esc(x.n):''}${x.responsable||x.fiadoPor||x.cajero?' · fiado por '+esc(x.responsable||x.fiadoPor||x.cajero):''}${x.abonado?` · ya abonó ${fmt(x.abonado)}`:''}${x.dueDate&&x.dueDate<u.hoy()?' · <em>atrasado</em>':''}</span><b>${fmt(x.amount)}</b>${varios?`<button type="button" class="cx-enlace" data-cx="fiado-cobro" data-id="${esc(x.id)}" data-f="${x.date}">Pagó este</button>`:''}</li>`).join('')}</ul>
    <div class="cf-acc"><button type="button" class="cx-accion cf-todo" data-cx="cf-todo" data-k="${esc(g.k)}"><span>Ya pagó${varios?' todo':''} · ${fmt(g.total)}</span>${ic('listo',18)}</button>
      ${wa?`<a class="cx-segundo cf-wa" href="${wa}" target="_blank" rel="noopener">${ic('mensaje',18)} Recordarle por WhatsApp</a>`:''}</div>
  </article>`;
}
function pagadoHTML(x){
  return`<li class="cf-pag"><span class="cf-pag-t"><b>${esc(x.cliente)}</b><small>${esc(COMO[x.como]||x.como||'Pagó')} · ${diaTxt(x.f)}${x.h?' '+esc(x.h):''}${x.por?' · recibió '+esc(x.por):''}${x.aqui?'':' · en el POS'}</small></span>
    <b>${fmt(x.monto)}</b>${x.aqui?`<button type="button" class="cx-enlace" data-cx="fiado-cobro" data-id="${esc(x.id)}" data-f="${x.fid}">Todavía debe</button>`:''}</li>`;
}
function vFiados(){
  const G=grupos(),tot=sumar(G,g=>g.total),P=pagados(),viejos=G.filter(atrasado);
  const ab=E.abiertos.has('cf:pag'),Pv=ab||P.length<=VER_PAG+1?P:P.slice(0,VER_PAG);
  const pie=G.length?`${G.length} ${G.length===1?'cliente debe':'clientes deben'}${viejos.length?` · ${viejos.length} desde hace más de 15 días`:''}`:'Nadie debe nada';
  return u.barra()+u.cabeza('Todos los días','Fiados',col(tot),pie,'ing')+`
  ${G.length?`<h2 class="cx-h2">Por cobrar <span>${fmt(tot)}</span></h2><div class="cf-lista">${G.map(tarjeta).join('')}</div>`
    :u.vacio('Nadie debe nada. Cuando se fíe en el POS, sale aquí solo con el nombre y el número del cliente.')}
  ${P.length?`<h2 class="cx-h2">Ya pagaron <span>${fmt(sumar(P,x=>x.monto))}</span></h2>
    <ul class="cf-pagos">${Pv.map(pagadoHTML).join('')}</ul>
    ${P.length>VER_PAG+1?`<button type="button" class="cx-enlace cm-rev-mas" data-cx="cf-pag">${ab?'Ver menos':`Ver los ${P.length}`}</button>`:''}`:''}
  <p class="cx-nota cf-regla">Al fiar en el POS celular siempre se piden el nombre y el número del cliente, y queda quién fió. Si pagó en efectivo, entra al cajón de hoy (no es venta nueva).</p>`;
}
u.vista('fiados',vFiados);

u.cuadro({id:'fiados',orden:22,vista:'fiados',tono:'ing',icono:'libro',nombre:'Fiados',dato:()=>{
  const G=grupos(),t=sumar(G,g=>g.total);
  return{num:col(t),sub:G.length?`${G.length} ${G.length===1?'cliente debe':'clientes deben'}`:'Nadie debe',clase:G.some(atrasado)?'ojo':''};
}});

u.acciones({
  'cf-todo':async d=>{
    const g=grupos().find(x=>x.k===d.k);if(!g)return;
    const como=await AramoUI.elegir({titulo:`¿Cómo pagó ${g.n}?`,texto:`${fmt(g.total)}${g.L.length>1?` · ${g.L.length} fiados`:''}`,
      opciones:[{v:'efectivo',t:'En efectivo',sub:'Entró al cajón hoy: sube lo que debe haber (no es venta nueva)'},{v:'sinpe',t:'Por SINPE',sub:'No toca el cajón'},{v:'tarjeta',t:'Con tarjeta',sub:'No toca el cajón'}]});
    if(!como)return;
    for(const x of g.L)await u.fiadoCobro({id:x.id,f:x.date},como);
    u.pintar();
  },
  'cf-pag':()=>{E.abiertos.has('cf:pag')?E.abiertos.delete('cf:pag'):E.abiertos.add('cf:pag');u.pintar();},
});
});
})();
