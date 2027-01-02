/* pos-conteo.js — contar la plata por monedas y billetes (dueño, 1 ene 2027). Lo usan los dos POS para abrir y cerrar la caja.

   PosConteo.montar(contenedor, opciones) → { el, total(), detalle(), limpiar(), poner(valor), enfocar() }
     opciones.valor        lo que ya estaba contado: {'1000':2,'500':3}  (también acepta lo que devuelve detalle())
     opciones.alCambiar    (total, detalle) cada vez que cambia algo
     opciones.alTerminar   () al tocar Enter en la última casilla
     opciones.sinTotal     true si quien lo monta ya pinta su propio total
     opciones.rotulo       la palabra del total (por defecto «Total»)
   detalle() → [{denominacion:1000, tipo:'billete'|'moneda', cantidad:2, subtotal:2000}, …] solo lo que tiene cantidad
               (es lo mismo que guardan caja:abrir y caja:cerrar en arqueo_detalle).
   Solo hay estas denominaciones, ninguna más. El CSS va en pos-conteo.css (todo bajo html.calma). */
(function(){
'use strict';
if(window.PosConteo)return;

const MONEDAS=[5,10,25,50,100,500],BILLETES=[1000,2000,5000,10000,20000];
const TODAS=MONEDAS.concat(BILLETES);
const MAXIMO=9999;   // más que eso en una sola denominación es un dedazo
const miles=n=>String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,'.');
const col=n=>'₡'+Math.round(+n||0).toLocaleString('es-CR');   // los montos, como en el resto de los POS
const tipoDe=d=>d>=1000?'billete':'moneda';
const entero=v=>{const n=Math.floor(+v||0);return n>0?Math.min(MAXIMO,n):0;};

// {'1000':2} o [{denominacion,cantidad}] → {1000:2}, solo denominaciones que existen
function leer(valor){
  const o={};
  if(Array.isArray(valor))valor.forEach(x=>{if(x&&TODAS.includes(+x.denominacion))o[+x.denominacion]=entero(x.cantidad);});
  else if(valor&&typeof valor==='object')Object.keys(valor).forEach(k=>{if(TODAS.includes(+k))o[+k]=entero(valor[k]);});
  return o;
}
const sumar=valor=>{const o=leer(valor);return TODAS.reduce((s,d)=>s+d*(o[d]||0),0);};

const fila=d=>{
  const t=tipoDe(d),que=(t==='moneda'?'monedas':'billetes')+' de '+miles(d);
  return `<div class="pco-f" data-d="${d}">
    <span class="pco-pieza pco-${t} pco-d${d}" aria-hidden="true"><b>${miles(d)}</b></span>
    <small class="pco-sub"></small>
    <button type="button" class="pco-b pco-menos" data-pco="-1" tabindex="-1" aria-label="Quitar una de las ${que}" disabled>−</button>
    <input class="pco-n" type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="next" maxlength="4" placeholder="0" aria-label="Cuántas ${que}">
    <button type="button" class="pco-b pco-mas" data-pco="1" tabindex="-1" aria-label="Sumar una de las ${que}">+</button>
  </div>`;
};

function montar(contenedor,opciones){
  const o=opciones||{},cant={};
  const el=document.createElement('div');el.className='pco';
  el.innerHTML=`<section class="pco-g" aria-label="Monedas"><h3>Monedas</h3>${MONEDAS.map(fila).join('')}</section>
    <section class="pco-g" aria-label="Billetes"><h3>Billetes</h3>${BILLETES.map(fila).join('')}</section>
    ${o.sinTotal?'':`<div class="pco-total" role="status"><span></span><b></b></div>`}`;
  contenedor.appendChild(el);
  const filas=new Map(TODAS.map(d=>{const f=el.querySelector(`.pco-f[data-d="${d}"]`);return [d,{f,n:f.querySelector('.pco-n'),sub:f.querySelector('.pco-sub'),menos:f.querySelector('.pco-menos')}];}));
  const entradas=[...el.querySelectorAll('.pco-n')];
  const rotulo=el.querySelector('.pco-total span');if(rotulo)rotulo.textContent=o.rotulo||'Total';

  const total=()=>TODAS.reduce((s,d)=>s+d*(cant[d]||0),0);
  const detalle=()=>TODAS.filter(d=>cant[d]>0).map(d=>({denominacion:d,tipo:tipoDe(d),cantidad:cant[d],subtotal:d*cant[d]}));
  function pintarFila(d,conCasilla){
    const x=filas.get(d),n=cant[d]||0;
    if(conCasilla!==false)x.n.value=n?String(n):'';
    x.sub.textContent=n?col(d*n):'';x.menos.disabled=!n;x.f.classList.toggle('pco-hay',!!n);
  }
  function pintarTotal(){const b=el.querySelector('.pco-total b');if(b)b.textContent=col(total());}
  function cambio(){pintarTotal();if(o.alCambiar)o.alCambiar(total(),detalle());}
  function poner(valor){const v=leer(valor);TODAS.forEach(d=>{cant[d]=v[d]||0;pintarFila(d);});cambio();}

  el.addEventListener('click',e=>{
    const b=e.target.closest('.pco-b');if(!b||b.disabled)return;
    const d=+b.closest('.pco-f').dataset.d;cant[d]=entero((cant[d]||0)+ +b.dataset.pco);pintarFila(d);cambio();
    try{navigator.vibrate&&navigator.vibrate(6);}catch(_){}
  });
  // − y + no le quitan el teclado a la casilla que se está escribiendo
  el.addEventListener('pointerdown',e=>{if(e.target.closest('.pco-b'))e.preventDefault();});
  el.addEventListener('input',e=>{
    const i=e.target.closest('.pco-n');if(!i)return;
    const limpio=i.value.replace(/\D/g,'').replace(/^0+(?=\d)/,'').slice(0,4);if(i.value!==limpio)i.value=limpio;
    const d=+i.closest('.pco-f').dataset.d;cant[d]=entero(limpio);pintarFila(d,false);cambio();
  });
  el.addEventListener('focusin',e=>{const i=e.target.closest('.pco-n');if(i)setTimeout(()=>{if(document.activeElement===i)try{i.select();}catch(_){}},0);});
  el.addEventListener('focusout',e=>{const i=e.target.closest('.pco-n');if(i&&i.value==='0')i.value='';});
  el.addEventListener('keydown',e=>{
    const i=e.target.closest('.pco-n');if(!i)return;
    const k=entradas.indexOf(i);
    if(e.key==='Enter'){e.preventDefault();e.stopPropagation();if(k<entradas.length-1)entradas[k+1].focus();else{i.blur();if(o.alTerminar)o.alTerminar();}}
    else if(e.key==='ArrowDown'&&k<entradas.length-1){e.preventDefault();entradas[k+1].focus();}
    else if(e.key==='ArrowUp'&&k>0){e.preventDefault();entradas[k-1].focus();}
  });

  poner(o.valor);
  return {el,total,detalle,limpiar(){poner(null);},poner,enfocar(){try{entradas[0].focus();}catch(_){}}};
}

window.PosConteo={MONEDAS,BILLETES,montar,sumar,leer};
})();
