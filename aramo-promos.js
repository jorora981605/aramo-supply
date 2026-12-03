/* aramo-promos.js — Las promos de La Feria y la garantía «¿Llegó feo? Te lo reponemos» (2026-12-02).
   Reglas compartidas: las usan La Feria (feria-promos.js) y Pedidos de la tienda (pedidos-promos.js), así el
   teléfono del cliente y la tienda calculan exactamente lo mismo.

   · Bienvenida: el PRIMER pedido de una cuenta (desde el mínimo) lleva envío gratis (si es a domicilio) y una
     fruta sorpresa del verdulero. La tienda lo confirma con el número de teléfono (pedidos-promos.js).
   · Raspadita: cada pedido ENTREGADO desde el mínimo trae una raspadita. El premio sale del número del pedido
     (premioDe): nadie lo puede cambiar y la tienda lo comprueba igual. Se usa sola en el próximo pedido (30 días).
   · Garantía: si algo llega feo, el cliente avisa con foto y se le repone gratis en su próximo pedido; si no
     quiere, se le devuelve la plata. El aviso viaja como evento «reclamo» (la nube ya lo acepta) y la tienda lo
     resuelve escribiendo o.reclamo en ese pedido.

   Campos del pedido nuevo: promos:[{k:'bienvenida',…}|{k:'raspa',de,ref,premio,comoRegalo?}],
   reponer:[{de,ref,items}], retiro.envio.gratis ('bienvenida'|'raspa'). Ninguno cambia el precio de los
   productos: solo el envío (que la tienda igual confirma con el total) y lo que va de regalo en la bolsa. */
(function(){
'use strict';
const N=()=>window.AramoNube;
// Las raspaditas cuentan para los pedidos hechos desde que salió esto (los viejos no se vuelven premios de golpe)
const DESDE=Date.parse('2026-12-02T00:00:00-06:00');
const DIA=864e5;
const DEF={
  promesa:true,
  bienvenida:{activa:true,minimo:7000,envioGratis:true,regalo:'Fruta sorpresa del verdulero'},
  raspa:{activa:true,minimo:10000,dias:30},
  garantia:{activa:true,horas:48},
};
// Premios de la raspadita. FIJOS (versión 1): si cambiaran, el premio de un pedido ya raspado cambiaría.
// peso = de cada 100 raspaditas, cuántas salen con ese premio.
const PREMIOS=[
  {k:'fruta',e:'🍓',n:'Fruta sorpresa del verdulero',corto:'Fruta sorpresa',peso:55,regalo:true,
   txt:'En tu próximo pedido el verdulero te mete una fruta de temporada, de regalo.'},
  {k:'hojas2',e:'🍃',n:'Hojas dobles',corto:'Hojas dobles',peso:30,
   txt:'Tu próximo pedido te da el doble de hojas 🍃 para tus premios.'},
  {k:'envio',e:'🛵',n:'Envío gratis',corto:'Envío gratis',peso:12,
   txt:'Tu próximo pedido a domicilio va sin costo de envío. Si lo recogés, te llevás una fruta sorpresa.'},
  {k:'canasta',e:'🧺',n:'¡Canasta sorpresa del verdulero!',corto:'Canasta sorpresa',peso:3,regalo:true,
   txt:'¡El premio mayor! En tu próximo pedido va una canasta con lo mejor de la semana, de regalo.'},
];
const TOTAL_PESO=PREMIOS.reduce((t,p)=>t+p.peso,0);
const premio=k=>PREMIOS.find(p=>p.k===k)||null;

function cfg(){
  let t={};try{t=N()?.tienda?.().feriaPromos||{};}catch{}
  return{
    promesa:t.promesa!==false,
    bienvenida:{...DEF.bienvenida,...(t.bienvenida||{})},
    raspa:{...DEF.raspa,...(t.raspa||{})},
    garantia:{...DEF.garantia,...(t.garantia||{})},
  };
}
// FNV-1a de 32 bits: el mismo número en cualquier teléfono
function hash(s){let h=0x811c9dc5;for(const ch of String(s)){h^=ch.codePointAt(0);h=Math.imul(h,0x01000193)>>>0;}return h>>>0;}
function premioDe(id){
  let n=hash(String(id)+'|raspa-v1')%TOTAL_PESO;
  for(const p of PREMIOS){if(n<p.peso)return p;n-=p.peso;}
  return PREMIOS[0];
}
const vivo=o=>!!o&&!o.borrado&&o.estado!=='cancelado'&&!o.prueba;
const telDe=o=>String(o?.cliente?.tel||'').replace(/\D/g,'').replace(/^506(?=\d{8}$)/,'');
const totalDe=o=>{try{return +N().totalDe(o)||0;}catch{return 0;}};
const ms=v=>{const t=Date.parse(v||'');return Number.isFinite(t)?t:0;};
function entregadoEn(o){
  const l=(o?.log||[]).filter(x=>x&&x.s==='entregado').pop();
  return ms(o?.entregado)||ms(l?.t)||ms(o?.updated);
}
// La raspadita de un pedido entregado (o null si no le toca)
function raspaDe(o,c=cfg()){
  if(!c.raspa.activa||!vivo(o)||o.estado!=='entregado')return null;
  if(ms(o.created)<DESDE)return null;
  if(totalDe(o)<(+c.raspa.minimo||0))return null;
  const en=entregadoEn(o),vence=en+(+c.raspa.dias||30)*DIA;
  return{de:o.id,ref:o.ref,premio:premioDe(o.id),en,vence,vencida:Date.now()>vence};
}
// Qué pedidos ya se usaron como premio o reposición (por otro pedido vivo, distinto de `menos`)
function usados(pedidos,menos){
  const u=new Map();
  (pedidos||[]).forEach(o=>{
    if(!vivo(o)||(menos&&o.id===menos))return;
    (o.promos||[]).forEach(p=>{if(p&&p.de)u.set('raspa:'+p.de,o);});
    (o.reponer||[]).forEach(r=>{if(r&&r.de)u.set('reponer:'+r.de,o);});
  });
  return u;
}
// Todas las raspaditas del cliente, con su estado
function raspaditas(pedidos,c=cfg()){
  const u=usados(pedidos);
  return (pedidos||[]).map(o=>{const r=raspaDe(o,c);if(!r)return null;const por=u.get('raspa:'+o.id);return{...r,usada:!!por,usadaEn:por?.ref||''};})
    .filter(Boolean).sort((a,b)=>a.en-b.en);
}
// Lo que se le debe reponer al cliente (avisó que llegó feo y la tienda dijo «se repone»)
function reposiciones(pedidos){
  const u=usados(pedidos);
  return (pedidos||[]).filter(o=>vivo(o)&&o.reclamo&&o.reclamo.estado==='reponer'&&!u.has('reponer:'+o.id))
    .map(o=>({de:o.id,ref:o.ref,items:(o.reclamo.items||[]).map(i=>({k:i.k,n:i.n,e:i.e,q:i.q,u:i.u}))}));
}
const primerPedido=pedidos=>!(pedidos||[]).some(vivo);

// Lo que lleva un pedido nuevo. op: {envio:bool, total:productos, cuenta:bool}
function paraPedido(pedidos,op={}){
  const c=cfg(),promos=[],out={promos,reponer:reposiciones(pedidos),envioGratis:null};
  const b=c.bienvenida;
  if(b.activa&&op.cuenta&&primerPedido(pedidos)&&(+op.total||0)>=(+b.minimo||0)){
    const eg=!!op.envio&&b.envioGratis!==false;
    promos.push({k:'bienvenida',n:'Tu primer pedido',regalo:b.regalo||DEF.bienvenida.regalo,envioGratis:eg});
    if(eg)out.envioGratis='bienvenida';
  }
  // Una raspadita por pedido: la más vieja que no esté usada ni vencida
  const r=raspaditas(pedidos,c).find(x=>!x.usada&&!x.vencida);
  if(r){
    const p=r.premio,comoRegalo=(p.k==='envio'&&!op.envio)||(p.k==='hojas2'&&!op.cuenta);
    promos.push({k:'raspa',de:r.de,ref:r.ref,premio:p.k,n:p.corto,...(comoRegalo?{comoRegalo:true}:{})});
    if(p.k==='envio'&&op.envio&&!out.envioGratis)out.envioGratis='raspa';
  }
  return out;
}
// Lo que hay que meter en la bolsa (para el cliente y para la tienda): [{e,n,por}]
function regalosDe(o){
  const L=[];
  (o?.promos||[]).forEach(p=>{
    if(p.k==='bienvenida')L.push({e:'🍓',n:p.regalo||DEF.bienvenida.regalo,por:'Primer pedido',k:'bienvenida'});
    if(p.k==='raspa'){const x=premio(p.premio);if(!x)return;
      if(x.regalo)L.push({e:x.e,n:x.n.replace(/^¡|!$/g,''),por:'Raspadita de '+(p.ref||'otro pedido'),k:'raspa'});
      else if(p.comoRegalo)L.push({e:'🍓',n:'Fruta sorpresa del verdulero',por:`Raspadita de ${p.ref||'otro pedido'} (${x.corto.toLowerCase()})`,k:'raspa'});}
  });
  (o?.reponer||[]).forEach(r=>(r.items||[]).forEach(i=>L.push({e:i.e||'🔁',n:i.n,q:i.q,u:i.u,por:'Reposición de '+(r.ref||'otro pedido'),k:'reponer'})));
  return L;
}
const hojasDobles=o=>(o?.promos||[]).some(p=>p.k==='raspa'&&p.premio==='hojas2'&&!p.comoRegalo);

// ── La tienda comprueba cada promo de un pedido con lo que sabe (pedidos del mismo teléfono) ──
// devuelve [{p, ok, motivo}] para promos y reponer
function verificar(o,todos){
  const tel=telDe(o),mios=(todos||[]).filter(x=>x&&x.id!==o.id&&telDe(x)===tel);
  const antes=mios.filter(x=>vivo(x)&&ms(x.created)<ms(o.created));
  const u=usados(mios.concat([o]),o.id);
  const out=[];
  (o.promos||[]).forEach(p=>{
    if(p.k==='bienvenida'){
      out.push(antes.length?{p,ok:false,motivo:`Ya había pedido antes con este número (${antes.length})`}:{p,ok:true,motivo:'Primer pedido con este número'});
    }else if(p.k==='raspa'){
      const src=(todos||[]).find(x=>x&&x.id===p.de);
      if(!src)out.push({p,ok:null,motivo:'No encuentro el pedido de la raspadita'});
      else if(telDe(src)!==tel)out.push({p,ok:false,motivo:'La raspadita es de otro número'});
      else if(src.estado!=='entregado')out.push({p,ok:false,motivo:'Ese pedido no está entregado'});
      else if(premioDe(src.id).k!==p.premio)out.push({p,ok:false,motivo:'El premio no coincide'});
      else if(u.has('raspa:'+src.id)&&u.get('raspa:'+src.id).id!==o.id)out.push({p,ok:false,motivo:'Esa raspadita ya se usó en '+u.get('raspa:'+src.id).ref});
      else out.push({p,ok:true,motivo:'Raspadita de '+(src.ref||'')});
    }
  });
  (o.reponer||[]).forEach(r=>{
    const src=(todos||[]).find(x=>x&&x.id===r.de);
    if(!src)out.push({p:{k:'reponer',...r},ok:null,motivo:'No encuentro el pedido del reclamo'});
    else if(telDe(src)!==tel)out.push({p:{k:'reponer',...r},ok:false,motivo:'El reclamo es de otro número'});
    else if(src.reclamo?.estado!=='reponer')out.push({p:{k:'reponer',...r},ok:false,motivo:'Ese reclamo no está para reponer'});
    else out.push({p:{k:'reponer',...r},ok:true,motivo:'Reclamo de '+(src.ref||'')});
  });
  return out;
}
// Al entregar (lo llama aramo-nube.js cambiar, solo la tienda): hojas dobles si la raspadita es de verdad
function alEntregar(o,todos){
  if(!hojasDobles(o))return;
  const v=verificar(o,todos).find(x=>x.p.k==='raspa');
  if(v&&v.ok)o.hojasX=Math.max(2,+o.hojasX||1);
}

window.AramoPromos={DEF,PREMIOS,premio,cfg,premioDe,hash,vivo,telDe,entregadoEn,raspaDe,raspaditas,reposiciones,primerPedido,
  paraPedido,regalosDe,hojasDobles,verificar,alEntregar,usados,DESDE};
})();
