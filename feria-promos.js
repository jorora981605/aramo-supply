/* feria-promos.js — Lo que ve el cliente en La Feria (2026-12-02). Reglas: aramo-promos.js.
   · La promesa ARAMO, arriba en el Inicio: precio de la tienda, pagás lo que pesó, nada se cambia sin permiso
     y «¿llegó feo? te lo reponemos».
   · Una tarjeta de promo en el Inicio (la que más le sirve ahora): raspadita por raspar, premio ganado,
     lo que se le repone, el regalo del primer pedido o cómo se gana una raspadita.
   · En «Tu canasta»: lo que lleva este pedido de regalo y cuánto falta para el envío gratis o la raspadita.
   · En «Tu pedido»: los regalos, la raspadita (se raspa con el dedo) y el aviso «¿Algo llegó feo?».
   · ?de=caja-moravia (el QR de la caja o de la bolsa): queda anotado de dónde llegó el cliente.
   canasta.js llama a FeriaPromos.* (hooks) y le presta lo suyo en window.FeriaApp. */
(function(){
'use strict';
const P=window.AramoPromos,N=window.AramoNube;
if(!P||!N)return;
const A=()=>window.FeriaApp||null;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $c=n=>N.colones(n);
const LS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v??d;}catch{return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch{}}};
const fecha=ms=>new Date(ms).toLocaleDateString('es-CR',{day:'numeric',month:'long',timeZone:'America/Costa_Rica'});
const reduce=()=>window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

// ── De dónde llegó (QR de la caja, de la bolsa…) ──
(function(){
  const de=String(new URLSearchParams(location.search).get('de')||'').replace(/[^a-z0-9_-]/gi,'').slice(0,32);
  if(!de)return;
  LS.set('cn_origen',{de,at:Date.now()});
  try{if(!sessionStorage.getItem('cn_origen_visto')){sessionStorage.setItem('cn_origen_visto','1');setTimeout(()=>A()?.track?.('qr_visita',{de}),0);}}catch{}
  // El QR de la caja (o la bolsa) de una tienda abre La Feria ya con esa tienda escogida
  const k=/angeles/i.test(de)?'angeles':/moravia/i.test(de)?'moravia':'';
  if(k)document.addEventListener('DOMContentLoaded',()=>setTimeout(()=>{const a=A();
    if(a&&a.C?.retiro&&a.C.retiro.suc!==k&&!a.C.cambio&&a.suc?.(k))a.hacer('suc',{dataset:{k}});},0));
})();
function origen(){const o=LS.get('cn_origen',null);return o&&o.de&&Date.now()-(+o.at||0)<30*864e5?o.de:'';}

const raspadas=()=>LS.get('cn_raspadas',{});
const avisos=()=>LS.get('cn_reclamos',{});
const pedidos=()=>{try{return A()?.misPedidos?.()||[];}catch{return[];}};
const cuenta=()=>!!A()?.cuentaActiva?.();
// Lo que llevaría el pedido que se está armando ahora
function estado(){
  const a=A();if(!a)return{promos:[],reponer:[],envioGratis:null};
  if(a.C?.cambio||a.unir?.())return{promos:[],reponer:[],envioGratis:null};
  return P.paraPedido(pedidos(),{envio:!!a.esEnvio?.(),total:+a.cestaTotal?.()||0,cuenta:cuenta()});
}
function envioGratis(){const a=A();if(!a?.esEnvio?.())return null;return estado().envioGratis||null;}
const hojasDobles=()=>estado().promos.some(p=>p.k==='raspa'&&p.premio==='hojas2'&&!p.comoRegalo);

// ── La promesa (arriba del Inicio) ──
function promesa(){
  if(!P.cfg().promesa)return '';
  return `<button type="button" class="pm-promesa" data-act="pm-promesa" aria-label="La promesa ARAMO: ver qué significa">
    <span><i aria-hidden="true">🏷️</i>Precio de la tienda</span><span><i aria-hidden="true">⚖️</i>Pagás lo que pesó</span><span><i aria-hidden="true">🔁</i>¿Llegó feo? Se repone</span></button>`;
}
// ── La tarjeta de promo del Inicio (una, la que más le sirve ahora; dos si además se le debe algo) ──
function inicio(){
  const c=P.cfg(),L=pedidos(),out=[],R=raspadas();
  const rs=P.raspaditas(L,c).filter(r=>!r.usada&&!r.vencida);
  const porRaspar=rs.find(r=>!R[r.de]);
  const ganada=rs.find(r=>R[r.de]);
  const rep=P.reposiciones(L);
  if(porRaspar)out.push(`<button type="button" class="pm-card oro" data-act="pm-raspa" data-id="${esc(porRaspar.de)}"><span class="pm-e" aria-hidden="true">🎟️</span><span class="pm-t"><b>¡Tenés una raspadita!</b><small>Raspala con el dedo y mirá qué ganaste para tu próximo pedido.</small></span><span class="pm-go">Raspar</span></button>`);
  else if(ganada)out.push(`<button type="button" class="pm-card gano" data-act="pm-promos"><span class="pm-e" aria-hidden="true">${ganada.premio.e}</span><span class="pm-t"><b>Ganaste: ${esc(ganada.premio.corto)}</b><small>Se usa solo en tu próximo pedido · vence el ${esc(fecha(ganada.vence))}.</small></span><span class="pm-go" aria-hidden="true">›</span></button>`);
  if(rep.length){const it=rep.flatMap(r=>r.items);out.push(`<button type="button" class="pm-card verde" data-act="pm-promos"><span class="pm-e" aria-hidden="true">🔁</span><span class="pm-t"><b>Te debemos ${esc(listaCorta(it))}</b><small>Va gratis en tu próximo pedido. Nada que hacer: sale solo.</small></span><span class="pm-go" aria-hidden="true">›</span></button>`);}
  if(!out.length){
    const b=c.bienvenida,primero=P.primerPedido(L);
    if(b.activa&&primero&&cuenta())out.push(`<button type="button" class="pm-card regalo" data-act="pm-promos"><span class="pm-e" aria-hidden="true">🎁</span><span class="pm-t"><b>Tu primer pedido va con regalo</b><small>Envío gratis + ${esc(b.regalo.toLowerCase())}${+b.minimo?` en pedidos desde ${$c(b.minimo)}`:''}.</small></span><span class="pm-go" aria-hidden="true">›</span></button>`);
    else if(b.activa&&primero)out.push(`<button type="button" class="pm-card regalo" data-act="perfil"><span class="pm-e" aria-hidden="true">🎁</span><span class="pm-t"><b>Primer pedido: envío gratis + fruta sorpresa</b><small>Entrá o creá tu cuenta y te lo dejamos listo${+b.minimo?` (pedidos desde ${$c(b.minimo)})`:''}.</small></span><span class="pm-go">Entrar</span></button>`);
    else if(c.raspa.activa)out.push(`<button type="button" class="pm-card oro suave" data-act="pm-promos"><span class="pm-e" aria-hidden="true">🎟️</span><span class="pm-t"><b>Cada pedido trae una raspadita digital</b><small>Se raspa aquí, con el dedo. En pedidos desde ${$c(c.raspa.minimo)}: fruta sorpresa, hojas dobles, envío gratis… o la canasta sorpresa.</small></span><span class="pm-go" aria-hidden="true">›</span></button>`);
  }
  return out.length?`<div class="pm-inicio">${out.join('')}</div>`:'';
}
function listaCorta(items){
  const t=(items||[]).map(i=>`${i.q&&i.u?A()?.qtxt?.(i.q,i.u)+' de ':''}${String(i.n||'').toLowerCase()}`);
  return t.length>2?t.slice(0,2).join(', ')+' y '+(t.length-2)+' más':t.join(' y ');
}
function invitaTxt(){
  const b=P.cfg().bienvenida;
  return b.activa?`<b>Regalale a un vecino su primer envío</b><small>Su primer pedido por la app llega con envío gratis y una fruta sorpresa.</small>`:'';
}

// ── «Tu canasta»: lo que lleva este pedido y cuánto falta ──
function canasta(){
  const a=A();if(!a)return '';
  const c=P.cfg(),e=estado(),tot=+a.cestaTotal?.()||0,env=!!a.esEnvio?.(),L=[];
  e.promos.forEach(p=>{
    if(p.k==='bienvenida')L.push(`<li><span aria-hidden="true">🎁</span><span><b>Primer pedido</b> · ${p.envioGratis?'envío gratis y ':''}${esc(String(p.regalo).toLowerCase())}</span></li>`);
    if(p.k==='raspa'){const x=P.premio(p.premio);L.push(`<li><span aria-hidden="true">${p.comoRegalo?'🍓':x.e}</span><span><b>Tu raspadita</b> · ${p.comoRegalo?(x.k==='envio'?'fruta sorpresa (lo recogés: el envío gratis se cambia por fruta)':'fruta sorpresa (con cuenta serían hojas dobles)'):esc(x.corto.toLowerCase())}</span></li>`);}
  });
  e.reponer.forEach(r=>L.push(`<li><span aria-hidden="true">🔁</span><span><b>Reposición</b> · ${esc(listaCorta(r.items))}, gratis</span></li>`));
  // Lo que falta para ganar algo (empujoncito honesto)
  const nudges=[];
  const b=c.bienvenida;
  if(b.activa&&cuenta()&&P.primerPedido(pedidos())&&tot>0&&tot<+b.minimo)nudges.push(`Con <b>${$c(b.minimo-tot)}</b> más, tu primer pedido lleva ${env?'envío gratis y ':''}una fruta sorpresa.`);
  if(c.raspa.activa&&tot>0&&tot<+c.raspa.minimo)nudges.push(`Con <b>${$c(c.raspa.minimo-tot)}</b> más, este pedido trae una raspadita 🎟️.`);
  else if(c.raspa.activa&&tot>0)nudges.push('Este pedido trae una raspadita digital 🎟️: la raspás aquí cuando te llegue.');
  if(!L.length&&!nudges.length)return '';
  return `<section class="pm-lleva" aria-label="Regalos de este pedido">${L.length?`<p class="pm-lleva-t">🎁 Este pedido lleva de regalo</p><ul>${L.join('')}</ul>`:''}${nudges.map(n=>`<p class="pm-nudge">${n}</p>`).join('')}</section>`;
}
// Al enviar el pedido: lo que lleva, y el envío en ₡0 si va gratis (ARAMO pone todo el Uber)
function alPedir(envio){
  const e=estado();
  if(envio&&e.envioGratis){
    envio.gratis=e.envioGratis;envio.costo=0;envio.tienda=+envio.uberEst||0;envio.pct=0;delete envio.rango;
  }
  if(e.promos.length||e.reponer.length)A()?.track?.('promo_pedido',{promos:e.promos.map(p=>p.k+(p.premio?':'+p.premio:'')).join(','),reponer:e.reponer.length});
  return{promos:e.promos,reponer:e.reponer};
}

// ── «Tu pedido» ──
function lineas(o){
  const R=P.regalosDe(o).map(g=>`<div class="it regalo"><span class="e">🎁</span><span class="t"><b>${esc(g.q&&g.u?A()?.qtxt?.(g.q,g.u)+' · ':'')}${esc(g.n)}</b><small>${esc(g.por)}</small></span><span class="pz">Gratis</span><span class="ck"></span></div>`);
  const env=o?.retiro?.envio;
  if(env&&env.gratis)R.push(`<div class="it regalo"><span class="e">🛵</span><span class="t"><b>Envío Uber</b><small>${env.gratis==='bienvenida'?'Regalo de tu primer pedido':'Premio de tu raspadita'} · lo pone ARAMO</small></span><span class="pz">Gratis</span><span class="ck"></span></div>`);
  if(P.hojasDobles(o))R.push(`<div class="it regalo"><span class="e">🍃</span><span class="t"><b>Hojas dobles</b><small>Premio de tu raspadita · se suman al entregar</small></span><span class="pz">×2</span><span class="ck"></span></div>`);
  return R.join('');
}
function pedido(o){
  if(!o||o.estado==='cancelado')return '';
  const c=P.cfg(),out=[];
  const reg=P.regalosDe(o),env=o.retiro?.envio;
  if(o.estado!=='entregado'&&(reg.length||env?.gratis||P.hojasDobles(o))){
    const t=[...reg.map(g=>g.n),...(env?.gratis?['envío gratis']:[]),...(P.hojasDobles(o)?['hojas dobles']:[])];
    out.push(`<div class="pm-tu-regalo"><span aria-hidden="true">🎁</span><p><b>Tu pedido lleva de regalo</b>${esc(t.join(' · '))}</p></div>`);
  }
  if(o.estado==='entregado'){
    const r=P.raspaDe(o,c);
    if(r){
      const usados=P.usados(pedidos(),null),por=usados.get('raspa:'+o.id),hecha=!!raspadas()[o.id];
      if(!hecha&&!por&&!r.vencida)out.push(`<button type="button" class="pm-card oro grande" data-act="pm-raspa" data-id="${esc(o.id)}"><span class="pm-e" aria-hidden="true">🎟️</span><span class="pm-t"><b>Este pedido trae una raspadita</b><small>Raspala con el dedo: el premio es para tu próximo pedido.</small></span><span class="pm-go">Raspar</span></button>`);
      else out.push(`<div class="pm-card gano quieta"><span class="pm-e" aria-hidden="true">${r.premio.e}</span><span class="pm-t"><b>Tu raspadita: ${esc(r.premio.corto)}</b><small>${por?'Ya la usaste en tu pedido '+esc(por.ref):r.vencida?'Venció el '+esc(fecha(r.vence)):'Se usa sola en tu próximo pedido · vence el '+esc(fecha(r.vence))}.</small></span></div>`);
    }
    out.push(garantia(o,c));
  }
  return out.join('');
}
function garantia(o,c=P.cfg()){
  const g=c.garantia,rc=o.reclamo,av=avisos()[o.id];
  if(rc){
    const it=listaCorta(rc.items||[]);
    if(rc.estado==='reponer'){
      const por=P.usados(pedidos(),null).get('reponer:'+o.id);
      return `<div class="pm-gar ok"><b>✅ ${por?'Te lo repusimos':'Te lo reponemos'}</b><p>${esc(it)}${por?' fue gratis en tu pedido '+esc(por.ref)+'.':' va gratis en tu próximo pedido. Sale solo, no tenés que hacer nada.'}</p>${!por&&!(av&&av.cambio)?`<button type="button" class="link" data-act="pm-rec-plata" data-id="${esc(o.id)}">Prefiero que me devuelvan la plata</button>`:''}${!por&&av&&av.cambio?'<small>Pediste la plata: la tienda te avisa cuando te la devuelva.</small>':''}</div>`;
    }
    if(rc.estado==='devuelto')return `<div class="pm-gar ok"><b>✅ Te devolvimos ${$c(+rc.monto||0)}</b><p>Por ${esc(it)}${rc.como?' · '+esc(rc.como):''}. Gracias por avisarnos.</p></div>`;
    if(rc.estado==='rechazado')return `<div class="pm-gar"><b>La tienda revisó tu aviso</b><p>${esc(rc.motivo||'No le encontramos problema.')} Si querés hablarlo, escribinos por WhatsApp.</p></div>`;
  }
  if(av)return `<div class="pm-gar espera"><b>📨 Aviso enviado</b><p>La tienda lo está revisando. ${av.quiere==='plata'?'Pediste que te devuelvan la plata.':'Lo que llegó feo se repone gratis en tu próximo pedido.'}</p></div>`;
  if(!g.activa)return '';
  const en=P.entregadoEn(o),hasta=en+(+g.horas||48)*36e5;
  if(!en||Date.now()>hasta)return '';
  return `<div class="pm-gar"><b>¿Algo llegó feo?</b><p>Te lo reponemos gratis en tu próximo pedido. Si no lo querés, te devolvemos la plata. Avisá hasta el ${esc(fecha(hasta))}.</p><button type="button" class="btn ghost w" data-act="pm-reclamo" data-id="${esc(o.id)}">📷 Avisar a la tienda</button></div>`;
}

// ── Hojas (ventanas de abajo) ──
const CERRAR='<div class="sheet-grip"></div><button type="button" class="sheet-x" data-act="h-x" aria-label="Cerrar"><span aria-hidden="true">✕</span> Cerrar</button>';
function hoja(H,el){
  if(H.tipo==='pm-promesa'){el.innerHTML=CERRAR+hojaPromesa();el.dataset.pm='';return true;}
  if(H.tipo==='pm-promos'){el.innerHTML=CERRAR+hojaPromos();el.dataset.pm='';return true;}
  if(H.tipo==='pm-raspa'){
    if(el.dataset.pm==='raspa-'+H.id&&el.querySelector('.pm-ticket'))return true;   // no se reinicia mientras raspa
    el.innerHTML=CERRAR+hojaRaspa(H);el.dataset.pm='raspa-'+H.id;montarRaspa(el,H);return true;
  }
  if(H.tipo==='pm-reclamo'){el.innerHTML=CERRAR+hojaReclamo(H);el.dataset.pm='';ligarReclamo(el,H);return true;}
  return false;
}
function hojaPromesa(){
  const c=P.cfg(),g=c.garantia;
  return `<div class="pm-h"><p class="pm-kick">ARAMO · tu verdulería</p><h2>La promesa ARAMO</h2><p class="sub">Lo que no te da una app de reparto ni un súper.</p></div>
  <ol class="pm-lista">
    <li><span aria-hidden="true">🏷️</span><div><b>El mismo precio que en la tienda</b><p>Lo que ves en La Feria es lo que cobra la caja de tu tienda. Sin recargo por pedir desde la casa.</p></div></li>
    <li><span aria-hidden="true">⚖️</span><div><b>Pagás lo que pesó</b><p>La tienda pesa tu canasta y te manda el total exacto. Pagás después de confirmarlo, nunca antes.</p></div></li>
    <li><span aria-hidden="true">🙋</span><div><b>Nada se cambia sin tu permiso</b><p>Si algo no hay, vos decidís: que te pregunten, algo parecido o quitarlo.</p></div></li>
    <li><span aria-hidden="true">🥑</span><div><b>Escogido como para vos</b><p>Escribile al verdulero cómo lo querés: «maduros para hoy», «pintones», «grandes».</p></div></li>
    ${g.activa?`<li><span aria-hidden="true">🔁</span><div><b>¿Llegó algo feo? Te lo reponemos</b><p>Avisá con una foto en las ${+g.horas||48} horas siguientes. Va gratis en tu próximo pedido, o te devolvemos la plata.</p></div></li>`:''}
  </ol>
  <p class="pm-pie"><a href="condiciones.html" target="_blank" rel="noopener">Condiciones</a></p>`;
}
function promosResumen(c,yaArriba){
  const L=[],calma=document.documentElement.classList.contains('calma');
  if(c.bienvenida.activa&&!(calma&&yaArriba))L.push(`<li><span aria-hidden="true">🎁</span><div><b>Primer pedido con regalo</b><p>Envío gratis (si es a domicilio) y ${esc(c.bienvenida.regalo.toLowerCase())}${+c.bienvenida.minimo?`, en pedidos desde ${$c(c.bienvenida.minimo)}`:''}. Con tu cuenta.</p></div></li>`);
  if(c.raspa.activa&&calma)L.push(`<li><span aria-hidden="true">🎟️</span><div><b>Raspadita digital</b><p>Cada pedido entregado desde ${$c(c.raspa.minimo)} trae una. Se raspa aquí: no lleva papel.</p><details class="ca-fe-como"><summary>Ver premios</summary><p>Puede tocarte: ${P.PREMIOS.map(p=>p.e+' '+esc(p.corto.toLowerCase())).join(', ')}. El premio se usa solo en el pedido siguiente (${+c.raspa.dias||30} días).</p></details></div></li>`);
  else if(c.raspa.activa)L.push(`<li><span aria-hidden="true">🎟️</span><div><b>Raspadita digital</b><p>Se raspa aquí, en tu teléfono: no lleva papel. Cada pedido entregado desde ${$c(c.raspa.minimo)} trae una. Premios: ${P.PREMIOS.map(p=>p.e+' '+esc(p.corto.toLowerCase())).join(', ')}. El premio se usa solo en el pedido siguiente (${+c.raspa.dias||30} días).</p></div></li>`);
  return L.length?`<p class="grupo-h">${calma?(yaArriba?'También':'Promos'):'Y además'}</p><ol class="pm-lista">${L.join('')}</ol>`:'';
}
function hojaPromos(){
  const c=P.cfg(),L=pedidos(),R=raspadas(),rs=P.raspaditas(L,c),rep=P.reposiciones(L),b=c.bienvenida;
  const filas=[];
  rs.slice().reverse().slice(0,8).forEach(r=>{
    const est=r.usada?'Usada en '+esc(r.usadaEn):r.vencida?'Venció':R[r.de]?'Para tu próximo pedido · vence el '+esc(fecha(r.vence)):'Sin raspar';
    filas.push(`<div class="pm-fila${r.usada||r.vencida?' gris':''}"><span class="pm-e" aria-hidden="true">${R[r.de]||r.usada?r.premio.e:'🎟️'}</span><div><b>${R[r.de]||r.usada?esc(r.premio.corto):'Raspadita'} · pedido ${esc(r.ref)}</b><small>${est}</small></div>${!R[r.de]&&!r.usada&&!r.vencida?`<button type="button" class="btn" data-act="pm-raspa" data-id="${esc(r.de)}">Raspar</button>`:''}</div>`);
  });
  rep.forEach(r=>filas.push(`<div class="pm-fila"><span class="pm-e" aria-hidden="true">🔁</span><div><b>Reposición · pedido ${esc(r.ref)}</b><small>${esc(listaCorta(r.items))}: va gratis en tu próximo pedido</small></div></div>`));
  const primero=b.activa&&P.primerPedido(L);
  return `<div class="pm-h"><p class="pm-kick">Tus premios</p><h2>Promos ARAMO</h2></div>
  ${primero?`<div class="pm-card regalo quieta"><span class="pm-e" aria-hidden="true">🎁</span><span class="pm-t"><b>Tu primer pedido va con regalo</b><small>Envío gratis + ${esc(b.regalo.toLowerCase())}${+b.minimo?` desde ${$c(b.minimo)}`:''}.${cuenta()?' Ya está listo: se aplica solo.':' Entrá con tu cuenta para que se aplique.'}</small></span></div>${cuenta()?'':'<button type="button" class="btn w" data-act="perfil">Entrar o crear mi cuenta</button>'}`:''}
  ${filas.length?`<p class="grupo-h">Raspaditas y reposiciones</p><div class="pm-filas">${filas.join('')}</div>`:document.documentElement.classList.contains('calma')&&c.raspa.activa?'':`<p class="sub" style="margin-top:14px">Todavía no tenés raspaditas. ${c.raspa.activa?`Cada pedido entregado desde ${$c(c.raspa.minimo)} trae una.`:''}</p>`}
  ${promosResumen(c,primero)}
  <button type="button" class="btn ghost w" style="margin-top:14px" data-act="compartir">🤝 Regalale a un vecino su primer envío</button>`;
}
function hojaRaspa(H){
  const o=N.get(H.id),r=o?P.raspaDe(o):null;
  if(!r)return `<div class="pm-h"><h2>Raspadita</h2><p class="sub">Esta raspadita ya no está disponible.</p></div>`;
  const ya=!!raspadas()[o.id],p=r.premio;
  return `<div class="pm-h"><p class="pm-kick">Pedido ${esc(o.ref)}</p><h2>${ya?'Tu raspadita':'Raspá y ganá'}</h2><p class="sub">${ya?'Este es tu premio.':'Pasá el dedo por la tarjeta dorada.'}</p></div>
  <div class="pm-ticket${ya?' abierta':''}${p.k==='canasta'?' mayor':''}">
    <div class="pm-premio" id="pmPremio" ${ya?'':'aria-hidden="true"'}><span class="pm-premio-e">${p.e}</span><b>${esc(p.n)}</b><small>${esc(p.txt)}</small></div>
    ${ya?'':'<canvas class="pm-lamina" id="pmLamina" aria-label="Tarjeta para raspar"></canvas>'}
  </div>
  <p class="pm-vence" id="pmVence"${ya?'':' hidden'}>Se usa solo en tu próximo pedido · vence el ${esc(fecha(r.vence))}</p>
  ${ya?'':'<button type="button" class="link pm-toque" data-act="pm-raspa-toque">Raspar de un toque</button>'}
  <button type="button" class="btn big w" id="pmUsar" data-act="pm-usar"${ya?'':' hidden'}>Armar mi próximo pedido</button>`;
}
function montarRaspa(el,H){
  const cv=el.querySelector('#pmLamina');if(!cv)return;
  const caja=cv.parentElement;
  requestAnimationFrame(()=>{
    const dpr=Math.min(2,window.devicePixelRatio||1),w=caja.clientWidth,h=caja.clientHeight;
    cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
    const g=cv.getContext('2d');g.scale(dpr,dpr);
    const gr=g.createLinearGradient(0,0,w,h);gr.addColorStop(0,'#c98f2a');gr.addColorStop(.45,'#f7dc83');gr.addColorStop(.55,'#f2cd62');gr.addColorStop(1,'#b97f22');
    g.fillStyle=gr;g.fillRect(0,0,w,h);
    g.globalAlpha=.18;g.font='22px system-ui';g.textAlign='center';
    for(let y=22;y<h+20;y+=40)for(let x=(y/40%2)*30+16;x<w+20;x+=60)g.fillText('🍃',x,y);
    g.globalAlpha=1;g.fillStyle='#5b3c05';g.font='800 21px "Plus Jakarta Sans",system-ui,sans-serif';g.fillText('Raspá aquí',w/2,h/2-4);
    g.font='600 14px "Plus Jakarta Sans",system-ui,sans-serif';g.fillText('con el dedo',w/2,h/2+18);
    g.globalCompositeOperation='destination-out';
    let abajo=false,ult=null,hecho=false,t=0;
    const pos=e=>{const b=cv.getBoundingClientRect();return{x:e.clientX-b.left,y:e.clientY-b.top};};
    const trazo=(a,b)=>{g.lineWidth=40;g.lineCap='round';g.lineJoin='round';g.beginPath();g.moveTo(a.x,a.y);g.lineTo(b.x,b.y);g.stroke();};
    const revisar=forzar=>{
      if(hecho)return;const n=Date.now();if(!forzar&&n-t<140)return;t=n;
      const d=g.getImageData(0,0,cv.width,cv.height).data;let claro=0,tot=0;
      for(let i=3;i<d.length;i+=4*37){tot++;if(d[i]<60)claro++;}
      if(tot&&claro/tot>.42){hecho=true;revelar(el,H);}
    };
    cv.addEventListener('pointerdown',e=>{abajo=true;try{cv.setPointerCapture(e.pointerId);}catch{}ult=pos(e);trazo(ult,{x:ult.x+.5,y:ult.y+.5});A()?.buzz?.(4);});
    cv.addEventListener('pointermove',e=>{if(!abajo)return;const p=pos(e);trazo(ult,p);ult=p;revisar();});
    const fin=()=>{if(!abajo)return;abajo=false;revisar(true);};
    cv.addEventListener('pointerup',fin);cv.addEventListener('pointercancel',fin);
  });
}
function revelar(el,H){
  const o=N.get(H.id),r=o?P.raspaDe(o):null;if(!r)return;
  const R=raspadas();if(!R[o.id]){R[o.id]=new Date().toISOString();LS.set('cn_raspadas',R);A()?.track?.('raspadita',{premio:r.premio.k});}
  const cv=el.querySelector('#pmLamina');if(cv){cv.classList.add('fuera');setTimeout(()=>cv.remove(),reduce()?0:650);}
  const pr=el.querySelector('#pmPremio');if(pr){pr.removeAttribute('aria-hidden');pr.setAttribute('role','status');pr.classList.add('pop');}
  el.querySelector('.pm-ticket')?.classList.add('abierta');
  el.querySelector('.pm-toque')?.remove();
  const v=el.querySelector('#pmVence');if(v)v.hidden=false;
  const u=el.querySelector('#pmUsar');if(u)u.hidden=false;
  const h2=el.querySelector('.pm-h h2');if(h2)h2.textContent=r.premio.k==='canasta'?'¡Premio mayor!':'¡Ganaste!';
  const sb=el.querySelector('.pm-h .sub');if(sb)sb.textContent='Ya quedó guardado: no tenés que hacer nada.';
  A()?.buzz?.([30,40,60]);
  if(!reduce())A()?.fiesta?.(r.premio.k==='canasta'?['🧺','🎉','🥑','🍓','🍍','🎉']:['🎉',r.premio.e,'✨',r.premio.e]);
  A()?.render?.();
}

// ── «¿Algo llegó feo?» ──
function itemsDe(o){
  return (o.items||[]).map((i,j)=>{
    if(i.estado==='nohay')return null;
    const q=i.qr!=null&&i.qr!==''?+i.qr:+i.q,pr=i.pr!=null&&i.pr!==''?+i.pr:+i.p;
    return{j,k:i.k,n:i.n,e:i.e,q,u:i.u,m:Math.round(q*pr)};
  }).filter(Boolean).sort((a,b)=>String(a.n||'').localeCompare(String(b.n||''),'es',{sensitivity:'base'}));   // en orden alfabético; j sigue siendo su lugar en el pedido
}
function hojaReclamo(H){
  const o=N.get(H.id);if(!o)return '<div class="pm-h"><h2>No encuentro ese pedido</h2></div>';
  const its=itemsDe(o),sel=H.sel||{},n=Object.keys(sel).filter(k=>sel[k]).length,conFoto=cuenta()&&N.modo?.()==='nube';
  const monto=its.filter(x=>sel[x.j]).reduce((t,x)=>t+x.m,0);
  return `<div class="pm-h"><p class="pm-kick">Pedido ${esc(o.ref)}</p><h2>¿Qué llegó feo?</h2><p class="sub">Tocá lo que no llegó bien. Te lo reponemos gratis.</p></div>
  <div class="pm-rec-items">${its.map(x=>`<button type="button" class="pm-rec-i${sel[x.j]?' on':''}" data-act="pm-rec-item" data-j="${x.j}" aria-pressed="${!!sel[x.j]}"><span class="ck" aria-hidden="true">${sel[x.j]?'✓':''}</span><span class="e">${A()?.foto?.(x.k,x.e)||esc(x.e)}</span><span class="t"><b>${esc(x.n)}</b><small>${esc(A()?.qtxt?.(x.q,x.u)||'')}</small></span><span class="pz">${$c(x.m)}</span></button>`).join('')}</div>
  <p class="grupo-h">Una foto ayuda <small>opcional</small></p>
  ${conFoto?`<label class="pm-foto" for="pmFoto"><span aria-hidden="true">📷</span><span id="pmFotoTxt">${H.fotoNom?esc(H.fotoNom):'Tomar o elegir una foto'}</span></label><input id="pmFoto" type="file" accept="image/*" capture="environment" hidden>`
    :`<p class="nota">Para mandar foto desde aquí entrá con tu cuenta. Si no, mandala por WhatsApp a la tienda cuando te escriban.</p>`}
  <p class="grupo-h">¿Qué preferís?</p>
  <div class="pm-quiere">
    <button type="button" class="pm-op${H.quiere!=='plata'?' on':''}" data-act="pm-rec-quiere" data-v="reponer" aria-pressed="${H.quiere!=='plata'}"><b>🔁 Repónganmelo</b><small>Va gratis en mi próximo pedido</small></button>
    <button type="button" class="pm-op${H.quiere==='plata'?' on':''}" data-act="pm-rec-quiere" data-v="plata" aria-pressed="${H.quiere==='plata'}"><b>💸 Devuélvanme la plata</b><small>${monto?$c(monto)+' por SINPE':'Por SINPE'}</small></button>
  </div>
  <label class="pm-nota"><span>¿Algo más que contarnos? <small>opcional</small></span><textarea id="pmNota" rows="2" maxlength="160" placeholder="Ej.: los tomates venían golpeados">${esc(H.nota||'')}</textarea></label>
  <button type="button" class="btn big w" data-act="pm-rec-enviar" ${n?'':'disabled'}>${n?`Avisar a la tienda (${n})`:'Tocá lo que llegó feo'}</button>`;
}
function ligarReclamo(el,H){
  const f=el.querySelector('#pmFoto');
  if(f)f.addEventListener('change',()=>{const x=f.files?.[0];if(!x)return;H.file=x;H.fotoNom='📷 '+(x.name||'foto lista');const t=el.querySelector('#pmFotoTxt');if(t)t.textContent=H.fotoNom;});
  const nt=el.querySelector('#pmNota');if(nt)nt.addEventListener('input',()=>{H.nota=nt.value;});
}
function repintar(){const a=A(),H=a?.hoja?.();if(!H)return;const el=document.getElementById('tlSheet');const y=el.scrollTop;hoja(H,el);el.scrollTop=y;}

const act={
  'pm-promesa'(){A()?.abrirHoja?.({tipo:'pm-promesa'});},
  'pm-promos'(){A()?.abrirHoja?.({tipo:'pm-promos'});},
  // Si ya hay una hoja abierta, abrirHoja la cambia ahí mismo (sin tocar el historial)
  'pm-raspa'(el){A()?.abrirHoja?.({tipo:'pm-raspa',id:el.dataset.id});},
  'pm-raspa-toque'(){const a=A(),H=a?.hoja?.();if(H?.tipo==='pm-raspa')revelar(document.getElementById('tlSheet'),H);},
  // cerrarHoja vuelve atrás en el historial: se espera a que termine antes de ir al Inicio
  'pm-usar'(){const a=A();a?.cerrarHoja?.();setTimeout(()=>a?.hacer?.('nuevo'),160);},
  'pm-reclamo'(el){A()?.abrirHoja?.({tipo:'pm-reclamo',id:el.dataset.id,sel:{},quiere:'reponer',nota:''});},
  'pm-rec-item'(el){const H=A()?.hoja?.();if(!H)return;H.sel=H.sel||{};H.sel[el.dataset.j]=!H.sel[el.dataset.j];A()?.buzz?.(6);repintar();},
  'pm-rec-quiere'(el){const H=A()?.hoja?.();if(!H)return;H.quiere=el.dataset.v;repintar();},
  async 'pm-rec-enviar'(el){
    const a=A(),H=a?.hoja?.();if(!H)return;const o=N.get(H.id);if(!o)return;
    const its=itemsDe(o).filter(x=>H.sel?.[x.j]);if(!its.length){a.toast('Tocá lo que llegó feo');return;}
    el.disabled=true;el.textContent='Enviando…';
    try{
      const ev=await N.enviarReclamo(o,{items:its,quiere:H.quiere,nota:H.nota||''},H.file||null);
      const L=avisos();L[o.id]={at:ev.at,quiere:ev.quiere,items:its.map(x=>x.k)};LS.set('cn_reclamos',L);
      a.cerrarHoja();a.toast(H.quiere==='plata'?'📨 Listo: la tienda te devuelve la plata':'📨 Listo: te lo reponemos en tu próximo pedido');a.buzz([20,30,20]);a.render();
    }catch(e){el.disabled=false;el.textContent='Intentar otra vez';a.toast(e.message||'No se pudo enviar el aviso');}
  },
  async 'pm-rec-plata'(el){
    const a=A(),o=N.get(el.dataset.id);if(!o?.reclamo)return;
    el.disabled=true;
    try{
      await N.enviarReclamo(o,{items:o.reclamo.items||[],quiere:'plata',cambio:true,nota:'Prefiere que le devuelvan la plata'},null);
      const L=avisos();L[o.id]={...(L[o.id]||{}),at:new Date().toISOString(),quiere:'plata',cambio:true};LS.set('cn_reclamos',L);
      a.toast('📨 Listo: la tienda te devuelve la plata');a.render();
    }catch(e){el.disabled=false;a.toast(e.message||'No se pudo enviar');}
  },
};

window.FeriaPromos={promesa,inicio,invitaTxt,canasta,envioGratis,hojasDobles,alPedir,lineas,pedido,hoja,act,origen,estado};
})();
