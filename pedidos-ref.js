/* ════════════════════════════════════════════════════════════════════════
   ARAMO · La referencia de cada pedido y las facturas de cada tienda (window.PedidosRef)       v165, 30 dic 2026

   Un pedido = un proveedor × una tienda × el día del pedido (pedidoDia de APP.html). Su referencia sale SOLO de esos tres datos
   («LA-2812-ALEX»), así que es la misma en todos los aparatos sin guardar nada nuevo.

   PedidosRef.ref(prov, tienda, 'AAAA-MM-DD') → 'LA-2812-ALEX'
   PedidosRef.lista({tienda, prov, dias=10})  → el más nuevo primero: {ref,tienda,prov,fecha,items:[{id,t,q,u,precio}],enviado,cerrado,cierreId}
                                                (solo donde está Inventario, express.js; en otra página devuelve [])
   PedidosRef.una(ref)
   PedidosRef.facturas({tienda, desde, hasta}) → las facturas de los cierres guardados de esa tienda (desde/hasta = día de la compra):
                                                {id,fotos,tiendas,prov,ref,refs,lectura,comparacion,por,at,cierreId,fecha,pedido}
   Lo demás (htmlFacturas, htmlControl, mini, estadoFotos, porTienda, tiene) es para mostrarlas en el Cierre y en el Control.
   ════════════════════════════════════════════════════════════════════════ */
(function(){
'use strict';
if(window.PedidosRef)return;
const COD={moravia:'MO',angeles:'LA'},NOM={moravia:'Moravia',angeles:'Los Ángeles'};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const miles=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const cant=n=>String(Math.round((+n||0)*100)/100).replace('.',',');
const dm=f=>+String(f).slice(8,10)+'/'+ +String(f).slice(5,7);

function codigo(prov){
  const t=String(prov||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toUpperCase().replace(/[^A-Z0-9]/g,'')||'X';
  if(t.length<=8)return t;
  // nombre largo: se corta y lleva dos letras sacadas del nombre entero, para que dos que empiezan igual no choquen
  let h=0;for(const c of t)h=(h*31+c.charCodeAt(0))%1296;
  return t.slice(0,6)+h.toString(36).toUpperCase().padStart(2,'0');
}
function ref(prov,tienda,fecha){
  const f=String(fecha||'');
  return COD[tienda]&&f.length>=10?COD[tienda]+'-'+f.slice(8,10)+f.slice(5,7)+'-'+codigo(prov):'';
}
function lista(o){try{return window.XPRef?window.XPRef.lista(o||{}):[];}catch(e){console.warn('[pedidos]',e);return[];}}
const una=r=>lista({dias:10}).find(x=>x.ref===r)||null;

/* ---------- las facturas de los cierres guardados ---------- */
function cierres(){
  try{if(window.AramoPuente&&window.AramoPuente.cierres)return window.AramoPuente.cierres();}catch(e){}   // el Control: también los de la nube
  try{return JSON.parse(localStorage.getItem('aramo_cierres')||'[]')||[];}catch(e){return[];}
}
function facturas(o){
  const{tienda,desde,hasta}=o||{};
  return cierres().flatMap(c=>{
    const f=(c&&c.fecha)||'';if(!f||(desde&&f<desde)||(hasta&&f>hasta))return[];
    return(c.facturas||[]).filter(x=>!tienda||(x.tiendas||[]).includes(tienda)).map(x=>({...x,cierreId:c.id,fecha:f,pedido:c.pedido||''}));
  }).sort((a,b)=>b.fecha.localeCompare(a.fecha)||(+b.at||0)-(+a.at||0));
}
// ¿Ese renglón del Control («c:<cierre>:<proveedor>») ya tiene factura de esa tienda en el Cierre de compras?
function tiene(renglon,tienda){
  const m=/^c:([^:]+):(.*)$/.exec(String(renglon||''));
  return!!m&&cierres().some(c=>c&&c.id===m[1]&&(c.facturas||[]).some(f=>f.prov===m[2]&&(f.tiendas||[]).includes(tienda)&&(f.fotos||[]).length));
}

/* ---------- mostrarlas ---------- */
const abiertos=new Set();
const mini=(id,attr)=>`<button type="button" class="pr-mini" ${attr} aria-label="Ver la foto de la factura"><img data-pr-foto="${esc(id)}" alt=""></button>`;
function textoEstado(ids){
  if(!window.AramoFotos||!ids.length)return['',''];
  const r=AramoFotos.resumen(ids);
  if(r.errores)return['error','Sin subir'];
  if(r.pendientes)return['espera',navigator.onLine===false?'Espera internet':'Subiendo…'];
  return['ok','Guardada'];
}
function estadoFotos(ids){
  const L=ids||[],[c,t]=textoEstado(L);
  return`<span class="pr-est ${c}" data-pr-est="${esc(L.join(','))}"><em>${t}</em><button type="button" data-pr-reintentar${c==='error'?'':' hidden'}>Reintentar</button></span>`;
}
// Cuánto había pedido esa tienda de cada renglón (la factura puede traer lo de las dos juntas)
function porTienda(comp,tienda){
  const k=tienda==='moravia'?'pm':'pa',L=((comp&&comp.filas)||[]).filter(x=>x.pedido&&+x.pedido[k]>0);
  return L.length?`<p class="pr-sub"><b>Pidió ${NOM[tienda]}:</b> ${L.map(x=>esc(x.pedido.t)+' '+cant(x.pedido[k])+' '+esc(x.pedido.u||'')).join(' · ')}</p>`:'';
}
function analisis(f,tienda){
  const k=f.id+'|'+tienda;
  if(f.comparacion&&f.comparacion.filas&&f.comparacion.filas.length&&window.AramoLector)
    return`<details class="pr-comp" data-pr-d="${esc(k)}"${abiertos.has(k)?' open':''}><summary>Comparación con el pedido</summary>${(f.tiendas||[]).length>1?'<p class="pr-sub">La factura es de las dos tiendas juntas: se compara la suma.</p>':''}${AramoLector.tabla(f.comparacion)}${porTienda(f.comparacion,tienda)}</details>`;
  const l=f.lectura;
  return l?`<p class="pr-sub">Revisada: ${(l.lineas||[]).length} productos${l.total?' · total ₡'+miles(l.total):''}</p>`:'<p class="pr-sub">Sin revisar todavía</p>';
}
function htmlFacturas(L,tienda){
  return(L||[]).map(f=>{
    const mia=(f.refs||[]).find(r=>r.startsWith(COD[tienda]+'-'))||'',dos=(f.tiendas||[]).length>1;
    const sub=[mia,f.pedido?'Pedido del '+dm(f.pedido):'',f.por?'La puso '+f.por:'',dos?'Una factura para las dos tiendas':''].filter(Boolean).join(' · ');
    return`<article class="pr-fac"><p class="pr-fac-h"><b>${esc(f.prov)}</b>${estadoFotos(f.fotos)}</p>${sub?`<p class="pr-sub">${esc(sub)}</p>`:''}
      <div class="pr-fotos">${(f.fotos||[]).map(id=>mini(id,`data-pr-ver="${esc(id)}"`)).join('')}</div>${analisis(f,tienda)}</article>`;
  }).join('');
}
function htmlControl(fecha,tienda){
  const L=facturas({tienda,desde:fecha,hasta:fecha});
  return L.length?`<h2 class="cx-h2">Facturas del Cierre de compras <span>${L.length}</span></h2><div class="pr-lista">${htmlFacturas(L,tienda)}</div>`:'';
}

/* ---------- miniaturas, estado de subida y ver en grande ---------- */
function pintar(raiz){
  if(!window.AramoFotos)return;
  (raiz||document).querySelectorAll('img[data-pr-foto]:not([src]):not([data-pr-va])').forEach(im=>{
    if(im.closest('details:not([open])'))return;
    im.dataset.prVa='1';
    AramoFotos.url(im.dataset.prFoto).then(u=>{if(u)im.src=u;else im.parentElement.classList.add('no');});
  });
}
function estados(){
  document.querySelectorAll('[data-pr-est]').forEach(el=>{
    const ids=el.dataset.prEst?el.dataset.prEst.split(','):[],[c,t]=textoEstado(ids),e=el.querySelector('em'),b=el.querySelector('button');
    if(e&&e.textContent!==t)e.textContent=t;
    if(el.className!=='pr-est '+c)el.className='pr-est '+c;
    if(b&&b.hidden!==(c!=='error'))b.hidden=c!=='error';
  });
}
async function ver(id){
  const u=window.AramoFotos?await AramoFotos.url(id):null;
  if(!u){if(window.AramoUI)AramoUI.aviso('Esa foto todavía no llega a este aparato',{tipo:'error'});return;}
  const v=document.createElement('div');v.className='pr-visor';v.setAttribute('role','dialog');
  v.innerHTML='<button type="button">Cerrar</button><img alt="Factura">';v.querySelector('img').src=u;
  v.addEventListener('click',e=>{if(e.target.tagName!=='IMG')v.remove();});
  document.body.appendChild(v);
}
document.addEventListener('click',e=>{
  const f=e.target.closest&&e.target.closest('[data-pr-ver],[data-pr-reintentar]');if(!f)return;
  if(f.hasAttribute('data-pr-ver'))ver(f.dataset.prVer);
  else if(window.AramoFotos)AramoFotos.reintentar();
});
document.addEventListener('toggle',e=>{
  const d=e.target;if(!d.matches||!d.matches('details.pr-comp'))return;
  if(d.open){abiertos.add(d.dataset.prD);pintar(d);}else abiertos.delete(d.dataset.prD);
},true);
let pendiente=false;
const luego=()=>{if(pendiente)return;pendiente=true;requestAnimationFrame(()=>{pendiente=false;pintar();estados();});};
new MutationObserver(luego).observe(document.body,{childList:true,subtree:true});
window.addEventListener('aramo-fotos',luego);

window.PedidosRef={ref,lista,una,facturas,tiene,htmlFacturas,htmlControl,mini,estadoFotos,porTienda,pintar};
luego();
})();
