/* pedidos-promos.js — Las promos y la garantía en Pedidos de la tienda (APP.html, también dentro del ARAMO POS). 2026-12-02
   Reglas: aramo-promos.js.
   · Franja «😟 Un cliente dice que algo llegó feo» arriba de Pedidos: abre los avisos con foto, lo que quiere el cliente
     (reponer o la plata) y tres respuestas: se repone en su próximo pedido · ya le devolví la plata · no corresponde.
     La respuesta queda en el pedido (o.reclamo) y el cliente la ve en La Feria.
   · En cada pedido: «🎁 Meté en la bolsa» con los regalos (primer pedido, raspadita, reposición), el envío gratis y las
     hojas dobles, cada uno comprobado con los pedidos del mismo número (✓ o ⚠️ no aplicar).
   · En Ajustes → Promociones: prender o apagar cada promo y su mínimo.
   puerta.js llama a PedidosPromos.* y le presta lo suyo en window.PuertaApp. */
(function(){
'use strict';
const P=window.AramoPromos,N=window.AramoNube;
if(!P||!N)return;
const A=()=>window.PuertaApp||null;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const $c=n=>N.colones(n);
// Diseño nuevo: el pedido se llama con 3 números también en lo que quedó guardado con el código viejo (dueño, 23 dic 2026)
const CALMA=document.documentElement.classList.contains('calma');
const num=r=>CALMA&&r?N.codigo(r):r||'';
const cortos=t=>CALMA&&t?String(t).replace(/\bA-[A-Z0-9]{4,5}\b/g,x=>N.codigo(x)):t;
const TZ={timeZone:'America/Costa_Rica'};
const cuando=v=>{const d=new Date(v);return d.toLocaleDateString('es-CR',{weekday:'short',day:'numeric',month:'short',...TZ})+' '+d.toLocaleTimeString('es-CR',{hour:'numeric',minute:'2-digit',...TZ});};
const qtxt=(q,u)=>{const n=+q||0;const t=Number.isInteger(n)?String(n):n.toFixed(2).replace(/0+$/,'').replace('.',',');return t+' '+(u==='kg'?'kg':u==='unid'?(n===1?'unidad':'unidades'):String(u||''));};

// ── Avisos «llegó feo» ──
let lista=[],cargado=0,cargando=null;
function cargar(forzar){
  if(cargando)return cargando;
  if(!forzar&&cargado&&Date.now()-cargado<55e3)return Promise.resolve(lista);
  cargando=(async()=>{try{lista=await N.reclamos();cargado=Date.now();}catch(e){console.warn('[promos] avisos',e);}cargando=null;pintar();if(A()?.hojaAbierta?.()==='pp-reclamos')pintarHoja();return lista;})();
  return cargando;
}
setInterval(()=>{if($('mostrador')?.classList.contains('open')&&document.visibilityState==='visible')cargar();},60e3);
N.on?.(t=>{if(t==='encargo')pintar();});
const sucOk=ev=>{const s=A()?.suc?.()||'todas';if(s==='todas')return true;const o=N.get(ev.id);return (o?.sucursal||ev.suc)===s;};
function pendientes(){
  const por=new Map();
  lista.forEach(ev=>{if(!ev||!ev.id)return;const p=por.get(ev.id);if(!p||Date.parse(ev.at)>Date.parse(p.at))por.set(ev.id,ev);});
  return [...por.values()].filter(ev=>{
    if(!sucOk(ev))return false;
    const rc=N.get(ev.id)?.reclamo;
    return !rc||Date.parse(ev.at)>Date.parse(rc.at||0)+1000;   // un aviso nuevo después de la respuesta (p. ej. ahora quiere la plata)
  }).sort((a,b)=>Date.parse(b.at)-Date.parse(a.at));
}
function resueltos(){
  return N.lista().filter(o=>o.reclamo&&o.reclamo.estado&&Date.now()-Date.parse(o.reclamo.at||0)<7*864e5&&sucOk({id:o.id,suc:o.sucursal}))
    .sort((a,b)=>Date.parse(b.reclamo.at)-Date.parse(a.reclamo.at)).slice(0,10);
}
function pintar(){
  const el=$('moReclamos');if(!el)return;
  if(!cargado&&!cargando)cargar();
  const L=pendientes();
  el.innerHTML=L.length?`<button type="button" class="pp-banda" data-mo="pp-reclamos"><span class="pp-banda-e" aria-hidden="true">😟</span><span class="pp-banda-t"><b>${L.length===1?'Un cliente dice':L.length+' clientes dicen'} que algo llegó feo</b><small>${esc(L.map(e=>String(e.nom||'Cliente').split(' ')[0]).slice(0,3).join(', '))} · revisá y respondé hoy</small></span><i aria-hidden="true">›</i></button>`:'';
}
const suma=ev=>(ev.items||[]).reduce((t,i)=>t+(+i.m||0),0);
function tarjetaAviso(ev){
  const o=N.get(ev.id),m=suma(ev),id=esc(ev.id),s=(N.tienda().sucursales||[]).find(x=>x.k===(o?.sucursal||ev.suc));
  const cambio=!!(o?.reclamo&&ev.cambio);
  if(CALMA)return avisoCalma(ev,o,m,id,s,cambio);
  return `<div class="pp-rec" id="ppRec-${id}">
    <div class="pp-rec-h"><b>${esc(ev.nom||o?.cliente?.nombre||'Cliente')}</b><small>Pedido ${esc(ev.ref||o?.ref||'')}${s?' · '+esc(s.zona||s.n):''} · avisó ${esc(cuando(ev.at))}</small></div>
    ${cambio?`<p class="pp-cambio">Ya le habías dicho «${o.reclamo.estado==='reponer'?'se repone':o.reclamo.estado}». Ahora pide que le devuelvan la plata.</p>`:''}
    <ul class="pp-items">${(ev.items||[]).map(i=>`<li><span>${esc(i.e||'•')} ${esc(qtxt(i.q,i.u))} · ${esc(i.n)}</span><b>${$c(+i.m||0)}</b></li>`).join('')}</ul>
    ${ev.nota?`<p class="pp-nota">📝 ${esc(ev.nota)}</p>`:''}
    ${ev.foto?`<div class="pp-foto" data-path="${esc(ev.foto)}">Cargando la foto…</div>`:'<p class="pp-sin">Sin foto (puede mandarla por WhatsApp)</p>'}
    <p class="pp-quiere ${ev.quiere==='plata'?'plata':''}">${ev.quiere==='plata'?'💸 Quiere que le devuelvan la plata':'🔁 Quiere que se lo repongan en su próximo pedido'}</p>
    <div class="pp-acc">
      ${ev.quiere==='plata'?`<label class="mo-field">¿Cuánto le devolviste? (₡)<input id="ppMonto-${id}" type="number" inputmode="numeric" min="0" step="5" value="${m}"></label>
        <button type="button" class="mo-btn p w" data-mo="pp-res" data-id="${id}" data-v="devuelto">💸 Ya le devolví la plata por SINPE</button>
        <button type="button" class="mo-btn w" data-mo="pp-res" data-id="${id}" data-v="reponer">🔁 Mejor se lo repongo en su próximo pedido</button>`
      :`<button type="button" class="mo-btn p w" data-mo="pp-res" data-id="${id}" data-v="reponer">✅ Sí: se repone gratis en su próximo pedido</button>
        <label class="mo-field">Si preferís devolverle la plata (₡)<input id="ppMonto-${id}" type="number" inputmode="numeric" min="0" step="5" value="${m}"></label>
        <button type="button" class="mo-btn w" data-mo="pp-res" data-id="${id}" data-v="devuelto">💸 Le devolví la plata por SINPE</button>`}
      <button type="button" class="mo-btn w" data-mo="pp-wa" data-id="${id}">💬 Escribirle por WhatsApp${ev.tel?' · '+esc(ev.tel.replace(/(\d{4})(\d{4})/,'$1-$2')):''}</button>
      <details class="pp-no"><summary>No corresponde</summary><label class="mo-field">¿Por qué? (lo ve el cliente)<input id="ppMotivo-${id}" maxlength="120" placeholder="Ej.: en la foto se ve bien"></label><button type="button" class="mo-btn w" data-mo="pp-res" data-id="${id}" data-v="rechazado">Responder «no corresponde»</button></details>
    </div></div>`;
}
// (dueño, 24 dic 2026) un botón principal según lo que pidió el cliente; las otras respuestas, en un renglón cerrado
function avisoCalma(ev,o,m,id,s,cambio){
  const plata=ev.quiere==='plata';
  const monto=t=>`<label class="mo-field">${t}<input id="ppMonto-${id}" type="number" inputmode="numeric" min="0" step="5" value="${m}"></label>`;
  return `<div class="pp-rec" id="ppRec-${id}">
    <div class="pp-rec-h"><b>${esc(ev.nom||o?.cliente?.nombre||'Cliente')}</b><small>Pedido ${esc(num(ev.ref||o?.ref))}${s?' · '+esc(s.zona||s.n):''} · avisó ${esc(cuando(ev.at))}</small></div>
    <p class="pp-quiere ${plata?'plata':''}">${plata?'💸 Quiere que le devuelvan la plata':'🔁 Quiere que se lo repongan en su próximo pedido'}</p>
    ${cambio?`<p class="pp-cambio">Ya le habías dicho «${o.reclamo.estado==='reponer'?'se repone':o.reclamo.estado}». Ahora pide la plata.</p>`:''}
    <ul class="pp-items">${(ev.items||[]).map(i=>`<li><span>${esc(i.e||'•')} ${esc(qtxt(i.q,i.u))} · ${esc(i.n)}</span><b>${$c(+i.m||0)}</b></li>`).join('')}</ul>
    ${ev.nota?`<p class="pp-nota">📝 ${esc(ev.nota)}</p>`:''}
    ${ev.foto?`<div class="pp-foto" data-path="${esc(ev.foto)}">Cargando la foto…</div>`:'<p class="pp-sin">Sin foto</p>'}
    <div class="pp-acc">
      ${plata?`<button type="button" class="mo-btn p w" data-mo="pp-res" data-id="${id}" data-v="devuelto">💸 <span>Ya le devolví <b data-pp-monto="${id}">${$c(m)}</b> por SINPE</span></button>`
        :`<button type="button" class="mo-btn p w" data-mo="pp-res" data-id="${id}" data-v="reponer">✅ Sí, se repone gratis</button>`}
      <button type="button" class="mo-btn w" data-mo="pp-wa" data-id="${id}">💬 Escribirle por WhatsApp</button>
      <details class="pp-no pp-otra"><summary>Otra respuesta u otra cantidad</summary>
        ${plata?monto('Cuánto le devolviste (₡)')+`<button type="button" class="mo-btn w" data-mo="pp-res" data-id="${id}" data-v="reponer">🔁 Mejor se lo repongo en su próximo pedido</button>`
          :monto('Devolverle la plata (₡)')+`<button type="button" class="mo-btn w" data-mo="pp-res" data-id="${id}" data-v="devuelto">💸 Le devolví la plata por SINPE</button>`}
        <label class="mo-field">No corresponde: ¿por qué? (lo ve el cliente)<input id="ppMotivo-${id}" maxlength="120" placeholder="Ej.: en la foto se ve bien"></label><button type="button" class="mo-btn w" data-mo="pp-res" data-id="${id}" data-v="rechazado">Responder «no corresponde»</button></details>
    </div></div>`;
}
// Si cambia la cantidad, el botón principal la dice
document.addEventListener('input',e=>{const i=e.target;if(!CALMA||!i?.id?.startsWith('ppMonto-'))return;const b=document.querySelector(`[data-pp-monto="${CSS.escape(i.id.slice(8))}"]`);if(b)b.textContent=$c(Math.max(0,Math.round(+i.value||0)));});
const ESTADO_TXT={reponer:'🔁 Se repone en su próximo pedido',devuelto:'💸 Se le devolvió la plata',rechazado:'✕ No corresponde'};
function pintarHoja(){
  const a=A();if(!a)return;
  const L=pendientes(),R=resueltos();
  a.abrirHoja(`<p class="mo-kick">Garantía ARAMO</p><div class="mo-h">😟 Avisos de «llegó feo»</div>
    <div class="mo-s">${CALMA?'Se repone gratis en su próximo pedido, o se le devuelve la plata.':'Lo que el cliente dice que llegó mal. La promesa: se le repone gratis en su próximo pedido; si no lo quiere, se le devuelve la plata.'}</div>
    ${L.length?L.map(tarjetaAviso).join(''):'<div class="mo-blk"><div class="mo-s">✓ No hay avisos por responder.</div></div>'}
    ${R.length?`<details class="pp-hechos"><summary>Respondidos esta semana (${R.length})</summary>${R.map(o=>`<div class="pp-hecho"><b>${esc(o.cliente?.nombre||'')} · ${esc(num(o.ref))}</b><small>${esc(ESTADO_TXT[o.reclamo.estado]||o.reclamo.estado)}${o.reclamo.estado==='devuelto'?' · '+$c(+o.reclamo.monto||0):''} · ${esc(cuando(o.reclamo.at))}</small></div>`).join('')}</details>`:''}`);
  a.marcarHoja?.('pp-reclamos');
  cargarFotos();
}
async function cargarFotos(){
  for(const el of document.querySelectorAll('#moSheet .pp-foto[data-path]')){
    const url=await N.comprobanteUrl?.(el.dataset.path);
    el.innerHTML=url?`<a href="${esc(url)}" target="_blank" rel="noopener"><img src="${esc(url)}" alt="Foto que mandó el cliente"></a>`:'No se pudo abrir la foto';
  }
}
async function resolver(id,v){
  const a=A(),ev=pendientes().find(x=>x.id===id)||lista.filter(x=>x.id===id).sort((x,y)=>Date.parse(x.at)-Date.parse(y.at)).pop();
  if(!ev){a?.toast?.('No encuentro ese aviso');return;}
  if(!N.get(id)){a?.toast?.('Ese pedido no está en este equipo: tocá ↻ y probá otra vez');return;}
  const monto=Math.max(0,Math.round(+($('ppMonto-'+id)?.value||0)||suma(ev)));
  const motivo=String($('ppMotivo-'+id)?.value||'').trim().slice(0,120);
  const nota=v==='reponer'?'Garantía: se repone gratis en su próximo pedido':v==='devuelto'?'Garantía: se le devolvió '+$c(monto)+' por SINPE':'Garantía: no corresponde'+(motivo?' ('+motivo+')':'');
  await N.cambiar(id,x=>{
    x.reclamo={at:new Date().toISOString(),avisado:ev.at,items:(ev.items||[]).map(i=>({k:i.k,n:i.n,e:i.e,q:i.q,u:i.u,m:i.m})),quiere:ev.quiere,
      nota:ev.nota||'',...(ev.foto?{foto:ev.foto}:{}),estado:v,...(v==='devuelto'?{monto,como:'SINPE'}:{}),...(v==='rechazado'&&motivo?{motivo}:{})};
  },'tienda',nota);
  a?.toast?.(v==='reponer'?'🔁 Listo: va gratis en su próximo pedido':v==='devuelto'?'💸 Anotado: se le devolvió '+$c(monto):'Respondido');
  pintar();pintarHoja();
}
function escribir(id){
  const ev=lista.filter(x=>x.id===id).pop(),o=N.get(id);
  const tel=ev?.tel||o?.cliente?.tel||'';if(!tel){A()?.toast?.('No tiene número');return;}
  const nom=String(ev?.nom||o?.cliente?.nombre||'').split(' ')[0];
  const txt=`Hola ${nom}, te escribimos de ARAMO por tu aviso del pedido ${num(ev?.ref||o?.ref)}. Disculpá lo que llegó mal. `;
  if(window.AramoWA){window.AramoWA.mandar({tel,nombre:nom,id:o?.id,texto:txt});return;}   // primero se ve el número
  const url=N.wa(tel,txt);const w=window.open(url,'_blank','noopener');if(!w)location.href=url;
}

// ── En cada pedido: regalos, envío gratis y hojas dobles, comprobados ──
const extra={},buscando=new Set();   // pedidos del mismo número traídos de la nube (para el primer pedido)
function todosPara(o){
  const m=new Map(N.lista().map(x=>[x.id,x]));(extra[o.id]||[]).forEach(x=>{if(x&&x.id&&!m.has(x.id))m.set(x.id,x);});
  return [...m.values()];
}
function comprobar(o){
  if((o.promos||[]).some(p=>p.k==='bienvenida')&&!extra[o.id]&&!buscando.has(o.id)){
    buscando.add(o.id);
    N.pedidosDeTel(o.cliente?.tel).then(L=>{extra[o.id]=L||[];buscando.delete(o.id);A()?.repintarEncargo?.(o.id);}).catch(()=>buscando.delete(o.id));
  }
  return P.verificar(o,todosPara(o));
}
const pill=v=>v==null?'':v.ok===true?`<span class="pp-ok">✓ ${v.p?.k==='bienvenida'?'Es su primer pedido con este número':'Comprobado'}</span>`:v.ok===false?`<span class="pp-mal">⚠️ ${esc(cortos(v.motivo))}: no lo apliqués</span>`:`<span class="pp-duda">? ${esc(cortos(v.motivo))}</span>`;
function aviso(o){
  if(!o)return '';
  const reg=P.regalosDe(o),env=o.retiro?.envio,hd=P.hojasDobles(o),out=[];
  if(reg.length||env?.gratis||hd){
    const V=comprobar(o);
    const vDe=g=>g.k==='bienvenida'?V.find(x=>x.p.k==='bienvenida'):g.k==='raspa'?V.find(x=>x.p.k==='raspa'):V.find(x=>x.p.k==='reponer'&&String(g.por).includes(x.p.ref||'~'));
    const vEnv=env?.gratis==='bienvenida'?V.find(x=>x.p.k==='bienvenida'):env?.gratis==='raspa'?V.find(x=>x.p.k==='raspa'):null;
    const fin=['entregado','cancelado'].includes(o.estado);
    out.push(`<div class="pp-regalos${fin?' fin':''}"><h4>🎁 ${fin?'Llevó de regalo':'Meté en la bolsa, de regalo'}</h4>
      ${reg.length?`<ul>${reg.map(g=>`<li><span class="pp-r-e" aria-hidden="true">${esc(g.e)}</span><span><b>${g.q&&g.u?esc(qtxt(g.q,g.u))+' · ':''}${esc(g.n)}</b><small>${esc(cortos(g.por))}</small>${pill(vDe(g))}</span></li>`).join('')}</ul>`:''}
      ${env?.gratis?`<p class="pp-r-l">🛵 <b>Envío gratis</b> (${env.gratis==='bienvenida'?'primer pedido':'raspadita'}): el cliente paga ₡0 de envío, todo el Uber lo pone ARAMO. ${pill(vEnv)}</p>`:''}
      ${hd?`<p class="pp-r-l">🍃 <b>Hojas dobles</b> (raspadita): se ponen solas al entregar. ${pill(V.find(x=>x.p.k==='raspa'))}</p>`:''}
    </div>`);
  }
  if(o.reclamo){
    const rc=o.reclamo;
    out.push(`<div class="pp-gar"><b>Garantía · ${esc(ESTADO_TXT[rc.estado]||rc.estado)}</b><small>${esc((rc.items||[]).map(i=>i.n).join(', '))}${rc.estado==='devuelto'?' · '+$c(+rc.monto||0):''} · ${esc(cuando(rc.at))}</small></div>`);
  }
  return out.join('');
}
function etiqueta(o){
  if(!o||['entregado','cancelado'].includes(o.estado))return '';
  return P.regalosDe(o).length||o.retiro?.envio?.gratis||P.hojasDobles(o)?' <em class="mo-et pp-et">🎁 regalo</em>':'';
}

// ── Ajustes → Promociones ──
function ajustes(){
  const c=P.cfg();
  return `<div class="mo-blk pp-aj"><h4>🎁 Promos de La Feria</h4>
    <label class="pp-sw"><input type="checkbox" id="ppAjPromesa"${c.promesa?' checked':''}><span>La promesa ARAMO arriba del Inicio</span></label>
    <label class="pp-sw"><input type="checkbox" id="ppAjBien"${c.bienvenida.activa?' checked':''}><span>Primer pedido: envío gratis + fruta sorpresa</span></label>
    <label class="mo-field">Primer pedido desde (₡)<input id="ppAjBienMin" type="number" inputmode="numeric" min="0" step="500" value="${+c.bienvenida.minimo||0}"></label>
    <label class="pp-sw"><input type="checkbox" id="ppAjRaspa"${c.raspa.activa?' checked':''}><span>Raspadita en cada pedido entregado</span></label>
    <label class="mo-field">Raspadita en pedidos desde (₡)<input id="ppAjRaspaMin" type="number" inputmode="numeric" min="0" step="500" value="${+c.raspa.minimo||0}"></label>
    <label class="pp-sw"><input type="checkbox" id="ppAjGar"${c.garantia.activa?' checked':''}><span>«¿Llegó feo? Te lo reponemos» (avisar hasta ${+c.garantia.horas||48} h después)</span></label>
    ${CALMA?`<details class="pp-que"><summary>Ver qué sale en la raspadita</summary><div class="mo-s">De cada 100: ${P.PREMIOS.map(p=>`${p.e} ${esc(p.corto.toLowerCase())} ${p.peso}`).join(' · ')}.</div></details>`
      :`<div class="mo-s">De cada 100 raspaditas: ${P.PREMIOS.map(p=>`${p.e} ${esc(p.corto.toLowerCase())} ${p.peso}`).join(' · ')}.</div>`}
    <button type="button" class="mo-btn p w" data-mo="pp-aj-guardar" style="margin-top:10px">Guardar promos</button></div>`;
}
function guardarAjustes(){
  const c=P.cfg(),ck=id=>!!$(id)?.checked,num=(id,d)=>{const v=Math.round(+($(id)?.value));return Number.isFinite(v)&&v>=0?v:d;};
  N.guardarTienda({feriaPromos:{promesa:ck('ppAjPromesa'),
    bienvenida:{...c.bienvenida,activa:ck('ppAjBien'),minimo:num('ppAjBienMin',c.bienvenida.minimo)},
    raspa:{...c.raspa,activa:ck('ppAjRaspa'),minimo:num('ppAjRaspaMin',c.raspa.minimo)},
    garantia:{...c.garantia,activa:ck('ppAjGar')}}});
  A()?.toast?.('🎁 Promos guardadas · ya se ven en La Feria');
}

const act={
  'pp-reclamos'(){cargar(true);pintarHoja();},
  'pp-res'(el){el.disabled=true;resolver(el.dataset.id,el.dataset.v).finally(()=>{el.disabled=false;});},
  'pp-wa'(el){escribir(el.dataset.id);},
  'pp-aj-guardar'(){guardarAjustes();},
};
window.PedidosPromos={pintar,cargar,pendientes,aviso,etiqueta,ajustes,act};
})();
