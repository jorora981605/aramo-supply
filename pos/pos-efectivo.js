/* pos-efectivo.js — «Debe haber en caja», fijo abajo en los DOS POS (punto 1 del dueño, 30 dic 2026).
   Solo pinta: la cuenta es una sola y vive en pos-main.js (efectivoTurno), la misma del cierre. Es del turno abierto de ESTA tienda;
   no tiene nada que ver con la plata del viaje (esa es solo de «Ambos»).
   Recogida dice cuánto debe haber. En la compu se abre al pasar el mouse y un clic la deja fija; con el dedo se abre al tocar.
   Aquí también se anota una salida de efectivo. */
(function(){
'use strict';
const H=document.documentElement;
if(!H.classList.contains('calma'))return;   // lo nuevo va con el diseño nuevo

const TIPOS={gasto:'Gasto',guardado:'Se guardó o entregó plata',cliente:'Devolución a un cliente',otro:'Otro'};
const SOLAS={devolucion:'Devolvieron un producto',anulacion:'Factura anulada',pago:'Pago de fiado anulado'};
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col=n=>{const v=Math.round(+n||0);return (v<0?'−₡':'₡')+Math.abs(v).toLocaleString('es-CR');};
const ico=(n,t)=>typeof window.icono==='function'?window.icono(n,{t:t||22}):'';
const hora=s=>{const x=String(s||'').slice(11,16);if(!x)return'';const [h,m]=x.split(':').map(Number);return (h%12||12)+':'+String(m).padStart(2,'0')+(h<12?' a. m.':' p. m.');};
const conMouse=()=>!!(window.matchMedia&&window.matchMedia('(hover:hover) and (pointer:fine)').matches);
const decir=t=>{try{if(window.CobrarARAMO)window.CobrarARAMO.aviso(t,4200);else if(window.Calma&&window.Calma.avisar)window.Calma.avisar(t);}catch(e){}};

let caja=null,barra=null,panel=null,abierta=false,fija=false,pintado='',pidiendo=false,otra=false,tSalir=0,antes=null;

function armar(){
  if(caja)return;
  caja=document.createElement('aside');caja.className='pe';caja.setAttribute('aria-label','Efectivo que debe haber en la caja');
  caja.innerHTML=`<div class="pe-panel" id="peP" hidden></div>
    <button type="button" class="pe-barra" aria-expanded="false" aria-controls="peP"><span class="pe-ico" aria-hidden="true">${ico('efectivo',22)}</span><span class="pe-t">Debe haber en caja</span><b class="pe-n"></b><span class="pe-flecha" aria-hidden="true"></span></button>`;
  document.body.appendChild(caja);
  panel=caja.querySelector('.pe-panel');barra=caja.querySelector('.pe-barra');
  // el mouse la abre y al irse se recoge (salvo que se haya dejado fija con un clic); el dedo no pasa por aquí
  caja.addEventListener('pointerenter',e=>{clearTimeout(tSalir);if(e.pointerType==='mouse'&&conMouse())abrir();});
  caja.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'&&!fija){clearTimeout(tSalir);tSalir=setTimeout(cerrar,250);}});
  barra.addEventListener('click',()=>{
    if(abierta&&(fija||!conMouse()))return cerrar();
    fija=true;abrir();caja.classList.add('fija');
  });
  panel.addEventListener('click',e=>{
    const b=e.target.closest('button[data-pe]');if(!b)return;
    if(b.dataset.pe==='anotar')anotar();else if(b.dataset.pe==='anular')anular(+b.dataset.id,b);
  });
  // tocar afuera la recoge (con el mouse, si se dejó fija, se queda hasta otro clic)
  document.addEventListener('pointerdown',e=>{if(abierta&&!caja.contains(e.target)&&!(fija&&conMouse())&&!e.target.closest('.pe-capa,.pw-pin,#cbHoja'))cerrar();},true);
  document.addEventListener('keydown',e=>{if(abierta&&e.key==='Escape'&&!document.querySelector('.pe-capa,.pw-pin'))cerrar();});
  H.classList.add('ef-hay');   // desde aquí las pantallas le dejan su espacio abajo
  window.dispatchEvent(new Event('resize'));
}
function abrir(){if(!caja||abierta)return;abierta=true;panel.hidden=false;caja.classList.add('abierta');barra.setAttribute('aria-expanded','true');refrescar();}
function cerrar(){clearTimeout(tSalir);if(!caja)return;abierta=false;fija=false;panel.hidden=true;caja.classList.remove('abierta','fija');barra.setAttribute('aria-expanded','false');}

function pintar(E){
  armar();
  const firma=JSON.stringify(E);if(firma===pintado)return;pintado=firma;
  if(E.abierta&&antes&&antes.caja===E.caja_id&&antes.total!==E.total)cajaCompuAlDia();
  antes=E.abierta?{caja:E.caja_id,total:E.total}:null;
  const n=caja.querySelector('.pe-n');
  if(!E.abierta){
    n.textContent='La caja no está abierta';n.className='pe-n cerrada';
    panel.innerHTML='<p class="pe-quien">La caja no está abierta. Cuando abran el turno, aquí sale cuánto debe haber.</p>';
    return;
  }
  n.textContent=col(E.total);n.className='pe-n';
  const fila=(t,v,signo,cls)=>`<div class="${cls||''}"><dt>${t}</dt><dd>${signo&&+v?signo:''}${col(v)}</dd></div>`;
  const movs=(E.movimientos||[]).map(m=>{
    const mala=m.estado!=='ok';
    return `<li class="${mala?'anulada':''}"><div><b>${esc(TIPOS[m.tipo]||SOLAS[m.tipo]||'Salida')}</b><small>${esc([m.motivo,m.quien,hora(m.fecha)].filter(Boolean).join(' · '))}${mala?` · anulada por ${esc(m.anulada_por)}`:''}</small></div>
      <span>${mala?'':'−'}${col(m.monto)}</span>${!mala&&TIPOS[m.tipo]?`<button type="button" data-pe="anular" data-id="${+m.id}">Anular</button>`:''}</li>`;
  }).join('');
  panel.innerHTML=`<p class="pe-quien">Turno de ${esc(E.usuario||'')} · desde ${esc(hora(E.desde))}</p>
    <dl class="pe-cuenta">
      ${fila('Fondo inicial',E.fondo)}
      ${fila('Ventas en efectivo',E.ventas,'+')}
      ${fila('Fiados que pagaron en efectivo',E.fiados,'+')}
      ${fila('Devoluciones',E.devoluciones,'−')}
      ${fila('Compras del local que pagó la caja',E.compras,'−')}
      ${fila('Salidas de efectivo',E.salidas,'−')}
      ${fila('Debe haber en caja',E.total,'','total')}
    </dl>
    <p class="pe-nota">No suma tarjeta, SINPE ni lo vendido al fiado.</p>
    <button type="button" class="pe-anotar" data-pe="anotar">${ico('mas',20)}<span>Anotar salida de efectivo</span></button>
    ${movs?`<h3>Lo que salió en este turno</h3><ul class="pe-movs">${movs}</ul>`:''}`;
}
// se vuelve a contar después de cada movimiento, cuando llegan cambios de otro aparato y cada ratito por si acaso
async function refrescar(){
  const W=window.POSWEB;if(!W)return;
  let st=null;try{st=W.estado();}catch(e){}
  if(!st||!st.SUC)return;
  if(pidiendo){otra=true;return;}pidiendo=true;
  try{const E=await W.invoke('efectivo:estado');if(E)pintar(E);}catch(e){}
  finally{pidiendo=false;if(otra){otra=false;refrescar();}}
}
// La pantalla «Caja» de la compu lee las cifras al entrar: si algo cambió estando ahí, se vuelve a entrar para que el cierre no muestre lo viejo
function cajaCompuAlDia(){
  if(document.getElementById('cb')||!/^#\/caja/.test(location.hash)||document.querySelector('.modal-overlay,.pe-capa,.pw-pin,.ca-hoja,.ca-fi'))return;
  const h=location.hash;location.hash='#/';setTimeout(()=>{location.hash=h;},40);
}

// ── Anotar y anular ──
async function anular(id,boton){
  boton.disabled=true;
  if(document.getElementById('cb'))cerrar();   // en el teléfono el cuadro del PIN sale en la hoja de abajo: la barra le deja el campo
  try{
    const r=await window.POSWEB.invoke('efectivo:anular_salida',id);
    if(r&&r.pendiente)decir('Quedó en la fila de la caja: se anula apenas esté disponible.');
    else if(r&&r.ok===false){if(!r.cancelado)decir(r.error||'No se pudo anular.');}
    else{decir('Salida anulada.');try{window.POSWEB.subir();}catch(e){}}
  }catch(e){decir(e&&e.message||'No se pudo anular.');}
  boton.disabled=false;pintado='';refrescar();
}
function anotar(){
  if(document.querySelector('.pe-capa'))return;
  let quien='';try{const k=window.POSWEB.aCargo();quien=k&&k.vende||'';}catch(e){}
  cerrar();
  const v=document.createElement('div');v.className='pe-capa';v.setAttribute('role','dialog');v.setAttribute('aria-modal','true');v.setAttribute('aria-label','Anotar salida de efectivo');
  v.innerHTML=`<form class="pe-form" novalidate autocomplete="off">
    <h2>Anotar salida de efectivo</h2>
    ${quien?`<p class="pe-lo">Lo anota <b>${esc(quien)}</b></p>`:''}
    <label>¿Cuánto salió del cajón?<input class="pe-monto" inputmode="numeric" maxlength="9" placeholder="₡0"></label>
    <div class="pe-tipos" role="group" aria-label="Qué clase de salida">${Object.entries(TIPOS).map(([k,t])=>`<button type="button" data-tipo="${k}" aria-pressed="false">${esc(t)}</button>`).join('')}</div>
    <label>¿Para qué fue?<input class="pe-motivo" maxlength="120" placeholder="El motivo"></label>
    <p class="pe-mal" role="alert"></p>
    <div class="pe-pie"><button type="button" class="pe-no">Cancelar</button><button type="submit" class="pe-si">Anotar</button></div>
  </form>`;
  document.body.appendChild(v);
  const monto=v.querySelector('.pe-monto'),motivo=v.querySelector('.pe-motivo'),mal=v.querySelector('.pe-mal'),si=v.querySelector('.pe-si');
  let tipo='',avisado=0,va=false;
  const fin=()=>{v.remove();};
  const error=(t,el)=>{mal.textContent=t;if(el)el.focus();};
  monto.addEventListener('input',()=>{monto.value=monto.value.replace(/\D/g,'');avisado=0;mal.textContent='';});
  v.querySelector('.pe-tipos').addEventListener('click',e=>{
    const b=e.target.closest('button[data-tipo]');if(!b)return;tipo=b.dataset.tipo;mal.textContent='';
    v.querySelectorAll('button[data-tipo]').forEach(x=>x.setAttribute('aria-pressed',x===b?'true':'false'));
  });
  v.querySelector('.pe-no').addEventListener('click',fin);
  v.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')fin();});   // el lector de códigos no oye lo que se escribe aquí
  v.querySelector('form').addEventListener('submit',async e=>{
    e.preventDefault();if(va)return;
    const m=+monto.value||0,t=motivo.value.trim();
    if(!m)return error('Escribí cuánto salió.',monto);
    if(!tipo)return error('Escogé qué clase de salida es.');
    if(!t)return error('Escribí para qué fue.',motivo);
    let hay=null;try{const E=await window.POSWEB.invoke('efectivo:estado');hay=E&&E.abierta?E.total:null;}catch(x){}
    if(hay!=null&&m>hay&&avisado!==m){avisado=m;return error(`Según la cuenta en la caja hay ${col(hay)}. Si de verdad salió ${col(m)}, tocá «Anotar» otra vez.`);}
    va=true;si.disabled=true;mal.textContent='';
    try{
      const r=await window.POSWEB.invoke('efectivo:salida',{monto:m,tipo,motivo:t});
      if(r&&r.pendiente){fin();decir('Quedó en la fila de la caja: se anota apenas esté disponible.');}
      else if(r&&r.ok===false){va=false;si.disabled=false;return error(r.error||'No se pudo anotar.');}
      else{fin();decir(`Anotado: salieron ${col(m)}.`);try{window.POSWEB.subir();}catch(x){}}
      pintado='';refrescar();
    }catch(x){va=false;si.disabled=false;error(x&&x.message||'No se pudo anotar.');}
  });
  monto.focus();setTimeout(()=>monto.focus(),60);
}

['pos-efectivo','aramo-compras','pos-estado','pos-dia-nuevo'].forEach(ev=>window.addEventListener(ev,()=>refrescar()));
window.addEventListener('pos-base-nueva',()=>refrescar());
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refrescar();});
setInterval(()=>{if(!document.hidden)refrescar();},4000);
if(window.POSWEB&&window.POSWEB.listo)window.POSWEB.listo.then(()=>refrescar());
})();
