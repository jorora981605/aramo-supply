// control-revisar.js — «Revisar gastos»: compara lo anotado con los gastos que una verdulería suele tener. 2026-12-27.
// Para cada uno dice «Ya está · ₡X por mes», «Está en cero» o «No está», con «Agregar» (monto y cada cuánto) y «No aplica».
// No hace cuentas propias: lo que se agrega es un gasto fijo de control-gastos.js (window.Gastos), así que el motor
// lo resta una sola vez en la ganancia y en el reparto. Los montos nunca se inventan: los pone el dueño.
// Guarda: data.gastos.noAplica = ['patente', …] (AJUSTES: se quedan al reiniciar). Solo en el diseño nuevo (Calma).
(function(){
'use strict';
if(!document.documentElement.classList.contains('calma'))return;
if(typeof clComputeWeek!=='function'||!window.Gastos)return;
const GA=window.Gastos;
const norm=t=>String(t||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const MES={dia:30.44,semana:30.44/7,mes:1,trimestre:1/3,anio:1/12};
const CADA_T={dia:'cada día',semana:'cada semana',mes:'cada mes',trimestre:'cada 3 meses',anio:'cada año'};

// k: la marca de «No aplica» · n: el nombre con que se agrega (el mismo de la lista de Gastos) · v: el gasto de siempre
// re: cómo se reconoce en la lista lo que ya está anotado
const T=(k,n,cat,cada,re,v)=>({k,n,cat,cada,re,v});
const GRUPOS=[
  ['Local y servicios',[
    T('alquiler','Alquiler','local','mes',/^alquiler(?!.*datafono)/,'rent'),
    T('luz','Luz','local','mes',/\bluz\b|electricidad/,'electricity'),
    T('agua','Agua','local','mes',/^agua\b/,'water'),
    T('internet','Internet','local','mes',/wifi|internet/,'wifi'),
    T('telefono','Teléfono','local','mes',/telefono|celular/),
    T('basura','Basura y servicios municipales','impuestos','trimestre',/basura/),
    T('camaras','Mantenimiento de cámaras y refrigeración','local','trimestre',/camara|refriger/),
    T('fumigacion','Fumigación','local','trimestre',/fumigaci/),
    T('reparaciones','Reparaciones del local','local','trimestre',/reparaci/),
    T('alarma','Alarma o vigilancia','local','mes',/alarma|vigilancia/),
    T('seguro-local','Seguro del local, incendio y robo','local','anio',/incendio|seguro del local/),
    T('gas','Gas','local','mes',/\bgas\b/)]],
  ['Personas que trabajan',[
    T('ccss','CCSS, cargas sociales','personal','mes',/ccss|cargas sociales/),
    T('ins','Póliza de riesgos del trabajo, INS','personal','anio',/riesgos del trabajo|\bins\b/),
    T('aguinaldo','Aguinaldo, se aparta cada mes','personal','mes',/aguinaldo/),
    T('vacaciones','Vacaciones, se aparta cada mes','personal','mes',/vacacion/),
    T('cesantia','Cesantía y preaviso, se aparta cada mes','personal','mes',/cesant|preaviso/),
    T('seguro-gene','Seguro Gene','personal','mes',/seguro gene/,'insurance')]],
  ['Impuestos y permisos',[
    T('impuesto','Impuesto','impuestos','mes',/^impuesto$/,'taxes'),
    T('iva','IVA de Hacienda','impuestos','mes',/\biva\b/),
    T('renta','Impuesto de renta, se aparta cada mes','impuestos','mes',/\brenta\b/),
    T('patente','Patente municipal','impuestos','trimestre',/patente/),
    T('salud','Permiso de Salud','impuestos','anio',/permiso de salud|permiso sanitario/),
    T('juridica','Impuesto a las personas jurídicas','impuestos','anio',/juridic|sociedad/)]],
  ['Para vender',[
    T('datafono','Alquiler del datáfono','operacion','mes',/datafono/,'terminal'),
    T('contador','Contador','operacion','mes',/contador|contabil/),
    T('factura','Factura electrónica o programa','operacion','mes',/factura|programa/),
    T('bolsas','Bolsas y empaque','operacion','semana',/bolsas|empaque/),
    T('limpieza','Limpieza','operacion','semana',/limpieza|\baseo\b/),
    T('papeleria','Rollos de papel, etiquetas y papelería','operacion','mes',/rollos|papeler|etiquetas/),
    T('uniformes','Uniformes, guantes y cuchillos','operacion','trimestre',/uniforme|guantes|cuchillos/),
    T('romanas','Calibrar las romanas','operacion','anio',/romanas|balanza/),
    T('publicidad','Publicidad','operacion','mes',/publicidad/),
    T('banco','Comisiones del banco y transferencias','operacion','mes',/banco|transferencias/),
    T('prestamo','Préstamo o intereses','otros','mes',/prestamo|interes/)]],
  ['El carro',[
    T('marchamo','Marchamo','transporte','anio',/marchamo/),
    T('riteve','Riteve','transporte','anio',/riteve|revision tecnica/),
    T('seguro-carro','Seguro del carro','transporte','anio',/seguro del carro|seguro.*vehicul/),
    T('taller','Mantenimiento del carro, aceite y llantas','transporte','trimestre',/mantenimiento del carro|llantas/)]]];
const TODOS=GRUPOS.reduce((t,g)=>t.concat(g[1]),[]);

// los gastos de la lista que ya cubren ese renglón (activos hoy o desde más adelante)
function cubren(t,f){
  return GA.lista().filter(g=>g.activo&&(!g.hasta||g.hasta>=f)&&((t.v&&g.viejo===t.v)||(!g.viejo&&t.re.test(norm(g.n)))));
}
// {e:'ya'|'cero'|'falta', mes, g} — «g» es el que se completa con «Agregar» cuando está en cero
function estadoDe(t,f){
  const L=cubren(t,f),mes=Math.round(L.reduce((s,g)=>s+num(g.monto)*(MES[g.cada]||1),0));
  if(mes>0)return{e:'ya',mes,g:L.find(g=>num(g.monto)>0)};
  if(L.length)return{e:'cero',mes:0,g:L[0]};
  return{e:'falta',mes:0,g:null};
}
const noAplica=()=>{const x=data.gastos&&data.gastos.noAplica;return Array.isArray(x)?x:[];};
function sinContestar(f){const no=noAplica();return TODOS.filter(t=>!no.includes(t.k)&&estadoDe(t,f).e!=='ya');}
function marcar(k,si){const G=GA.asegurar(),L=new Set(noAplica());if(si)L.add(k);else L.delete(k);G.noAplica=[...L];save();}

window.ControlRevisar={TODOS,estadoDe,sinContestar,noAplica};

(window.CX_MODULOS=window.CX_MODULOS||[]).push(u=>{
  const ic=u.ic,col=u.col;
  let verNo=false;

  // lo que el Control ya cuenta solo: se muestra para que se sepa que no falta
  function solos(){
    const W=u.semana(),salSem=Math.round(u.sumar(W.perDay,d=>d.salarioTotal));
    const viajes=GA.cfgViajes().modo&&GA.porKm(u.hoy());
    return[
      ['Salarios',salSem?col(salSem)+' esta semana, desde Horarios':'Sin horas pagadas en Horarios esta semana'],
      ['Comisión de la tarjeta',(W.cardFeePct||0)+' % de cada venta con tarjeta'],
      ['Gasolina de los viajes',viajes?'Se cuenta al anotar cada viaje':'Falta escoger cómo se cuentan (en Gastos)'],
      ['Uber de los envíos que paga la tienda','El Control avisa cada día cuánto fue, para anotarlo con un toque'],
      ['Compras, desechos y lo demás de cada día','Se anota el día que pasa']];
  }

  const fila=(t,x,no)=>{
    const dato=x.e==='ya'?`<span class="crv-est ya">Ya está · ${col(x.mes)} por mes</span>`
      :x.e==='cero'?'<span class="crv-est cero">Está en cero</span>':'<span class="crv-est falta">No está</span>';
    const botones=no?`<button type="button" class="crv-b" data-rv="volver" data-k="${t.k}">Volver a preguntar</button>`
      :x.e==='ya'?'':`<button type="button" class="crv-b fuerte" data-rv="agregar" data-k="${t.k}">Agregar</button><button type="button" class="crv-b" data-rv="no" data-k="${t.k}">No aplica</button>`;
    return `<li class="crv-fila-g ${x.e}"><span class="crv-t"><b>${esc(t.n)}</b>${no?'<span class="crv-est">No aplica</span>':dato}</span>${botones?`<span class="crv-bs">${botones}</span>`:''}</li>`;
  };
  function cuerpo(){
    const f=u.hoy(),no=noAplica(),faltan=sinContestar(f).length;
    let h=`<p class="cx-hoja-texto">${faltan?`Falta contestar <b>${faltan}</b>. Poné el monto de los que se pagan y tocá «No aplica» en los que no.`:'Todo contestado.'} Lo que agregués se resta solo, un poquito cada día, y entra en el reparto.</p>`;
    GRUPOS.forEach(([nombre,L])=>{
      // primero lo que falta contestar, en orden alfabético
      const R=L.filter(t=>!no.includes(t.k)).map(t=>({t,x:estadoDe(t,f)}))
        .sort((a,b)=>(a.x.e==='ya')-(b.x.e==='ya')||a.t.n.localeCompare(b.t.n,'es'));
      if(R.length)h+=`<h3 class="crv-h">${nombre}</h3><ul class="crv-l">${R.map(({t,x})=>fila(t,x)).join('')}</ul>`;
    });
    h+=`<h3 class="crv-h">Ya se cuentan solos</h3><ul class="crv-l">${solos().map(([n,d])=>`<li class="crv-fila-g"><span class="crv-t"><b>${esc(n)}</b><span class="crv-est">${esc(d)}</span></span></li>`).join('')}</ul>`;
    if(no.length){
      h+=`<button type="button" class="cx-enlace" data-rv="ver-no">${verNo?'Ocultar':'Ver'} los marcados «No aplica» (${no.length})</button>`;
      if(verNo)h+=`<ul class="crv-l">${TODOS.filter(t=>no.includes(t.k)).map(t=>fila(t,estadoDe(t,f),true)).join('')}</ul>`;
    }
    return h;
  }
  function abrir(o){
    const vent=u.ventana({titulo:'Revisar gastos',sub:'Para que ninguno se quede sin contar',clase:'crv-hoja',si:null,
      html:'<div class="crv">'+cuerpo()+'</div>',
      listo(c,h){
        const caja=c.querySelector('.crv'),pintar=()=>{caja.innerHTML=cuerpo();};
        c.addEventListener('click',e=>{
          const b=e.target.closest('[data-rv]');if(!b)return;
          const a=b.dataset.rv,t=TODOS.find(x=>x.k===b.dataset.k),y=c.scrollTop;
          if(a==='ver-no'){verNo=!verNo;pintar();}
          else if(a==='no'){marcar(t.k,true);pintar();u.aviso(`${t.n}: no aplica. No se vuelve a preguntar.`,{ms:6000,deshacer(){marcar(t.k,false);if(caja.isConnected)pintar();}});}
          else if(a==='volver'){marcar(t.k,false);pintar();}
          else if(a==='agregar'){h.cerrar();agregar(t,y);return;}
          c.scrollTop=y;
        });
        if(o&&o.y)setTimeout(()=>{c.scrollTop=o.y;},0);
      }});
    return vent;
  }
  // «Agregar»: el monto y cada cuánto. Si el gasto ya estaba en cero, se le pone el monto a ese mismo (nunca dos veces).
  function agregar(t,y){
    const x=estadoDe(t,u.hoy()),g=x.g,viejo=g&&g.viejo;
    let cada=g?g.cada:t.cada;
    u.ventana({titulo:g?g.n:t.n,sub:x.e==='cero'?'Está en cero':'No está en la lista',clase:'crv-agregar',si:'Agregar',
      alCerrar:()=>setTimeout(()=>abrir({y}),0),
      html:u.campoMonto('cxM',viejo?'Monto de cada mes':'Monto de cada pago','',viejo?'También cuenta en los días de antes que no se han cerrado.':'Cuenta desde hoy.')+
        (viejo?'':u.chips('cada','¿Cada cuánto se paga?',['dia','semana','mes','trimestre','anio'].map(v=>({v,t:CADA_T[v].charAt(0).toUpperCase()+CADA_T[v].slice(1)})),cada)),
      listo(c){c.addEventListener('cambio',e=>{if(e.target.dataset.grupo==='cada')cada=e.detail;});},
      guardar(c){
        const inp=c.querySelector('#cxM'),monto=u.leerMonto(inp);
        if(!monto){u.fallo(inp.closest('.cx-campo'),'Escribí el monto. Si no se paga, usá «No aplica».');return false;}
        if(g){
          GA.ponerMonto(g.id,monto);
          if(!viejo){const r=GA.asegurar().lista.find(z=>z.id===g.id);if(r)r.cada=cada;GA.invalidar();}
        }else GA.agregarGasto({n:t.n,cat:t.cat,cada,monto,desde:u.hoy()});
        save();
        u.aviso(`Listo: ${g?g.n:t.n} ${col(monto)} ${CADA_T[cada]}.`,{ms:6000});
      }});
  }

  u.acciones({'rv-abrir':()=>abrir()});
  // UN renglón en Gastos (no en el Inicio, que el dueño quiere con menos cosas), solo para los socios y mientras quede algo sin contestar
  const renglon=()=>{
    if(!u.esSocio())return'';
    const n=sinContestar(u.hoy()).length;
    return n?`<button type="button" class="cx-fila crv-aviso" data-cx="rv-abrir"><span class="cx-ico" aria-hidden="true">${ic('recibo',20)}</span><span class="cx-fila-t"><b>Revisar gastos</b><small>${n===1?'Falta contestar 1':`Faltan contestar ${n}`}: pueden no estar contados</small></span>${ic('siguiente',18)}</button>`:'';
  };
  u.ranura('gastos:arriba',()=>renglon()||(u.esSocio()?`<button type="button" class="cx-enlace" data-cx="rv-abrir">Revisar gastos</button>`:''));
});
})();
