/* pos-reportes.js — «Reportes» del ARAMO POS computadora, ordenado (punto 91 del dueño, 27 dic 2026: «corrige reportes»).
   El programa (React) dibujaba tarjetas sueltas, una tabla en medio y un pastel: aquí se pone una vista propia sobre su página (lo de él
   queda escondido, no se quita). Lee la misma base: db.reportes.resumen / topProductos / stockBajo (las cuentas están en pos-main.js).
   Se puede ver lo mismo que antes: hoy, semana, mes u otras fechas; vendido, promedio, descuentos, IVA, cómo pagaron, a quién le llegó el
   SINPE, por día, lo más vendido y lo que queda poco; además quién vendió, las horas y lo cobrado de fiados.
   Solo con Calma: la llama calma-pos.js (PosReportes.pintar) cuando la pantalla es Reportes. */
window.PosReportes=(function(){
'use strict';
const D=document;
const E={per:'hoy',desde:'',hasta:'',datos:null,abiertos:new Set(),masTop:false};
let pedido=0,ultimo=0;

const $=(s,c)=>(c||D).querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col=n=>'₡'+Math.round(+n||0).toLocaleString('es-CR');
const ic=(n,t)=>window.Calma?window.Calma.icono(n,{t:t||20}):'';
const num=n=>String(Math.round((+n||0)*100)/100).replace('.',',');
const plural=(n,u,v)=>n+' '+(n===1?u:v);
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const deIso=s=>{const [a,m,d]=String(s).split('-').map(Number);return new Date(a,m-1,d);};
const hoy=()=>iso(new Date());
// La semana es de lunes a domingo, como en el Control
function rango(per){
  const h=new Date(),f=hoy();
  if(per==='semana'){const d=new Date(h);d.setDate(d.getDate()-((d.getDay()+6)%7));return[iso(d),f];}
  if(per==='mes')return[iso(new Date(h.getFullYear(),h.getMonth(),1)),f];
  if(per==='otras'){const a=E.desde||f,b=E.hasta||f;return a<=b?[a,b]:[b,a];}
  return[f,f];
}
const largo=(s,o)=>deIso(s).toLocaleDateString('es-CR',o||{weekday:'long',day:'numeric',month:'long'}).replace(',','');
function dicho(a,b){
  if(a===b)return (a===hoy()?'Hoy, ':'')+largo(a);
  const anio=a.slice(0,4)!==b.slice(0,4)||a.slice(0,4)!==hoy().slice(0,4),o=Object.assign({day:'numeric',month:'long'},anio?{year:'numeric'}:{});
  return 'Del '+largo(a,o)+' al '+largo(b,o);
}
const METODOS=[['efectivo','Efectivo','efectivo'],['sinpe','SINPE','sinpe'],['tarjeta','Tarjeta','tarjeta'],['fiado','Fiado','libro'],['otros','Otros','info']];
// Porcentajes enteros que suman 100 (lo que sobra al redondear se le da a los de mayor resto)
function porcientos(valores){
  const tot=valores.reduce((s,x)=>s+x,0);if(!tot)return valores.map(()=>0);
  const crudo=valores.map(x=>x*100/tot),base=crudo.map(Math.floor);let falta=100-base.reduce((s,x)=>s+x,0);
  crudo.map((x,i)=>[x-base[i],i]).sort((a,b)=>b[0]-a[0]).forEach(([,i])=>{if(falta>0){base[i]++;falta--;}});
  return base;
}
const horaTxt=h=>(h%12||12)+(h<12?' a. m.':' p. m.');

async function cargar(){
  const mi=++pedido,[a,b]=rango(E.per);ultimo=Date.now();
  const [r,top,bajo]=await Promise.all([window.db.reportes.resumen(a,b),window.db.reportes.topProductos(a,b,30),window.db.reportes.stockBajo()]);
  if(mi!==pedido)return;
  E.datos={a,b,r,top:top||[],bajo:bajo||[]};dibujar();
}

function armar(p){
  const m=D.createElement('div');m.className='ca-rep';
  m.innerHTML=`<div class="ca-rep-cab"><h1>Reportes</h1>
      <div class="ca-rep-per" role="group" aria-label="Período">${[['hoy','Hoy'],['semana','Semana'],['mes','Mes'],['otras','Otras fechas']].map(x=>`<button type="button" data-per="${x[0]}" aria-pressed="false">${x[1]}</button>`).join('')}</div></div>
    <div class="ca-rep-fechas" hidden><label>Desde <input type="date" data-f="desde"></label><label>Hasta <input type="date" data-f="hasta"></label></div>
    <p class="ca-rep-rango"></p>
    <div class="ca-rep-cuerpo" aria-live="polite"><p class="ca-rep-vacio">Cargando…</p></div>`;
  p.appendChild(m);
  m.addEventListener('click',e=>{
    const per=e.target.closest('[data-per]');
    if(per){E.per=per.dataset.per;if(E.per==='otras'&&!E.desde){E.desde=rango('mes')[0];E.hasta=hoy();}E.masTop=false;marcar(m);cargar().catch(err=>console.warn('[pos] reportes',err));return;}
    const s=e.target.closest('summary');
    if(s){const k=s.parentNode.dataset.k;setTimeout(()=>{if(s.parentNode.open)E.abiertos.add(k);else E.abiertos.delete(k);},0);return;}
    if(e.target.closest('[data-a="mas-top"]')){E.masTop=!E.masTop;dibujar();}
  });
  m.addEventListener('change',e=>{
    const f=e.target.dataset&&e.target.dataset.f;if(!f||!/^\d{4}-\d\d-\d\d$/.test(e.target.value))return;
    E[f]=e.target.value;cargar().catch(err=>console.warn('[pos] reportes',err));
  });
  return m;
}
function marcar(m){
  m.querySelectorAll('[data-per]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.per===E.per)));
  $('.ca-rep-fechas',m).hidden=E.per!=='otras';
  if(E.per==='otras'){const a=$('[data-f=desde]',m),b=$('[data-f=hasta]',m);if(D.activeElement!==a)a.value=E.desde;if(D.activeElement!==b)b.value=E.hasta;}
}
function pon(el,html){if(el&&el.__h!==html){el.__h=html;el.innerHTML=html;}}

function barra(nombre,monto,pct,extra){
  return `<div class="ca-rep-b"${extra||''}><div><span>${nombre}</span><b>${col(monto)}</b><em>${pct} %</em></div><i aria-hidden="true"><u style="width:${pct}%"></u></i></div>`;
}
function renglon(k,titulo,resumen,cuerpo){
  return `<details class="ca-rep-d" data-k="${k}"${E.abiertos.has(k)?' open':''}><summary><span>${titulo}</span><small>${resumen}</small></summary><div>${cuerpo}</div></details>`;
}
const dato=(t,v,chico)=>`<div class="ca-rep-l${chico?' chico':''}"><span>${t}</span><b>${v}</b></div>`;

function dibujar(){
  const m=$('.app-main .page > .ca-rep'),d=E.datos;if(!m||!d)return;
  const st=d.r.stats,x=d.r.detalle||{},n=st.total_transacciones,cuerpo=$('.ca-rep-cuerpo',m),varios=d.a!==d.b;
  $('.ca-rep-rango',m).textContent=dicho(d.a,d.b);
  const partes=x.partes||{},van=METODOS.filter(k=>partes[k[0]]>0),pct=porcientos(van.map(k=>partes[k[0]])),nada=METODOS.filter(k=>k[0]!=='otros'&&!(partes[k[0]]>0)).map(k=>k[1]);
  const destinos=(d.r.sinpeDestinos||[]).map(s=>`<div class="ca-rep-dentro"><span>${String(s.destino).split(' · ')[0]==='Sin destinatario'?'sin anotar a quién':'a '+esc(String(s.destino).split(' · ')[0])} <small>${plural(s.num_ventas,'venta','ventas')}</small></span><b>${col(s.monto)}</b></div>`).join('');
  const cobrado=x.cobrado||{total:0};
  const comoCobro=['efectivo','sinpe','tarjeta'].filter(k=>cobrado[k]>0).map(k=>({efectivo:'efectivo',sinpe:'SINPE',tarjeta:'tarjeta'}[k])+' '+col(cobrado[k])).join(' · ');
  const top=d.top.slice(0,E.masTop?30:8),mayor=top.length?top[0].revenue_total:0;
  const personas=x.personas||[],horas=x.horas||[];
  const fuerte=horas.slice().sort((a,b)=>b.total-a.total)[0],hmax=fuerte?fuerte.total:0,dmax=Math.max(0,...(d.r.porDia||[]).map(q=>q.total));
  const izq=`<section class="ca-rep-heroe"><small>Vendido</small><b>${col(st.total_ventas)}</b><span>${n?plural(n,'venta','ventas')+(n>1?' · promedio '+col(st.ticket_promedio):''):'Todavía no hay ventas en estas fechas'}</span></section>
    ${n?`<section class="ca-rep-t"><h2>Cómo pagaron</h2>
      ${van.map((k,i)=>barra(k[1],partes[k[0]],pct[i],` data-m="${k[0]}"`)+(k[0]==='sinpe'?destinos:'')).join('')}
      ${nada.length?`<p class="ca-rep-cero">Nada en: ${nada.map(t=>t==='SINPE'?t:t.toLowerCase()).join(', ')}</p>`:''}
    </section>`:''}
    ${cobrado.total>0?`<section class="ca-rep-t ca-rep-cob"><div class="ca-rep-l"><span>Cobrado de fiados<small>${comoCobro} · no es venta nueva</small></span><b>${col(cobrado.total)}</b></div></section>`:''}`;
  const der=`${top.length?`<section class="ca-rep-t"><h2>Lo más vendido</h2><ol class="ca-rep-top">${top.map(p=>`<li><span>${esc(p.nombre)}</span><small>${num(p.cantidad_total)} ${/^(kg|kilo)/i.test(p.unidad||'')?'kg':/^caja/i.test(p.unidad||'')?(p.cantidad_total===1?'caja':'cajas'):'und'}</small><b>${col(p.revenue_total)}</b><i aria-hidden="true"><u style="width:${mayor?Math.max(2,Math.round(p.revenue_total*100/mayor)):0}%"></u></i></li>`).join('')}</ol>
      ${d.top.length>8?`<button type="button" class="ca-rep-mas" data-a="mas-top" aria-expanded="${E.masTop}">${E.masTop?'Ver menos':'Ver más productos'}</button>`:''}</section>`:''}
    ${personas.length?`<section class="ca-rep-t"><h2>Quién vendió</h2>${personas.map(q=>`<div class="ca-rep-l"><span>${esc(q.nombre)}<small>${plural(q.n,'venta','ventas')}</small></span><b>${col(q.total)}</b></div>`).join('')}</section>`:''}`;
  const otros=[];
  if(varios&&(d.r.porDia||[]).length){
    const mejor=d.r.porDia.slice().sort((a,b)=>b.total-a.total)[0];
    otros.push(renglon('dias','Por día','el mejor: '+largo(mejor.dia,{weekday:'long',day:'numeric'}),
      d.r.porDia.map(q=>`<div class="ca-rep-h"><span>${largo(q.dia,{weekday:'short',day:'numeric',month:'short'}).replace(/\./g,'')}</span><i aria-hidden="true"><u style="width:${Math.max(2,Math.round(q.total*100/dmax))}%"></u></i><small>${plural(q.transacciones,'venta','ventas')}</small><b>${col(q.total)}</b></div>`).join('')));
  }
  if(horas.length)otros.push(renglon('horas','A qué horas se vende más','la más fuerte: a las '+horaTxt(fuerte.hora),
    horas.map(q=>`<div class="ca-rep-h"><span>${horaTxt(q.hora)}</span><i aria-hidden="true"><u style="width:${Math.max(2,Math.round(q.total*100/hmax))}%"></u></i><small>${plural(q.n,'venta','ventas')}</small><b>${col(q.total)}</b></div>`).join('')));
  const an=x.anuladas||{n:0,total:0},dv=x.devoluciones||{n:0,total:0},menos=[];
  if(st.total_descuentos)menos.push('descuentos '+col(st.total_descuentos));
  if(an.n)menos.push(plural(an.n,'anulada','anuladas'));
  if(dv.n)menos.push(plural(dv.n,'devolución','devoluciones'));
  if(x.desechos)menos.push('desechos '+col(x.desechos));
  otros.push(renglon('menos','Descuentos, anuladas y desechos',menos.length?menos.join(' · '):'nada',
    dato('Descuentos dados',col(st.total_descuentos))+dato('IVA cobrado',col(st.total_impuesto))+
    dato('Facturas anuladas (no cuentan en lo vendido)',an.n?plural(an.n,'factura','facturas')+' · '+col(an.total):'ninguna')+
    dato('Devoluciones (ya restadas)',dv.n?plural(dv.n,'producto','productos')+' · '+col(dv.total):'ninguna')+
    dato('Desechos, al costo (no es venta)',col(x.desechos||0))));
  if(d.bajo.length){
    const bajo=d.bajo.slice().sort((a,b)=>String(a.nombre).localeCompare(String(b.nombre),'es',{sensitivity:'base'}));
    const agot=bajo.filter(p=>p.stock<=0).length;
    otros.push(renglon('bajo','Poco o sin existencias',plural(bajo.length,'producto','productos')+(agot?' · '+plural(agot,'agotado','agotados'):''),
      `<div class="ca-rep-bajo">${bajo.map(p=>`<div class="ca-rep-l chico"><span>${esc(p.nombre)}${p.stock_minimo>0?`<small>mínimo ${num(p.stock_minimo)} ${esc(p.unidad==='unidad'?'und':p.unidad||'')}</small>`:''}</span><b class="${p.stock<=0?'mal':''}">${p.stock<=0?'Agotado':'Quedan '+num(p.stock)}</b></div>`).join('')}</div>`));
  }
  pon(cuerpo,`<div class="ca-rep-2${n?'':' sin'}"><div>${izq}</div>${n?`<div>${der}</div>`:''}</div><div class="ca-rep-otros">${otros.join('')}</div>`);
}

// La llama calma-pos.js en cada repaso: arma la vista una vez y, de ahí en adelante, solo se vuelve a leer cada tanto
function pintar(p){
  if(!p||!window.db||!window.db.reportes)return;
  let m=$(':scope > .ca-rep',p);
  if(m)return;
  m=armar(p);marcar(m);cargar().catch(e=>{console.warn('[pos] reportes',e);pon($('.ca-rep-cuerpo',m),'<p class="ca-rep-vacio">No se pudieron leer las ventas. Tocá «Hoy» para probar otra vez.</p>');});
}
const visible=()=>!!$('.app-main .page > .ca-rep');
const otraVez=()=>{if(visible())cargar().catch(()=>{});};
window.addEventListener('pos-base-nueva',otraVez);
window.addEventListener('pos-dia-nuevo',otraVez);
setInterval(()=>{if(D.visibilityState==='visible'&&Date.now()-ultimo>14000)otraVez();},15000);

return{pintar,otraVez};
})();
