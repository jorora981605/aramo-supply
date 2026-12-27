/* pos-electronica.js — La factura electrónica se pide en la misma venta (dueño, 27 dic 2026: «que aparezca una opción… nada más se toque con el
   check si es necesario… Si no, no se hace nada; pero si sí, nada más se toca y se añaden los datos»). Igual en los dos POS.
     · La casilla sale al cobrar. Tocada, pide la cédula: el nombre lo pone Hacienda (consulta pública) o la libreta de clientes de esta tienda.
     · Al cobrar, la venta queda con su factura «por hacer» (facturas_electronicas, en pos-main.js), con los datos de quien la pidió.
     · «Facturas electrónicas» (Más, en los dos POS) es la lista: las que faltan, con los datos listos para copiar, y las ya hechas.
   OJO: todavía NO se manda sola a Hacienda. Hacen falta la llave (.p12), su PIN y el usuario de la empresa, y un servidor que firme. Hasta que eso
   esté, aquí nunca se dice que «ya salió»: queda «por hacer» y una persona la marca cuando la hizo. */
(function(){
'use strict';
const esc=s=>String(s==null?'':s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c])),SOLO=s=>String(s||'').replace(/\D/g,'');
const col=n=>'₡'+String(Math.round(+n||0)).replace(/\B(?=(\d{3})+(?!\d))/g,' '),corto=n=>/-\d+$/.test(n||'')?String(n).split('-').pop():String(n||'');
const ico=(n,t)=>{try{return window.Calma.icono(n,{t:t||20});}catch(e){return '';}},calma=()=>document.documentElement.classList.contains('calma');
const TIPOS={'01':'Cédula física','02':'Cédula jurídica','03':'DIMEX','04':'NITE'},HACIENDA='https://ovitribucr.hacienda.go.cr';
const tipoDe=c=>{c=SOLO(c);return c.length===9?'01':c.length===10?(/^[234]/.test(c)?'02':'04'):c.length===11||c.length===12?'03':'';};
const verCed=c=>{c=SOLO(c);return c.length===9?`${c[0]}-${c.slice(1,5)}-${c.slice(5)}`:c.length===10?`${c[0]}-${c.slice(1,4)}-${c.slice(4)}`:c;};
// Hacienda contesta en MAYÚSCULAS; así se lee mejor en la factura (los datos legales no cambian por eso)
const bonito=s=>String(s||'').trim().replace(/\s+/g,' ').toLowerCase().replace(/(^|[\s.\-(])([a-záéíóúñü])/g,(m,a,b)=>a+b.toUpperCase()).replace(/\b(De|Del|La|Las|Los|Y|E)\b(?= )/g,m=>m.toLowerCase()).replace(/^./,c=>c.toUpperCase()).replace(/\b(S\.? ?A\.?|S\.? ?R\.? ?L\.?|Ltda\.?)$/i,m=>m.toUpperCase());
const correoOk=s=>/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s);

// ── La consulta pública de Hacienda: con la cédula da el nombre y la actividad. true/false = la conoce o no; null = no se pudo preguntar ──
const VISTAS=new Map();
async function consultar(ced){
  ced=SOLO(ced);if(VISTAS.has(ced))return VISTAS.get(ced);
  const c=new AbortController(),t=setTimeout(()=>c.abort(),7000);
  try{
    const r=await fetch('https://api.hacienda.go.cr/fe/ae?identificacion='+ced,{signal:c.signal,credentials:'omit',referrerPolicy:'no-referrer'});
    if(r.status===404||r.status===400){VISTAS.set(ced,false);return false;}
    if(!r.ok)return null;
    const j=await r.json();if(!j||!j.nombre)return false;
    const a=(j.actividades||[]).filter(x=>x.estado==='A'),p=a.find(x=>x.tipo==='P')||a[0]||{};
    const o={nombre:String(j.nombre).trim(),tipo:String(j.tipoIdentificacion||tipoDe(ced)),actividad:String(p.codigo||''),regimen:j.regimen&&j.regimen.descripcion||'',estado:j.situacion&&j.situacion.estado||''};
    VISTAS.set(ced,o);return o;
  }catch(e){return null;}finally{clearTimeout(t);}
}

// ── Ventana de la casa: tapa el POS y se queda con las teclas (F12, el lector…) mientras está abierta ──
let tope=null;
function ventana(html,o){
  o=o||{};const c=document.createElement('div'),vuelve=document.activeElement,antes=tope;c.className='pf-capa pe-capa';c.innerHTML=html;
  const yo={c,cerrar(v){if(!c.isConnected)return;c.remove();document.removeEventListener('keydown',teclas,true);tope=antes;try{vuelve&&vuelve.isConnected&&vuelve.focus({preventScroll:true});}catch(e){}if(o.alCerrar)o.alCerrar(v);}};
  function teclas(e){
    if(tope!==yo||document.querySelector('.pf-capa:not(.pe-capa)'))return;e.stopPropagation();
    if(e.key==='Escape'){e.preventDefault();return yo.cerrar();}
    if(e.key==='Enter'&&o.enter&&e.target.matches&&e.target.matches('input')){e.preventDefault();return o.enter(e.target);}
    if(/^F\d/.test(e.key))e.preventDefault();
    if(e.key==='Tab'){const L=[...c.querySelectorAll('button,input,a,summary')].filter(x=>x.offsetWidth&&!x.disabled),k=L.indexOf(document.activeElement);if(L.length&&(k<0||(e.shiftKey?k===0:k===L.length-1))){e.preventDefault();L[e.shiftKey?L.length-1:0].focus();}}
  }
  c.addEventListener('click',e=>{if(e.target===c)return yo.cerrar();const b=e.target.closest('[data-pe]');if(!b)return;if(b.dataset.pe==='cerrar')return yo.cerrar();if(o.click)o.click(b.dataset.pe,b,e);});
  document.addEventListener('keydown',teclas,true);tope=yo;document.body.appendChild(c);return yo;
}
const cabeza=(t,id)=>`<header class="pf-cab"><h2 id="${id}">${esc(t)}</h2><button type="button" class="pf-x" data-pe="cerrar" aria-label="Cerrar">${ico('cerrar',22)||'×'}</button></header>`;

// ── 1) Los datos de quien pide la factura. Devuelve los datos · null = no la quiere · undefined = cerró sin tocar nada ──
function pedirDatos(prev,o){
  o=o||{};const d={cedula:'',tipo:'',nombre:'',correo:'',actividad:'',...(prev||{})};
  return new Promise(listo=>{
    let quien=0,visto=SOLO(d.cedula),res;
    const w=ventana(`<div class="pf-c pe-c" role="dialog" aria-modal="true" aria-labelledby="peT">${cabeza('Factura electrónica','peT')}
      <div class="pe-f">
        <label class="pe-l"><span>Cédula de quien la pide</span><input data-pe-i="cedula" type="text" inputmode="numeric" autocomplete="off" maxlength="16" placeholder="Física, jurídica o DIMEX" value="${esc(verCed(d.cedula))}"></label>
        <div class="pe-antes"></div><p class="pe-n" role="status"></p>
        <label class="pe-l"><span>Nombre</span><input data-pe-i="nombre" type="text" autocomplete="off" maxlength="100" placeholder="Sale solo con la cédula" value="${esc(d.nombre)}"></label>
        <label class="pe-l"><span>Correo <i>(ahí le llega)</i></span><input data-pe-i="correo" type="email" inputmode="email" autocapitalize="off" autocomplete="off" maxlength="120" placeholder="nombre@correo.com" value="${esc(d.correo)}"></label>
      </div>
      <div class="pf-pie"><p class="pf-m" role="alert"></p><button type="button" class="pf-b pf-b--wa" data-pe="listo"><span>${esc(o.ok||'Listo')}</span></button>
        ${prev&&prev.cedula&&!o.sinQuitar?'<button type="button" class="pf-b pf-b--2" data-pe="no"><span>No hacerla</span></button>':''}</div></div>`,
      {alCerrar:()=>listo(res),enter:i=>{const L=[...w.c.querySelectorAll('.pe-l input')],k=L.indexOf(i);if(k===0&&!L[1].value.trim())return buscar(true);if(k<L.length-1&&!L[k+1].value.trim())return L[k+1].focus();acabar();},
       click(a,b){if(a==='listo')acabar();else if(a==='no'){res=null;w.cerrar();}else if(a==='usar'){const x=JSON.parse(b.dataset.x);poner(x);w.c.querySelector('.pe-antes').innerHTML='';nota('ok','De la libreta de la tienda');}}});
    const c=w.c,I=k=>c.querySelector(`[data-pe-i="${k}"]`),nota=(k,t)=>{const n=c.querySelector('.pe-n');n.dataset.k=k;n.textContent=t||'';},mal=(t,k)=>{c.querySelector('.pf-m').textContent=t;if(k)I(k).focus();};
    function poner(x){d.cedula=SOLO(x.cedula);d.tipo=x.tipo||tipoDe(x.cedula);d.actividad=x.actividad||'';visto=d.cedula;I('cedula').value=verCed(d.cedula);I('nombre').value=x.nombre||'';if(x.correo)I('correo').value=x.correo;}
    async function buscar(ya){
      const v=I('cedula').value,ced=SOLO(v),yo=++quien;c.querySelector('.pf-m').textContent='';
      // con letras se busca en la libreta por el nombre; con la cédula completa, primero la libreta y después Hacienda
      const F=window.db&&window.db.facturas;let L=[];
      if(F&&F.clientes&&(ced.length>=3||/[a-záéíóúñ]{2}/i.test(v)))L=await F.clientes(/[a-záéíóúñ]/i.test(v)?v:ced).catch(()=>[]);
      if(yo!==quien)return;
      const igual=tipoDe(ced)&&L.find(x=>x.cedula===ced);
      c.querySelector('.pe-antes').innerHTML=igual||visto===ced&&ced?'':(L||[]).slice(0,3).map(x=>`<button type="button" data-pe="usar" data-x="${esc(JSON.stringify(x))}"><b>${esc(x.nombre)}</b><small>${verCed(x.cedula)}</small></button>`).join('');
      if(igual&&visto!==ced){poner(igual);nota('ok','De la libreta de la tienda');if(!igual.correo)I('correo').focus();return;}
      if(!tipoDe(ced)){nota('',ced.length>12?'Tiene números de más':ya&&ced?'Le faltan números':'');return;}
      if(visto===ced)return;
      nota('va','Buscando el nombre en Hacienda…');const r=await consultar(ced);if(yo!==quien||!c.isConnected)return;
      if(r){visto=ced;d.tipo=r.tipo;d.actividad=r.actividad;I('nombre').value=bonito(r.nombre);nota('ok',(r.estado&&!/inscrito/i.test(r.estado)?'Hacienda dice: '+r.estado:'Nombre puesto por Hacienda'));if(!I('correo').value)I('correo').focus();}
      else{d.actividad='';nota('no',r===false?'Hacienda no tiene esa cédula. Revisala, o escribí el nombre.':'Sin respuesta de Hacienda: escribí el nombre.');if(ya)I('nombre').focus();}
    }
    let t=0;I('cedula').addEventListener('input',()=>{if(visto&&SOLO(I('cedula').value)!==visto){visto='';I('nombre').value='';}clearTimeout(t);t=setTimeout(buscar,350);});
    function acabar(){
      const ced=SOLO(I('cedula').value),nom=I('nombre').value.trim().replace(/\s+/g,' '),cor=I('correo').value.trim().toLowerCase();
      if(!tipoDe(ced))return mal(ced?'La cédula no está completa: física 9 números, jurídica 10, DIMEX 11 o 12.':'Escribí la cédula de quien pide la factura.','cedula');
      if(nom.length<3)return mal('Falta el nombre.','nombre');
      if(!cor)return mal('Falta el correo: ahí se le manda la factura.','correo');
      if(!correoOk(cor))return mal('Ese correo no está bien escrito.','correo');
      res={cedula:ced,tipo:visto===ced&&d.tipo||tipoDe(ced),nombre:nom.slice(0,100),correo:cor,actividad:visto===ced?d.actividad:''};w.cerrar();
    }
    const vacio=['cedula','nombre','correo'].find(k=>!I(k).value);if(vacio||!o.quieto)I(vacio||'cedula').focus({preventScroll:true});
  });
}

// ── 2) La casilla que sale al cobrar ──
const casilla=(fe,atr)=>`<div class="pe-fila${fe?' on':''}"><button type="button" class="pe-ck" role="checkbox" aria-checked="${!!fe}" ${atr('casilla')}><i aria-hidden="true">${fe?ico('ok',18)||'✓':''}</i><span><b>Factura electrónica</b><small>${fe?esc(fe.nombre)+' · '+verCed(fe.cedula):'Tocá solo si la piden'}</small></span></button>${fe?`<button type="button" class="pe-ed" ${atr('datos')}>Cambiar</button>`:''}</div>`;

// POS computadora: la ventana de cobro es del programa; la casilla se pone encima del botón verde
let FE=null,BORRADOR=null,VENTANA=null;
function enCobro(){
  const m=document.querySelector('.pm-overlay .pm-modal');
  if(!m){if(VENTANA){if(FE)BORRADOR=FE;VENTANA=null;FE=null;}return;}
  if(VENTANA!==m){VENTANA=m;FE=null;}
  const pie=m.querySelector('.pm-footer');if(!pie)return;
  const des=[...m.querySelectorAll('.pm-modo-btn.sel')].some(b=>/desecho/i.test(b.textContent));let f=m.querySelector('.pe-cobro');
  if(des){if(f)f.remove();return;}
  if(!f){f=document.createElement('div');f.className='pe-cobro';f.addEventListener('click',async e=>{
    const b=e.target.closest('[data-pe-c]');if(!b)return;e.stopPropagation();
    if(FE&&b.dataset.peC==='casilla'){BORRADOR=FE;FE=null;pintaCobro(f);return;}
    const r=await pedirDatos(FE||BORRADOR,{sinQuitar:!FE});if(r===undefined)return;FE=r;if(!r)BORRADOR=null;pintaCobro(f);
    const k=f.querySelector('.pe-ck');if(k)k.focus({preventScroll:true});});m.insertBefore(f,pie);pintaCobro(f);}
  else if(f.nextElementSibling!==pie)m.insertBefore(f,pie);
}
const pintaCobro=f=>{f.innerHTML=casilla(FE,k=>`data-pe-c="${k}"`);};
// pos-web.js pasa por aquí cada venta de la computadora
function enVenta(d){
  if(!FE||!d||d.fe||d.origen_id||d.metodo_pago==='desecho'||!document.querySelector('.pm-overlay'))return d;
  return conDatos(d,FE);
}
const conDatos=(d,fe)=>fe&&d.metodo_pago!=='desecho'?{...d,fe:{...fe},cliente_cedula:fe.cedula,cliente_nombre:!d.cliente_nombre||/^(Cliente|Tiquete) \d+$/i.test(d.cliente_nombre)?fe.nombre:d.cliente_nombre}:d;
function hecha(){FE=null;BORRADOR=null;}

// ── 3) «Facturas electrónicas»: las que faltan y las hechas (en el POS computadora es la pantalla Facturación; en el celular, Más) ──
const fecha=f=>{const m=/^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)/.exec(f||'');if(!m)return '';const h=+m[4];return `${+m[3]}/${+m[2]} · ${h%12||12}:${m[5]} ${h<12?'a. m.':'p. m.'}`;};
const COMO={efectivo:'Efectivo',tarjeta:'Tarjeta',sinpe:'SINPE Móvil',fiado:'A crédito',mixto:'En dos partes',link:'Tarjeta'};
const renglon=f=>`<button type="button" class="pe-r" data-pe="ver" data-id="${f.id}"><span><b>${esc(f.receptor_nombre||f.cliente_nombre||'Sin nombre')}</b><small>${f.receptor_cedula?verCed(f.receptor_cedula)+' · ':''}factura ${esc(corto(f.venta_numero))} · ${fecha(f.venta_fecha)}</small>${f.venta_estado==='anulada'?`<small class="pe-mal">${f.estado==='enviada'?'La venta se anuló: falta la nota de crédito':'La venta se anuló'}</small>`:''}</span><b class="pe-p">${col(f.venta_total)}</b></button>`;
function datosEmpresa(cfg){const c=SOLO(cfg.empresa_cedula);return c&&c!=='3101000000'?c:'';}
async function leer(){const F=window.db.facturas,[L,cfg]=await Promise.all([F.listar(),window.db.config.obtenerTodo().catch(()=>({}))]);return{L,cfg};}
async function pintar(el,otra){
  const {L,cfg}=await leer();if(!el.isConnected)return;
  const falta=L.filter(f=>f.estado==='pendiente'&&f.venta_estado!=='anulada'),nota=L.filter(f=>f.estado==='enviada'&&f.venta_estado==='anulada'),hechas=L.filter(f=>f.estado==='enviada'&&f.venta_estado!=='anulada'),ced=datosEmpresa(cfg),ab=k=>el.querySelector(`details[data-k="${k}"]`)?.open?' open':'';
  const h=`${falta.length||nota.length?`<section class="pe-s"><h3>Por hacer <b>${falta.length+nota.length}</b></h3><div class="pe-ls">${nota.concat(falta).map(renglon).join('')}</div></section>`:'<div class="pe-vacio"><b>No hay facturas electrónicas por hacer</b><small>Se piden al cobrar, tocando «Factura electrónica».</small></div>'}
    <button type="button" class="pf-b pf-b--2 pe-otra" data-pe="otra"><span>Hacerle a una venta que ya se cobró</span></button>
    ${hechas.length?`<details class="pe-d" data-k="hechas"${ab('hechas')}><summary><b>Ya hechas</b><span>${hechas.length}</span></summary><div class="pe-ls">${hechas.map(renglon).join('')}</div></details>`:''}
    <details class="pe-d" data-k="sola"${ab('sola')}><summary><b>Para que salgan solas a Hacienda</b><span>Falta conectar</span></summary><div class="pe-t">
      <p>Hoy cada una se hace en la página de Hacienda, con los datos que aquí quedan listos. Para que salga sola al cobrar hacen falta tres cosas de la empresa:</p>
      <ul><li class="${ced?'ok':''}"><b>Cédula de ARAMO</b><small id="peEmp">${ced?verCed(ced):'Falta: se pone en el POS computadora, Configuración, Datos para Hacienda'}</small></li>
      <li><b>Llave de Hacienda</b><small>Un archivo y su PIN. Se saca gratis en la Oficina Virtual de Hacienda (TRIBU-CR)</small></li>
      <li><b>Usuario y contraseña para facturar</b><small>Salen en la misma página</small></li></ul>
      <p>No los mandés por WhatsApp ni por chat: con ellos se factura a nombre de la empresa.</p></div></details>`;
  if(el.__h!==h){el.__h=h;el.innerHTML=h;}
  el.__L=L;if(otra)otra(L);
  if(ced)consultar(ced).then(r=>{const e=el.querySelector('#peEmp');if(e&&r)e.textContent=`${verCed(ced)} · ${bonito(r.nombre)}${r.regimen?' · '+r.regimen:''}`;});
}
function alTocar(el,refrescar){return async(a,b)=>{
  if(a==='ver'){const f=(el().__L||[]).find(x=>x.id===+b.dataset.id);if(f)await detalle(f);refrescar();}
  else if(a==='otra'){await deUnaVenta();refrescar();}
};}
const textoDe=(f,v)=>[`Cédula: ${SOLO(f.receptor_cedula)} (${TIPOS[f.receptor_tipo]||'cédula'})`,`Nombre: ${f.receptor_nombre}`,`Correo: ${f.receptor_correo}`,f.receptor_actividad?`Actividad: ${f.receptor_actividad}`:'',`Venta: ${f.venta_numero} · ${fecha(f.venta_fecha)}`,`Pago: ${COMO[v.metodo_pago]||v.metodo_pago}`,'',
  ...(v.items||[]).filter(i=>!+i.devuelto).map(i=>`${String(i.cantidad).replace('.',',')} ${i.unidad} · ${i.nombre} · ${col(i.precio_unitario)} · ${col(i.subtotal)}${i.cabys_codigo?' · CABYS '+i.cabys_codigo:''}`),'',+v.descuento_total>0?`Descuento: ${col(v.descuento_total)}`:'',`TOTAL: ${col(v.total)}`].filter((x,i,A)=>x||A[i-1]).join('\n');
async function detalle(f){
  const v=await window.db.ventas.obtener(f.venta_id);if(!v)return;
  const hecha_=f.estado==='enviada',anul=v.estado==='anulada',fila=(a,b)=>b?`<div><span>${a}</span><b>${esc(b)}</b></div>`:'';
  return new Promise(fin=>{
    const w=ventana(`<div class="pf-c pe-c" role="dialog" aria-modal="true" aria-labelledby="peD">${cabeza('Factura '+corto(f.venta_numero),'peD')}
      <div class="pe-f"><div class="pe-dt">${fila('Nombre',f.receptor_nombre||v.cliente_nombre)}${fila(TIPOS[f.receptor_tipo]||'Cédula',verCed(f.receptor_cedula))}${fila('Correo',f.receptor_correo)}${fila('Total',col(v.total))}${fila('Pagó',COMO[v.metodo_pago]||v.metodo_pago)}${fila('Productos',String((v.items||[]).filter(i=>!+i.devuelto).length))}${hecha_?fila('Número en Hacienda',f.numero_consecutivo||'No se anotó'):''}</div>
      ${anul?`<p class="pe-n" data-k="no">${hecha_?'La venta se anuló: hacé la nota de crédito en Hacienda.':'La venta se anuló: ya no hay que hacerla.'}</p>`:''}</div>
      <div class="pf-pie">${hecha_||anul?'':`<button type="button" class="pf-b pf-b--wa" data-pe="copiar"><span>Copiar los datos y abrir Hacienda</span></button>
        <label class="pe-l pe-num" hidden><span>Número de la factura en Hacienda <i>(si lo tenés)</i></span><input data-pe-i="num" type="text" inputmode="numeric" maxlength="60" autocomplete="off"></label><button type="button" class="pf-b pf-b--2" data-pe="hecha"><span>Ya la hice</span></button><button type="button" class="pf-b pf-b--2" data-pe="cambiar"><span>Cambiar los datos</span></button>`}
        ${hecha_?`<button type="button" class="pf-b pf-b--2" data-pe="${anul?'nota':'vuelve'}"><span>${anul?'Ya hice la nota de crédito':'Todavía no está hecha'}</span></button>`:`<button type="button" class="pf-b pf-b--3" data-pe="quitar"><span>${anul?'Quitarla de la lista':'Ya no la quieren'}</span></button>`}<p class="pf-m" role="alert"></p></div></div>`,
      {alCerrar:fin,async click(a,b){
        const F=window.db.facturas,hacer=async p=>{try{const r=await p;if(r&&r.error)throw new Error(r.error);subir();w.cerrar();}catch(e){w.c.querySelector('.pf-m').textContent='No se pudo guardar: '+(e&&e.message||e);}};
        if(a==='copiar'){let si=true;try{await navigator.clipboard.writeText(textoDe(f,v));}catch(e){si=false;}b.querySelector('span').textContent=si?'Datos copiados':'No se pudo copiar';window.open(HACIENDA,'_blank','noopener');}
        else if(a==='hecha'){const n=w.c.querySelector('.pe-num');if(n.hidden){n.hidden=false;b.className='pf-b pf-b--wa';b.querySelector('span').textContent='Guardar: ya está hecha';w.c.querySelector('[data-pe="copiar"]').className='pf-b pf-b--2';n.querySelector('input').focus();return;}await hacer(F.marcar(f.id,'enviada',w.c.querySelector('[data-pe-i="num"]').value.trim()));}
        else if(a==='vuelve')await hacer(F.marcar(f.id,'pendiente',''));
        else if(a==='nota')await hacer(F.marcar(f.id,'anulada',''));
        else if(a==='quitar')await hacer(F.quitar(f.id));
        else if(a==='cambiar'){const r=await pedirDatos({cedula:f.receptor_cedula,tipo:f.receptor_tipo,nombre:f.receptor_nombre,correo:f.receptor_correo,actividad:f.receptor_actividad},{sinQuitar:true,ok:'Guardar'});if(r)await hacer(F.pedir(f.venta_id,r));}
      }});
  });
}
// A una venta que ya se cobró (en la ventana de esa venta, o buscándola)
async function pedirPara(v){
  const r=await pedirDatos({cedula:v.cliente_cedula||'',nombre:/^(Cliente|Tiquete) \d+$/i.test(v.cliente_nombre||'')?'':v.cliente_cedula?v.cliente_nombre:''},{sinQuitar:true,ok:'Pedir la factura'});if(!r)return null;
  const x=await window.db.facturas.pedir(v.id,r);if(x&&x.error){decir(x.error);return null;}subir();decir('Factura electrónica anotada para '+r.nombre);return r;
}
async function deUnaVenta(){
  const h=new Date(),iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`,d0=new Date(h);d0.setDate(d0.getDate()-30);
  const [V,L]=await Promise.all([window.db.ventas.listar({desde:iso(d0),hasta:iso(h),estado:'completada'}),window.db.facturas.listar()]),ya=new Set(L.map(f=>f.venta_id)),S=V.filter(v=>!ya.has(v.id));
  return new Promise(fin=>{
    const fila=v=>`<button type="button" class="pe-r" data-pe="esta" data-id="${v.id}"><span><b>${esc(v.cliente_nombre||'Factura '+corto(v.numero))}</b><small>${v.cliente_nombre?'factura '+esc(corto(v.numero))+' · ':''}${fecha(v.fecha)} · ${esc(String(v.productos_texto||'').slice(0,60))}</small></span><b class="pe-p">${col(v.total)}</b></button>`;
    const pinta=q=>{const s=String(q||'').toLowerCase().trim(),R=S.filter(v=>!s||[v.numero,v.cliente_nombre,Math.round(v.total),v.productos_texto].join(' ').toLowerCase().includes(s)).slice(0,40);w.c.querySelector('.pe-ls').innerHTML=R.map(fila).join('')||'<p class="pe-n">Ninguna venta de los últimos 30 días calza.</p>';};
    const w=ventana(`<div class="pf-c pe-c" role="dialog" aria-modal="true" aria-labelledby="peV">${cabeza('¿A cuál venta?','peV')}<label class="pe-l"><input data-pe-i="q" type="search" autocomplete="off" placeholder="Número, cliente o monto" aria-label="Buscar la venta"></label><div class="pe-f pe-ls"></div></div>`,
      {alCerrar:fin,async click(a,b){if(a!=='esta')return;const v=S.find(x=>x.id===+b.dataset.id);if(v&&await pedirPara(v))w.cerrar();}});
    w.c.querySelector('input').addEventListener('input',e=>pinta(e.target.value));pinta('');
  });
}
const subir=()=>{try{window.POSWEB.subir();}catch(e){}};
function decir(t){try{if(window.CobrarARAMO&&window.CobrarARAMO.aviso)return window.CobrarARAMO.aviso(t);window.AramoUI&&window.AramoUI.aviso?window.AramoUI.aviso(t):window.posAviso&&window.posAviso(t);}catch(e){}}
async function cuantas(){try{const L=await window.db.facturas.listar();return L.filter(f=>f.estado==='pendiente'&&f.venta_estado!=='anulada'||f.estado==='enviada'&&f.venta_estado==='anulada').length;}catch(e){return 0;}}
function abrirLista(){
  const w=ventana(`<div class="pf-c pe-c pe-lista" role="dialog" aria-modal="true" aria-labelledby="peL">${cabeza('Facturas electrónicas','peL')}<div class="pe-f" data-pe-lista></div></div>`,{click:(a,b)=>toque(a,b)});
  const el=w.c.querySelector('[data-pe-lista]'),toque=alTocar(()=>el,()=>pintar(el));pintar(el);return w;
}
// La pantalla «Facturación» del POS computadora: lo de siempre queda detrás y se ve esta lista
let PAG=null;
function pagina(p){
  if(!p||!window.db||!window.db.facturas.pedir)return;
  let c=p.querySelector(':scope > .pe-pag');
  if(!c){c=document.createElement('div');c.className='pe-pag';p.appendChild(c);p.setAttribute('data-pe-pag','');const t=alTocar(()=>c,()=>pintar(c));c.addEventListener('click',e=>{const b=e.target.closest('[data-pe]');if(b)t(b.dataset.pe,b);});PAG=c;pintar(c);}
}
setInterval(()=>{if(PAG&&PAG.isConnected&&!tope)pintar(PAG);},4000);
const mirar=()=>{if(calma()&&document.querySelector('.pm-overlay'))enCobro();else if(VENTANA)enCobro();};
if(!/cobrar\.html/.test(location.pathname)&&typeof MutationObserver==='function'){let r=0;const o=new MutationObserver(()=>{if(r)return;r=1;requestAnimationFrame(()=>{r=0;mirar();});});const va=()=>o.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['class']});document.body?va():document.addEventListener('DOMContentLoaded',va);}
window.PosElectronica={pedirDatos,casilla,enVenta,conDatos,hecha,abrirLista,pagina,pedirPara,cuantas,verCed,consultar,tipoDe,abierta:()=>!!tope};
})();
