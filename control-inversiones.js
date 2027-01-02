// control-inversiones.js — el departamento «Inversiones» del Control: las compras hechas DENTRO del local. 2026-12-28, punto 105 del dueño
// («que se conecte todo bien revisado a control con un departamento que se llame inversiones»). Solo Los Ángeles, como todo el Control.
//   · Lo anotado en el Inicio («Compras del local», compras-local.js) en CUALQUIER aparato entra solo a data.entregas; lo que se anota, se
//     corrige o se borra en el Control sale para los demás. Una compra = una fila con el mismo id en todos lados: nunca se suma dos veces.
//   · No hace cuentas propias: cada compra es una entrega de control-compras.js y el motor la suma en Compras, en la ganancia, en la caja
//     (si la pagó la caja), en la bolsa de los tres y en lo que se debe. Aquí solo se ven aparte, por día, semana o mes.
//   · v165: las compras de Moravia NUNCA entran (se pide siempre 'angeles'). Las fotos nuevas (`fotos`) viven en AramoFotos: aquí solo
//     se pintan; no suman nada.
(function(){
'use strict';
if(typeof clComputeWeek!=='function'||!window.Compras||!window.Compras.poner)return;
const CO=window.Compras,PU=window.AramoPuente||null,AC=()=>window.AramoCompras||null;
const ent=n=>Math.round(num(n));
const PAGAN=['caja','bolsa','jefes','roger','joseph','credito'];
const sirve=d=>!!(d&&d.id&&/^\d{4}-\d{2}-\d{2}$/.test(d.f||'')&&ent(d.total)>0&&(PAGAN.includes(d.pago)||d.pago==='sinpe'));
// Una compra por SINPE la pone la misma persona que las compras por SINPE del Cierre de compras (Control → la plata de los tres:
// «Las compras por SINPE las paga»; si no se ha escogido, Roger). Entra como compra en SINPE: no baja el cajón.
const quienSinpe=()=>{const p=((data.socios||{}).pagos||{}).sinpe;return['bolsa','jefes','roger','joseph'].includes(p)?p:'roger';};

/* ---------- traer lo de los demás aparatos y mandar lo de este ---------- */
let FotosCx=null,pintarCx=()=>{};
function sincronizar(){
  const C=AC();if(!C)return false;
  if(window.AramoNuevo&&window.AramoNuevo.limpiando&&window.AramoNuevo.limpiando())return false;
  const marca=Date.parse((PU&&PU.reinicio&&PU.reinicio())||'')||0;   // lo de antes de «dejar en cero» no vuelve a entrar
  let cambio=false;
  C.todas('angeles').forEach(d=>{
    if(marca&&(Date.parse(d.at)||0)<=marca)return;
    const v=CO.entrega(d.id);
    if(v&&String(v.mod||'')>=String(d.mod||''))return;
    if(d.borrada){if(v){CO.quitar(d.id);if(v.foto&&FotosCx)FotosCx.borrar('e:'+d.id);cambio=true;}return;}
    if(!sirve(d))return;
    const e={};Object.keys(d).forEach(k=>{if(k[0]!=='_'&&k!=='tienda')e[k]=d[k];});
    if(e.pago==='sinpe'){e.pago=quienSinpe();e.como='sinpe';}
    if(v&&v.foto&&!e.foto&&FotosCx)FotosCx.borrar('e:'+d.id);
    CO.poner(e);cambio=true;
  });
  if(cambio)save();
  traerFotos();
  return cambio;
}
// las fotos de las facturas anotadas en otro aparato: se bajan una por una y quedan en este
let bajando=false;const fallo={};
async function traerFotos(){
  const C=AC();if(!C||!FotosCx||bajando)return;bajando=true;let nuevas=0;
  try{
    const L=C.lista('angeles').filter(d=>{const v=CO.entrega(d.id);return d.foto&&d.fotoMod&&v&&v.fotoLista!==d.fotoMod&&Date.now()-(fallo[d.id]||0)>60000;}).slice(0,8);
    for(const d of L){
      const b=await C.foto(d.id);if(!b){fallo[d.id]=Date.now();continue;}
      await FotosCx.guardar('e:'+d.id,b);CO.marcar(d.id,{fotoLista:d.fotoMod});nuevas++;
    }
  }catch(e){console.warn('[inversiones] fotos',e);}finally{bajando=false;}
  if(nuevas){save();}
}
// lo que se anota, corrige o borra en el Control (foto: Blob nueva · null quitada · sin poner = igual)
function mandar(e,foto){const C=AC();if(!C)return Promise.resolve(null);const x={...e,tienda:'angeles'};delete x.fotoLista;return C.guardar(x,foto).catch(err=>{console.warn('[inversiones]',err);return null;});}
function borrar(id){const C=AC();return C?C.borrar(id):false;}
window.addEventListener('aramo-compras',()=>{try{sincronizar();}catch(e){console.error(e);}});
window.addEventListener('aramo-puente',()=>{try{sincronizar();}catch(e){console.error(e);}});

/* ---------- las fotos de AramoFotos: cada <img data-afoto="id"> que se dibuje se llena sola ---------- */
function llenarFotos(){
  const F=window.AramoFotos;if(!F)return;
  document.querySelectorAll('img[data-afoto]:not([data-pedida])').forEach(im=>{
    im.dataset.pedida='1';
    F.url(im.dataset.afoto).then(u=>{if(u)im.src=u;else im.alt='Todavía no llega';});
  });
}
if(window.MutationObserver)new MutationObserver(llenarFotos).observe(document.body,{childList:true,subtree:true});

/* ---------- las cuentas de un rango: solo lo que el motor de verdad está sumando ---------- */
function lista(desde,hasta){
  const dias=[...new Set(CO.todas().filter(e=>e.f>=desde&&e.f<=hasta).map(e=>e.f))].sort().reverse(),out=[];
  dias.forEach(f=>CO.partes(f).ents.forEach(x=>out.push(x)));
  return out;
}
const total=(desde,hasta)=>lista(desde,hasta).filter(x=>x.cuenta).reduce((t,x)=>t+ent(x.e.total),0);
window.Inversiones={sincronizar,mandar,borrar,lista,total};

/* ---------- la pantalla ---------- */
(window.CX_MODULOS=window.CX_MODULOS||[]).push(u=>{
const {ic,N,col}=u,E=u.estado,PZ=window.CMPiezas||{};
FotosCx=u.Fotos;pintarCx=u.pintar;
let per='dia';
const hoy=()=>clDateISO(new Date());
const finMes=f=>{const d=new Date(f.slice(0,7)+'-01T12:00:00');d.setMonth(d.getMonth()+1);d.setDate(0);return clDateISO(d);};
const rango=(p,f)=>p==='semana'?[clMonday(f),clDateAdd(clMonday(f),6)]:p==='mes'?[f.slice(0,7)+'-01',finMes(f)]:[f,f];
const nombreMes=f=>{const t=new Date(f+'T12:00:00').toLocaleDateString('es-CR',{month:'long',year:'numeric'});return t.charAt(0).toUpperCase()+t.slice(1);};
const pagaT=p=>p==='caja'?'La caja':p==='bolsa'?'La bolsa':p==='credito'?'Se debe':N(p);
const delDia=d=>total(d.date,d.date);
// contra la semana o el mes de antes, contando los mismos días que van de este
function contra(p,f,t){
  if(p==='dia')return PZ.loNormal&&PZ.comparaHTML?PZ.comparaHTML(t,PZ.loNormal(f,delDia)):'';
  const [a,b]=rango(p,f),h=hoy(),fin=h>=a&&h<b?h:b,van=Math.round((Date.parse(fin+'T12:00:00')-Date.parse(a+'T12:00:00'))/864e5);
  const [a0,b0]=rango(p,clDateAdd(a,-1)),x0=clDateAdd(a0,van),t0=total(a0,x0<b0?x0:b0);
  if(!t0||!t)return'';
  const dif=t-t0,que=p==='semana'?'la semana pasada':'el mes pasado',igual=Math.abs(dif)/t0<.1,ig=fin!==b?' a estas alturas':'';
  return igual?`<span class="cm-vs igual">${ic('listo',16)}<span>Como ${que}${ig} (${fmt(t0)})</span></span>`:`<span class="cm-vs ${dif>0?'mas':'menos'}">${ic(dif>0?'subir':'bajar',16)}<span>${fmt(Math.abs(dif))} ${dif>0?'más':'menos'} que ${que}${ig}</span></span>`;
}
function grupo(L,llave){const m=new Map();L.forEach(x=>{const k=llave(x.e);const g=m.get(k)||{k,n:0,monto:0,nombre:x.e.prov};g.n++;g.monto+=ent(x.e.total);m.set(k,g);});return[...m.values()].sort((a,b)=>b.monto-a.monto);}
function vInv(){
  const f=E.dia,[a,b]=rango(per,f),L=lista(a,b),V=L.filter(x=>x.cuenta),t=V.reduce((s,x)=>s+ent(x.e.total),0),futuro=f>hoy();
  const sobre=per==='dia'?esc(u.diaLargo(f)):per==='semana'?`Semana ${clWeekNumber(a)}`:esc(nombreMes(a));
  const cab=u.barra()+u.tiraDias()+u.cabeza(sobre,'Inversiones <small>compras hechas en el local</small>',col(t),contra(per,f,t),'com');
  const chips=`<div class="iv-per" role="group" aria-label="Qué días se suman">${[['dia','Día'],['semana','Semana'],['mes','Mes']].map(([k,n])=>`<button type="button" data-cx="iv-per" data-p="${k}" aria-pressed="${per===k}">${n}</button>`).join('')}</div>`;
  const local=V.filter(x=>x.e.para==='local').reduce((s,x)=>s+ent(x.e.total),0);
  const dos=local?`<div class="iv-dos"><span><small>Para vender</small><b>${fmt(t-local)}</b></span><span><small>Para usar en el local</small><b>${fmt(local)}</b></span></div>`:'';
  const pg=grupo(V,e=>e.pago).sort((x,y)=>PAGAN.indexOf(x.k)-PAGAN.indexOf(y.k)),cl=k=>k==='caja'?'caja':k==='bolsa'?'bolsa':k==='credito'?'debe':'socio';
  const pago=pg.length?`<h2 class="cx-h2">¿Con qué plata se pagó?</h2><section class="cm-pg"><div class="cm-pg-bar" aria-hidden="true">${pg.map(g=>`<i class="${cl(g.k)}" style="flex:${g.monto}"></i>`).join('')}</div>
    <ul class="cm-pg-l">${pg.map(g=>`<li class="${cl(g.k)}"><i aria-hidden="true"></i><span>${esc(pagaT(g.k))}${u.plataActiva(b)&&['jefes','roger','joseph'].includes(g.k)?' <small>(la bolsa se lo devuelve)</small>':''}</span><b>${fmt(g.monto)}</b></li>`).join('')}</ul></section>`:'';
  const pr=grupo(V.filter(x=>!x.e.sinProv),e=>String(e.prov||'').trim().toLowerCase()),mx=Math.max(1,...pr.map(g=>g.monto));
  const provs=pr.length>1?`<h2 class="cx-h2">¿A quién se le compró más? <span>${pr.length}</span></h2><ul class="iv-pr">${pr.slice(0,8).map(g=>`<li><span><b>${esc(g.nombre)}</b>${g.n>1?`<small>${g.n} compras</small>`:''}</span><b>${fmt(g.monto)}</b><i aria-hidden="true"><em style="width:${Math.max(3,Math.round(g.monto/mx*100))}%"></em></i></li>`).join('')}</ul>`:'';
  let dia='';
  const cada=L.length?`<h2 class="cx-h2">Cada compra <span>${L.length}</span></h2><div class="cm-qs iv-cada">${L.map(x=>{const s=per!=='dia'&&x.e.f!==dia?`<h3 class="iv-dia">${esc(u.diaBonito(x.e.f))}</h3>`:'';dia=x.e.f;return s+PZ.tarjeta(x);}).join('')}</div>`
    :u.vacio(futuro?'Este día todavía no llega.':`${per==='dia'?'Este día':per==='semana'?'Esta semana':'Este mes'} no hay compras del local. Se anotan aquí o en el Inicio, en «Compras del local», y llegan de cualquier aparato.`);
  const nota=L.length?'<p class="cx-nota">Ya van sumadas en Compras y en la ganancia: aquí solo se ven aparte.</p>':'';
  return cab+chips+(PZ.semanaBarras?PZ.semanaBarras(f,delDia,'Lo comprado en el local cada día de la semana'):'')+dos+pago+provs+(PZ.deudas?PZ.deudas():'')+cada+nota+
    `<div class="cx-pie" data-ui-abajo><button type="button" class="cx-accion" data-cx="cm-recibir"><span>Anotar una compra</span>${u.flecha('mas')}</button></div>`;
}
u.vista('inversiones',vInv);
u.accion('iv-per',d=>{per=d.p;u.pintar();});
u.cuadro({id:'inversiones',orden:31,vista:'inversiones',tono:'com',icono:'tienda',nombre:'Inversiones',dato:D=>{
  const n=CO.entregas(D.date).length;
  return{num:col(delDia(D)),sub:n?`${n===1?'1 compra':n+' compras'} en el local ${u.cuando(D.date)}`:'compras en el local'};
}});
setTimeout(()=>{try{sincronizar();const C=AC();if(C)C.traer(true);}catch(e){console.error(e);}},0);
});
})();
