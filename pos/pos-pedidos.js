/* pos-pedidos.js — «Pedidos» (antes «Mostrador») DENTRO del ARAMO POS, en la computadora y en el celular (2026-11-28).
   El dueño: «que los pedidos siempre se abran dentro del mostrador… que no se abra en el POS y todo se rellene desde el mostrador,
   o mejor aún que el MOSTRADOR esté dentro del POS para que todo sea más ordenado y llegue al mismo lugar… para ambos ARAMO POS».
   · «🧺 Pedidos» abre Pedidos de esta tienda encima del POS (../APP.html?solo=pedidos&suc=… en un marco, lo hace puerta.js).
     Ahí se acepta, se pesa, se manda la cotización (el cliente confirma) y se cobra. La venta entra sola a este POS por
     aramo_pos_pendientes (pos-mostrador.js): nada se abre como tiquete.
   · «✕ Cerrar» de Pedidos avisa con postMessage {tipo:'aramo-pedidos-cerrar'} y se vuelve al POS donde estaba.
   · Pedidos manda cada 4 s {tipo:'aramo-pedidos-estado',nuevos,alistando,listos}: el número del botón. Sin Pedidos abierto,
     el número sale de los pedidos que ya conoce este aparato (aramo-nube.js).
   · PosPedidos.abrir(id) abre Pedidos directo en ese pedido (#ver=<id>).
   · (22 dic 2026) Con #pedidos, Pedidos se abre YA, antes de que el POS termine de cargar: no se asoma ni el POS ni Inventario.
     «#pedidos~inicio» = se llegó desde el Inicio: «Atrás» de la barra de abajo devuelve al Inicio; si se abrió desde el POS, al POS. */
window.PosPedidos=(function(){
'use strict';
const D=document;
let capa=null,marco=null,boton=null,cargado=false,desdeInicio=false,cuenta={nuevos:0,alistando:0,listos:0};
const subs=new Set();
const suc=()=>{try{const s=window.POSWEB&&window.POSWEB.estado().SUC;if(s)return s;}catch(e){}return new URLSearchParams(location.search).get('suc')||'';};
const url=id=>'../APP.html?solo=pedidos&suc='+encodeURIComponent(suc())+(id?'#ver='+encodeURIComponent(id):'');
function armar(){
  if(capa)return;
  capa=D.createElement('div');capa.className='pp-capa';capa.hidden=true;capa.setAttribute('role','dialog');capa.setAttribute('aria-label','Pedidos');
  marco=D.createElement('iframe');marco.className='pp-marco';marco.title='Pedidos';marco.setAttribute('allow','clipboard-write');
  const esp=D.createElement('p');esp.className='pp-espera';esp.setAttribute('role','status');esp.textContent='Abriendo Pedidos…';
  capa.append(esp,marco);D.body.appendChild(capa);
}
const espera=t=>{const e=capa&&capa.querySelector('.pp-espera');if(e){e.textContent=t;capa.classList.toggle('pp-tapa',t!=='Abriendo Pedidos…');}};
// Al Inicio de ARAMO: el POS guarda y suelta la caja como siempre (salirYa); mientras tanto no se ve el POS
function alInicio(){
  espera('Volviendo al Inicio…');
  try{if(window.POSWEB&&window.POSWEB.salir){window.POSWEB.salir();setTimeout(()=>espera('Abriendo Pedidos…'),20000);return;}}catch(e){}
  location.href='../APP.html';
}
function abrir(id,inicio){
  if(!suc())return false;
  armar();desdeInicio=!!inicio;
  if(!cargado||id){marco.src=url(id);cargado=true;}   // la primera vez, o directo en un pedido
  capa.hidden=false;D.documentElement.classList.add('pp-abierto');
  pintar();return true;
}
function cerrar(){if(capa)capa.hidden=true;D.documentElement.classList.remove('pp-abierto');contar();pintar();try{marco&&marco.blur();}catch(e){}}
const abierto=()=>!!(capa&&!capa.hidden);
window.addEventListener('message',e=>{
  if(e.origin!==location.origin||!e.data||typeof e.data!=='object')return;
  if(!marco||e.source!==marco.contentWindow)return;
  if(e.data.tipo==='aramo-pedidos-cerrar')cerrar();
  else if(e.data.tipo==='aramo-pedidos-inicio')alInicio();
  else if(e.data.tipo==='aramo-pedidos-atras'){if(desdeInicio)alInicio();else cerrar();}
  else if(e.data.tipo==='aramo-pedidos-estado'){cuenta={nuevos:+e.data.nuevos||0,alistando:+e.data.alistando||0,listos:+e.data.listos||0};pintar();}
});
D.addEventListener('keydown',e=>{if(e.key==='Escape'&&abierto())cerrar();});
// El POS termina de cargar debajo: que no le robe el teclado a Pedidos
D.addEventListener('focusin',e=>{if(abierto()&&capa&&!capa.contains(e.target)&&e.target.blur){e.target.blur();try{marco.focus();}catch(x){}}},true);
// El número sin abrir Pedidos: los pedidos de esta tienda que ya conoce este aparato
function contar(){
  const N=window.AramoNube;if(!N||typeof N.lista!=='function')return;
  let L=[];try{L=N.lista()||[];}catch(e){}
  const s=suc(),hoy=Date.now()-3*864e5;
  const antes=typeof N.antesDe==='function'?N.antesDe(s):[];   // uno de un día anterior sin hacer nunca se deja de contar (dueño, 24 dic 2026)
  L=L.filter(o=>o&&o.sucursal===s&&!o.prueba&&((Date.parse(o.created||0)||0)>hoy||antes.includes(o)));
  cuenta={nuevos:L.filter(o=>o.estado==='nuevo').length,alistando:L.filter(o=>o.estado==='alistando').length,listos:L.filter(o=>o.estado==='listo'&&!o.cobro).length};
  pintar();
}
function texto(){const n=cuenta.nuevos;return n?(n===1?'1 nuevo':n+' nuevos'):cuenta.alistando?(cuenta.alistando===1?'1 alistando':cuenta.alistando+' alistando'):'';}
function pintar(){
  if(boton){
    const t=texto();
    boton.innerHTML=`<span aria-hidden="true">🧺</span><span>Pedidos</span>${t?`<b>${t}</b>`:''}`;
    boton.classList.toggle('hay',cuenta.nuevos>0);boton.hidden=abierto();
  }
  subs.forEach(f=>{try{f(cuenta);}catch(e){}});
}
// El botón flotante (en la compu); el celular lo pone en su propia pantalla con PosPedidos.on(…)
function ponerBoton(){
  if(boton||!suc())return;
  boton=D.createElement('button');boton.type='button';boton.className='pp-boton';boton.setAttribute('aria-label','Abrir Pedidos de La Feria');
  boton.addEventListener('click',()=>abrir());D.body.appendChild(boton);
  pintar();
}
function iniciar(o){
  o=o||{};
  if(o.boton)ponerBoton();
  const N=window.AramoNube;
  if(N){try{N.on(()=>{if(!abierto())contar();});if(o.conectar)N.conectar().then(contar).catch(()=>{});}catch(e){}}
  contar();setInterval(()=>{if(!abierto())contar();},15000);
  porEnlace();
}
// Desde el menú principal de ARAMO (o un aviso de pedido nuevo) se llega con #pedidos o #pedidos=<id>: se abre Pedidos de una.
// Con el POS ya abierto (hashchange) «Atrás» vuelve a ese POS: no se cierra lo que se estaba cobrando.
function porEnlace(ev){
  if(window.__aramoAEntrar)return false;   // primero hay que decir quién es (pos-entrada.js); después se vuelve aquí con el mismo enlace
  const m=location.hash.match(/^#pedidos(~inicio)?(?:=(.+))?$/);if(!m)return false;
  try{history.replaceState(null,'',location.pathname+location.search);}catch(e){}
  const id=m[2]?decodeURIComponent(m[2]):null;
  const ir=()=>{if(!abrir(id,!!m[1]&&!ev))setTimeout(ir,400);};
  if(D.body)ir();
  else{const o=new MutationObserver(()=>{if(D.body){o.disconnect();ir();}});o.observe(D.documentElement,{childList:true});}   // apenas existe la página, antes de que se vea el POS
  return true;
}
window.addEventListener('hashchange',porEnlace);
try{navigator.serviceWorker.addEventListener('message',e=>{if(e.data&&e.data.tipo==='abrir')abrir(e.data.id||null);else if(e.data&&e.data.tipo==='novedad'){const N=window.AramoNube;if(N&&N.sincronizar)N.sincronizar(true);}});}catch(e){}
porEnlace();   // de una: sin esperar a que el POS cargue
return{abrir,cerrar,abierto,iniciar,contar,on:f=>{subs.add(f);return()=>subs.delete(f);},get cuenta(){return cuenta;}};
})();
