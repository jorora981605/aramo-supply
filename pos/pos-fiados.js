/* pos-fiados.js — «Fiados» en el ARAMO POS computadora (punto 89 del dueño, 27 dic 2026: «en el POS debajo de punto de venta… que diga
   fiado para poder identificarlo»).
   · El programa (React) no tiene esta pantalla: se pone aquí. Un renglón «Fiados» en el menú, debajo de «Punto de Venta», y la pantalla
     dentro de .app-main; lo del programa queda escondido (no se quita) mientras está abierta. Se cierra al tocar otra opción.
   · Usa las mismas órdenes que «Fiados» del POS celular (cobrar.js): db.fiados.clientes / cliente / abonar / anularPago. Los dos dicen
     lo mismo. El pago entra a la caja abierta y queda a nombre de quien entró (lo pone pos-web.js).
   · Solo con Calma y solo en la compu (pos/index.html). El menú lo arma calma-pos.js llamando a PosFiados.menu(). */
window.PosFiados=(function(){
'use strict';
const D=document,H=D.documentElement;
const SUCS={moravia:'Moravia',angeles:'Los Ángeles'};
const METODOS={efectivo:'Efectivo',sinpe:'SINPE',tarjeta:'Tarjeta'};
let abierto=false,L=[],sel='',C=null,cfg={},caja=null,busca='',pedido=0,ultimo=0,tarde=0,ocupado=false,aldia=false;

const calma=()=>H.classList.contains('calma')&&!D.getElementById('cb');
const $=(s,c)=>(c||D).querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col=n=>'₡'+Math.round(+n||0).toLocaleString('es-CR');
const telTxt=t=>t?t.slice(0,4)+'-'+t.slice(4):'';
const ic=(n,t)=>window.Calma?window.Calma.icono(n,{t:t||20}):'';
const llana=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\s+/g,' ').trim();
const fecha=s=>{const d=new Date(/T/.test(String(s))?s:String(s).replace(' ','T'));return isNaN(d)?null:d;};
const diaHora=s=>{const d=fecha(s);if(!d)return String(s||'');return d.toLocaleDateString('es-CR',{weekday:'short',day:'numeric',month:'short'}).replace(/[.,]/g,'')+' · '+d.toLocaleTimeString('es-CR',{hour:'numeric',minute:'2-digit'});};
// «desde hoy», «desde ayer», «desde el 12 de diciembre»
function desde(s){
  const d=fecha(s);if(!d)return '';
  const cero=x=>new Date(x.getFullYear(),x.getMonth(),x.getDate()).getTime(),n=Math.round((cero(new Date())-cero(d))/864e5);
  return n<=0?'desde hoy':n===1?'desde ayer':'desde el '+d.toLocaleDateString('es-CR',Object.assign({day:'numeric',month:'long'},d.getFullYear()!==new Date().getFullYear()?{year:'numeric'}:{}));
}
const suc=()=>{try{return window.POSWEB.estado().SUC||'';}catch(e){return '';}};
const avisar=(t,mal)=>{if(window.Calma&&window.Calma.avisar)window.Calma.avisar(t,{mal:!!mal,ms:5000});};
function destinos(){
  let l=[];try{const a=JSON.parse(cfg.sinpe_destinos||'[]');if(Array.isArray(a))l=a.filter(x=>x&&(x.nombre||x.tel)).map(x=>({nombre:String(x.nombre||'').trim(),tel:String(x.tel||'').trim()}));}catch(e){}
  if(!l.length&&cfg.sinpe_numero)l=[{nombre:'Tienda',tel:String(cfg.sinpe_numero).trim()}];
  return l.map(x=>x.tel?`${x.nombre||'SINPE'} · ${x.tel}`:x.nombre);
}

/* ---------- El renglón del menú ---------- */
function menu(){
  const nav=$('.sidebar-nav');
  if(!nav||!calma()){if(abierto&&!nav)cerrar();return;}
  let b=$(':scope > .ca-po-fiados',nav);
  if(!b){
    const uno=$(':scope > a.nav-link',nav);if(!uno)return;
    b=D.createElement('button');b.type='button';b.className='nav-link ca-po-fiados';
    b.innerHTML='<span class="nav-icon"></span><span class="ca-po-t">Fiados</span><b></b>';
    b.addEventListener('click',()=>abrir());
    nav.insertBefore(b,uno.nextSibling);
    ultimo=0;
  }
  pintarMenu();
  if(abierto)montar();
  refrescar();
}
function pintarMenu(){
  const b=$('.sidebar-nav > .ca-po-fiados');if(!b)return;
  if(b.classList.contains('active')!==abierto){b.classList.toggle('active',abierto);if(abierto)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');}
  const deben=L.filter(c=>c.debe>0),tot=deben.reduce((s,c)=>s+c.debe,0),n=b.lastElementChild;
  const t=deben.length?col(tot):'';
  if(n.textContent!==t)n.textContent=t;
  const de=deben.length?`Fiados: ${deben.length===1?'1 persona debe':deben.length+' personas deben'} ${col(tot)}`:'Fiados: nadie debe';
  if(b.title!==de){b.title=de;b.setAttribute('aria-label',de);}
}
// Se vuelve a leer cuando algo cambia en la pantalla (una venta, un pago), sin consultar la base a cada instante
function refrescar(ya){
  if(!window.db||!window.db.fiados||!calma())return;
  const t=Date.now();
  if(!ya&&t-ultimo<3000){if(!tarde)tarde=setTimeout(()=>{tarde=0;refrescar(true);},3000);return;}
  ultimo=t;cargar().catch(e=>console.warn('[pos] fiados',e));
}
async function cargar(){
  const mi=++pedido;
  const [lista,cli,c,cf]=await Promise.all([window.db.fiados.clientes(),sel&&abierto?window.db.fiados.cliente(sel):null,abierto?window.db.caja.actual():caja,abierto?window.db.config.obtenerTodo():cfg]);
  if(mi!==pedido)return;
  L=lista||[];caja=c;cfg=cf||{};
  if(sel&&abierto){C=cli;if(!C)sel='';}
  pintarMenu();if(abierto)pintar();
}

/* ---------- La pantalla ---------- */
function abrir(){
  if(!calma()||!$('.app-main'))return;
  const x=$('.ca-vt-x');if(x&&H.hasAttribute('data-ca-ventana'))x.click();
  if(!abierto){abierto=true;sel='';C=null;busca='';aldia=false;H.setAttribute('data-ca-fiados','');}
  else{sel='';C=null;}
  montar();pintar();pintarMenu();refrescar(true);
  if(D.activeElement&&D.activeElement.blur&&!matchMedia('(min-width:821px)').matches)D.activeElement.blur();
  else{const i=$('.ca-fi-buscar input');if(i)i.focus();}
}
function cerrar(){
  if(!abierto)return;
  abierto=false;sel='';C=null;H.removeAttribute('data-ca-fiados');
  const p=$('.ca-fi');if(p)p.remove();
  pintarMenu();
  try{window.dispatchEvent(new CustomEvent('pos-fiados'));window.dispatchEvent(new Event('resize'));}catch(e){}
}
// El panel vive dentro de .app-main; si el programa vuelve a pintar y lo pierde, se vuelve a poner
function montar(){
  const main=$('.app-main');if(!main)return null;
  let p=$('.ca-fi');
  if(p&&p.parentNode===main)return p;
  if(p)p.remove();
  p=D.createElement('section');p.className='ca-fi';p.setAttribute('aria-label','Fiados');
  p.innerHTML=`<header class="ca-fi-tit"><h1>Fiados</h1></header>
    <div class="ca-fi-2">
      <div class="ca-fi-izq">
        <div class="ca-fi-hero" aria-live="polite"></div>
        <label class="ca-fi-buscar">${ic('buscar',20)}<input type="text" placeholder="Buscar por nombre o teléfono" autocomplete="off" spellcheck="false" aria-label="Buscar por nombre o teléfono"></label>
        <div class="ca-fi-lista"></div>
      </div>
      <div class="ca-fi-der"></div>
    </div>`;
  main.appendChild(p);
  const i=$('input',p);i.value=busca;
  i.addEventListener('input',()=>{busca=i.value;pintarLista();});
  p.addEventListener('click',toque);
  return p;
}
function pon(el,html){if(el&&el.__h!==html){el.__h=html;el.innerHTML=html;}}
function pintar(){
  const p=montar();if(!p)return;
  const deben=L.filter(c=>c.debe>0),tot=deben.reduce((s,c)=>s+c.debe,0);
  pon($('.ca-fi-hero',p),`<small>Por cobrar</small><b>${col(tot)}</b><span>${deben.length===0?'Nadie debe nada':deben.length===1?'1 persona debe':deben.length+' personas deben'}</span>`);
  pintarLista();pintarUno();
  if(sel)p.setAttribute('data-uno','');else p.removeAttribute('data-uno');
}
function fila(c){
  const sub=[c.tel?telTxt(c.tel):'sin teléfono',c.debe>0?'debe '+desde(c.desde):c.aFavor>0?'tiene '+col(c.aFavor)+' a favor':'al día'].join(' · ');
  return `<button type="button" class="ca-fi-f${c.clave===sel?' si':''}" data-k="${esc(c.clave)}"${c.clave===sel?' aria-current="true"':''}><span><b>${esc(c.cliente||'Sin nombre')}</b><small>${esc(sub)}</small></span><em>${c.debe>0?col(c.debe):'✓'}</em></button>`;
}
function pintarLista(){
  const el=$('.ca-fi-lista');if(!el)return;
  const q=llana(busca),qn=busca.replace(/\D/g,'');
  const va=c=>!q||llana(c.cliente).includes(q)||(qn.length>2&&String(c.tel).includes(qn));
  const orden=(a,b)=>String(a.cliente||'').localeCompare(String(b.cliente||''),'es',{sensitivity:'base'});
  const deben=L.filter(c=>c.debe>0&&va(c)).sort(orden),otros=L.filter(c=>!(c.debe>0)&&va(c)).sort(orden);
  let html=deben.map(fila).join('');
  if(!deben.length)html=`<p class="ca-fi-vacio">${q?'No hay nadie con «'+esc(busca.trim())+'» que deba.':'Nadie debe nada. Para fiar, al cobrar escogé «Fiado».'}</p>`;
  if(otros.length){
    const ver=aldia||!!q;
    html+=`<button type="button" class="ca-fi-mas" data-a="aldia" aria-expanded="${ver}"><span>Ya pagaron todo</span><small>${otros.length}</small></button>`+(ver?otros.map(fila).join(''):'');
  }
  pon(el,html);
}
function pintarUno(){
  const el=$('.ca-fi-der');if(!el)return;
  if(!sel||!C){pon(el,`<div class="ca-fi-nada">${ic('libro',34)}<p>${L.length?'Tocá un nombre para ver lo que se llevó, lo que ha pagado y recibir un pago.':'Aquí sale la cuenta de cada persona a la que se le fía.'}</p></div>`);return;}
  const c=C;
  const movs=[...c.ventas.map(v=>({t:'v',f:v.fecha,v})),...c.pagos.map(p=>({t:'p',f:p.fecha,p}))].sort((a,b)=>String(b.f).localeCompare(String(a.f)));
  const prods=v=>(v.items||[]).map(i=>`${esc(i.nombre)} ${String(Math.round((+i.cantidad||0)*1000)/1000).replace('.',',')}${/^kg|kilo/i.test(i.unidad||'')?' kg':''}`).join(', ');
  pon(el,`<button type="button" class="ca-fi-volver" data-a="volver">${ic('flecha',18)}<span>Todos los fiados</span></button>
    <div class="ca-fi-cab"><h2>${esc(c.cliente||'Sin nombre')}</h2><p>${c.tel?telTxt(c.tel):'Sin teléfono'}</p></div>
    <div class="ca-fi-debe${c.debe>0?'':' cero'}"><small>${c.debe>0?'Debe':c.aFavor>0?'Tiene a favor':'Está al día'}</small><b>${col(c.debe>0?c.debe:c.aFavor)}</b><span>Se llevó ${col(c.fiado)} · ha pagado ${col(c.pagado)}</span></div>
    <div class="ca-fi-acc">
      <button type="button" class="ca-fi-pagar" data-a="pagar">${ic('efectivo',22)}<span>Recibir un pago</span></button>
      ${c.debe>0?`<button type="button" class="ca-fi-wa" data-a="cuenta">${ic('enviar',22)}<span>Mandar la cuenta por WhatsApp</span></button>`:''}
    </div>
    <h3>Lo que se llevó y lo que pagó</h3>
    <ul class="ca-fi-movs">${movs.map(m=>m.t==='v'
      ?`<li class="v"><div><b>Se llevó</b><small>${esc(diaHora(m.v.fecha))}${m.v.vendedor||m.v.cajero?' · '+esc(m.v.vendedor||m.v.cajero):''}</small><p>${prods(m.v)||'Sin detalle'}</p><button type="button" data-a="factura" data-id="${m.v.id}">Ver la factura</button></div><span><em>${col(m.v.total)}</em><i class="${m.v.pagada?'ok':''}">${m.v.pagada?'pagada':m.v.abonado>0?'falta '+col(m.v.total-m.v.abonado):'sin pagar'}</i></span></li>`
      :`<li class="p"><div><b>Pagó · ${esc(METODOS[m.p.metodo]||m.p.metodo)}</b><small>${esc(diaHora(m.p.fecha))}${m.p.usuario?' · recibió '+esc(m.p.usuario):''}${m.p.sinpe_destino?' · a '+esc(String(m.p.sinpe_destino).split(' · ')[0]):''}</small><button type="button" data-a="anular" data-id="${m.p.id}">Anular este pago</button></div><span><em>−${col(m.p.monto)}</em></span></li>`).join('')}</ul>`);
}
async function ver(clave){
  sel=clave;C=null;const c=await window.db.fiados.cliente(clave);
  if(sel!==clave)return;
  if(!c){sel='';avisar('Ese cliente ya no tiene fiados',true);}C=c;pintar();
  const el=$('.ca-fi-der');if(el)el.scrollTop=0;
}
function toque(e){
  const f=e.target.closest('.ca-fi-f');
  if(f){ver(f.dataset.k);return;}
  const b=e.target.closest('[data-a]');if(!b)return;
  const a=b.dataset.a;
  if(a==='aldia'){aldia=!aldia;pintarLista();}
  else if(a==='volver'){sel='';C=null;pintar();}
  else if(a==='pagar')pagar();
  else if(a==='cuenta')cuenta();
  else if(a==='anular')anular(+b.dataset.id);
  else if(a==='factura')factura(+b.dataset.id);
}

/* ---------- Recibir un pago ---------- */
async function pagar(){
  const c=C;if(!c||ocupado)return;
  try{caja=await window.db.caja.actual();cfg=await window.db.config.obtenerTodo()||{};}catch(e){}
  if(!caja){avisar('Abrí la caja para recibir pagos',true);return;}
  const ds=destinos();let metodo='',destino=ds.length===1?ds[0]:'';
  const h=window.Calma.hoja(`¿Cuánto paga ${c.cliente||'el cliente'}?`,
    `<p class="ca-fi-h-s">${c.debe>0?'Debe '+col(c.debe):'No debe nada: queda a favor'}</p>
     <label class="ca-fi-monto"><b aria-hidden="true">₡</b><input type="text" inputmode="numeric" maxlength="10" autocomplete="off" aria-label="Cuánto paga" value="${c.debe>0?c.debe:''}"></label>
     <p class="ca-fi-h-t">¿Cómo paga?</p>
     <div class="ca-fi-met" role="group" aria-label="Cómo paga">${Object.keys(METODOS).map(k=>`<button type="button" data-m="${k}" aria-pressed="false">${ic(k,22)}<span>${METODOS[k]}</span></button>`).join('')}</div>
     <div class="ca-fi-dest" hidden><p class="ca-fi-h-t">¿A quién le hicieron el SINPE?</p>${ds.map(x=>`<button type="button" data-d="${esc(x)}" aria-pressed="${x===destino}">${esc(x)}</button>`).join('')}</div>
     <button type="button" class="ca-fi-ok" disabled></button><p class="ca-fi-err" role="alert"></p>`,{clase:'ca-fi-hoja'});
  const i=$('.ca-fi-monto input',h),ok=$('.ca-fi-ok',h),err=$('.ca-fi-err',h),dest=$('.ca-fi-dest',h);
  const monto=()=>Math.round(+i.value.replace(/\D/g,'')||0);
  const mirar=()=>{
    const n=monto(),falta=!n?'Poné cuánto paga':!metodo?'Escogé cómo paga':metodo==='sinpe'&&ds.length>1&&!destino?'Escogé a quién le llegó':'';
    dest.hidden=!(metodo==='sinpe'&&ds.length>1);
    ok.disabled=!!falta;ok.textContent=falta||`Anotar el pago de ${col(n)}`;
  };
  const anotar=async()=>{
    if(ok.disabled||ocupado)return;
    const n=monto();ocupado=true;ok.disabled=true;err.textContent='';
    try{
      const r=await window.db.fiados.abonar({cliente:c.cliente,tel:c.tel,monto:n,metodo,sinpe_destino:metodo==='sinpe'?destino:''});
      if(!r||r.ok===false)throw new Error(r&&r.error||'No se pudo anotar el pago');
      try{window.POSWEB.subir();}catch(e){}
      const ahora=r.pendiente?Math.max(0,c.debe-n):+r.debe||0,m=metodo;
      await cargar();
      listo(c,n,m,ahora,!!r.pendiente);
    }catch(e){err.textContent=String(e&&e.message||e);ok.disabled=false;}
    ocupado=false;
  };
  h.addEventListener('click',e=>{
    const m=e.target.closest('[data-m]'),d=e.target.closest('[data-d]');
    if(m){metodo=m.dataset.m;h.querySelectorAll('[data-m]').forEach(x=>x.setAttribute('aria-pressed',x===m));mirar();}
    else if(d){destino=d.dataset.d;h.querySelectorAll('[data-d]').forEach(x=>x.setAttribute('aria-pressed',x===d));mirar();}
    else if(e.target.closest('.ca-fi-ok'))anotar();
  });
  i.addEventListener('input',()=>{const v=i.value.replace(/\D/g,'');if(v!==i.value)i.value=v;mirar();});
  i.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Enter'){e.preventDefault();anotar();}else if(e.key==='Escape')window.Calma.cerrar();});
  mirar();setTimeout(()=>{i.focus();i.select();},120);
}
function mensaje(c,tel,texto){
  if(window.AramoWA)window.AramoWA.mandar({tel,nombre:c.cliente,texto});
  else window.open('https://wa.me/'+(tel?'506'+tel:'')+'?text='+encodeURIComponent(texto),'_blank','noopener');
}
function listo(c,n,metodo,ahora,enFila){
  const h=window.Calma.hoja(enFila?'Pago en la fila':'Pago anotado',
    `<p class="ca-fi-h-s">${col(n)} · ${METODOS[metodo]}</p><p class="ca-fi-queda">${ahora>0?'Ahora debe <b>'+col(ahora)+'</b>':'<b>Quedó al día</b>'}</p>
     <button type="button" class="ca-fi-ok" data-a="listo">Listo</button>${c.tel?'<button type="button" class="ca-fi-otro" data-a="comp">Mandarle el comprobante</button>':''}`,{clase:'ca-fi-hoja'});
  h.addEventListener('click',e=>{
    const b=e.target.closest('[data-a]');if(!b)return;
    window.Calma.cerrar();
    if(b.dataset.a==='comp')mensaje(c,c.tel,`*${cfg.empresa_nombre||'ARAMO'}* · ${SUCS[suc()]||''}\nRecibimos su pago de ${col(n)} (${METODOS[metodo]}).\n${ahora>0?'Queda debiendo '+col(ahora)+'.':'¡Quedó al día! Gracias.'}`);
  });
}
function cuenta(){
  const c=C;if(!c||!(c.debe>0))return;
  const pend=c.ventas.filter(v=>!v.pagada).map(v=>`· ${diaHora(v.fecha)}: ${col(v.total-(v.abonado||0))}`).slice(-8).join('\n');
  mensaje(c,c.tel,`Hola ${c.cliente||''}, le saluda ${cfg.empresa_nombre||'ARAMO'} (${SUCS[suc()]||''}).\nLe recordamos que tiene pendiente *${col(c.debe)}*:\n${pend}\n¡Gracias!`);
}
async function factura(id){
  if(!window.PosFactura)return;
  const v=await window.db.ventas.obtener(id);if(!v)return;
  window.PosFactura.abrir({v,cfg,suc:suc(),tel:v.cliente_tel||(C&&C.tel)||''});
}

/* ---------- Anular un pago: con PIN de administrador, igual que en el celular ---------- */
function anular(id){
  const c=C,p=c&&c.pagos.find(x=>x.id===id);if(!p||$('.pw-pin'))return;
  const v=D.createElement('div');v.className='pw-pin ca-fi-pin';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label','Anular el pago');
  v.innerHTML=`<form class="pw-pin-c" autocomplete="off"><h2>Anular el pago de ${col(p.monto)}</h2><p>${esc(diaHora(p.fecha))} · ${esc(METODOS[p.metodo]||p.metodo)}. Solo un administrador: poné el PIN.</p><input type="password" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="PIN de administrador"><div><button type="button">Cancelar</button><button type="submit">Anular</button></div></form>`;
  D.body.appendChild(v);
  const i=$('input',v),s=$('p',v);let va=false;
  const cerrarPin=()=>v.remove();
  const probar=async()=>{
    if(va||!/^\d{4}$/.test(i.value))return;va=true;
    let r=null;try{r=await window.db.cajeros.verificarAdmin(i.value);}catch(e){}
    if(!r||!r.ok){va=false;i.value='';s.textContent='Ese PIN no es de un administrador. Probá otra vez.';s.classList.add('mal');i.focus();return;}
    cerrarPin();
    try{
      const x=await window.db.fiados.anularPago(p.id,{motivo:'Anulado desde la computadora',quien:r.nombre||''});
      if(x&&x.ok===false)throw new Error(x.error);
      try{window.POSWEB.subir();}catch(e){}
      avisar('Pago anulado');await cargar();
    }catch(e){avisar('No se pudo anular el pago'+(e&&e.message?': '+e.message:''),true);}
  };
  i.addEventListener('input',()=>{i.value=i.value.replace(/\D/g,'');probar();});
  $('form',v).addEventListener('submit',e=>{e.preventDefault();probar();});
  $('button[type=button]',v).addEventListener('click',cerrarPin);
  v.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')cerrarPin();});
  i.focus();setTimeout(()=>i.focus(),60);
}

/* ---------- Se cierra al tocar otra opción; las teclas del Punto de Venta de atrás no hacen nada ---------- */
D.addEventListener('click',e=>{
  if(!abierto||!e.target.closest)return;
  if(e.target.closest('.sidebar-nav a.nav-link, a.ca-po-fila'))cerrar();
},true);
window.addEventListener('hashchange',()=>cerrar());
window.addEventListener('keydown',e=>{
  if(!abierto||(window.PosPedidos&&window.PosPedidos.abierto()))return;
  if(/^F([1-46-9]|10|12)$/.test(e.key)){e.preventDefault();e.stopImmediatePropagation();return;}
  if($('.ca-hoja,.pw-pin,.pf-capa'))return;
  e.stopImmediatePropagation();
  if(e.key==='Escape'){
    const i=$('.ca-fi-buscar input');
    if(sel){sel='';C=null;pintar();}else if(i&&i.value){i.value='';busca='';pintarLista();}else cerrar();
  }
},true);
window.addEventListener('pos-base-nueva',()=>refrescar(true));
setInterval(()=>{if(D.visibilityState==='visible'&&$('.sidebar-nav'))refrescar(true);},20000);

return{menu,abrir,cerrar,abierto:()=>abierto,refrescar:()=>refrescar(true)};
})();
