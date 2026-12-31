/* pos-dia.js — resumen del día del ARAMO POS y reinicio a cero (2026-11-26).
   1) RESUMEN DEL DÍA → tabla `aramo_pos_dia (tienda, fecha, datos jsonb)`. El Control la lee para llenar solo los ingresos.
      · Se calcula desde la base del POS (ventas, cajas) y se guarda con upsert (on_conflict=tienda,fecha).
      · Cuándo: después de cada venta, anulación, devolución, apertura o cierre de caja; se espera unos segundos para juntar
        cambios. Se guarda la fila de HOY y, si el cambio fue en otro día (p. ej. anular un tiquete de ayer), también esa fecha.
      · Solo la caja activa (el aparato que cobra: dueno && !soloLectura) calcula y publica; los demás no escriben nada.
      · Copia local: localStorage `aramo_pos_dia` = { "<tienda>|<fecha>": datos } de los últimos 14 días.
      · Fecha y horas en hora de Costa Rica; montos en colones enteros; cada colón cuadra:
        ventas.total = suma de los tiquetes completados = efectivo + sinpe + tarjeta + fiado + otros.
      · Pago mixto: se reparte por método con lo guardado (tarjeta y SINPE tal cual; el efectivo es lo que falta para el total,
        o sea ya sin el vuelto). Fiado: va aparte y no es plata que entró. Desecho: no es venta; va en `desechos` al costo.
      · `tiquetes` trae SOLO ventas completadas (ni anuladas ni desechos). Cada tiquete lleva `ef` (lo que entró en efectivo) y,
        si es mixto, `p` con el reparto. Siempre: ventas.efectivo = Σ ef · ventas.total = Σ t · efectivo+sinpe+tarjeta+fiado+otros = total.
   2) REINICIO A CERO: aquí viven el borrado de ventas/cajas y la limpieza de localStorage; el orden (respaldo primero,
      subir, marca) lo maneja pos-web.js (revisarReinicio).
   3) Ayudas para el cobro con Fiado y Desecho (costo del carrito, nombres de clientes de fiado). */
window.PosDia=(function(){
'use strict';
// El resumen es el canal que usa Control para actualizar las otras pantallas.
// La primera publicación sale enseguida y el temporizador máximo es solo un
// respaldo de 1 s para que celular y computadora no queden desfasados.
const ESPERA=120, ESPERA_MAX=1000, DIAS=14;
const CLAVE_LOCAL='aramo_pos_dia';
const LS={
  get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}},
  set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}},
  del(k){try{localStorage.removeItem(k);}catch(e){}},
};
const FECHA_CR=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Costa_Rica',year:'numeric',month:'2-digit',day:'2-digit'});
const hoyCR=()=>FECHA_CR.format(new Date());                       // 'YYYY-MM-DD' en Costa Rica
const rd=n=>Math.round(+n||0);
const sumarDias=(f,n)=>{const d=new Date(f+'T12:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);};
const fechaDe=s=>String(s||'').slice(0,10);                         // 'YYYY-MM-DD HH:MM:SS' (hora local de la tienda) → fecha
const horaDe=s=>String(s||'').slice(11,16);
const isoCR=s=>s?String(s).slice(0,10)+'T'+(String(s).slice(11,19)||'00:00:00')+'-06:00':null;   // Costa Rica no tiene horario de verano
const numeroCorto=n=>String(n||'').replace(/^.*-/,'');

let ctx=null,pend=new Set(),ver=new Map(),tEspera=0,tMax=0,enviando=false,falloRed=0,tReintento=0,ultimoEnvio=0,ultimoError='';

// ── Departamento de cada producto (dueño, 2026-11-29: «las ventas según el departamento del producto: bodega y verdurería») ──
// Manda la categoría del producto en el POS: Bodega, Despensa, Abarrotes, Bebidas, Lácteos, Granos, Especias… → bodega;
// Frutas, Verduras, Hierbas, Raíces, Cítricos, Tubérculos… → verdurería. Sin categoría (u «Otros»): por el nombre, solo con
// palabras ENTERAS (agua no es aguacate y té no es tomate). Lo demás es verdurería.
const sinTilde=s=>String(s||'').toLocaleLowerCase('es-CR').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim();
const CAT_BODEGA=/\b(bodegas?|despensas?|abarrotes?|bebidas?|lacteos?|granos?|especias?|snacks?|confites?|golosinas?|licores?|cervezas?|limpieza|aseo|panaderia|panes?|carnes?|embutidos?|enlatados?|congelados?|helados?)\b/;
const CAT_VERDU=/\b(frutas?|verduras?|hierbas?|raiz|raices|citricos?|tuberculos?|hortalizas?|legumbres?|vegetales?|verdureria)\b/;
const NOM_BODEGA=/\b(agua|jugos?|refrescos?|gaseosas?|sodas?|cafe|te|powerade|gatorade|kombucha|horchata|chubby|kerns?|leche|yogurt|queso|natilla|mantequilla|huevos?|arroz|frijoles?|azucar|aceite|sal|harina|pastas?|galletas?|confites?|chocolates?|pan|cervezas?)\b/;
function departamento(nombre,categoria){
  const c=sinTilde(categoria);
  if(c&&CAT_BODEGA.test(c))return 'bodega';
  if(c&&CAT_VERDU.test(c))return 'verduleria';
  return NOM_BODEGA.test(sinTilde(nombre))?'bodega':'verduleria';
}
// Un fiado a un cliente que se llama «Desechos» no es una venta: es lo que se botó (vale al costo).
const esClienteDesechos=v=>String(v&&v.metodo_pago||'').toLowerCase()==='fiado'&&/^desechos?$/.test(sinTilde(v&&v.cliente_nombre));

// ── 1) Calcular ──
// Cómo se reparte un tiquete completado entre los métodos (en colones enteros, la suma da el total)
function partir(v){
  const t=rd(v.total),m=String(v.metodo_pago||'').toLowerCase(),r={efectivo:0,sinpe:0,tarjeta:0,fiado:0,otros:0};
  if(m==='mixto'){
    const tar=Math.min(t,Math.max(0,rd(v.pago_tarjeta))),sin=Math.min(t-tar,Math.max(0,rd(v.pago_sinpe)));
    r.tarjeta=tar;r.sinpe=sin;r.efectivo=t-tar-sin;
  }else if(m==='efectivo'||m==='sinpe'||m==='tarjeta'||m==='fiado')r[m]=t;
  else r.otros=t;
  return r;
}
// A quién se le hizo el SINPE: la lista del POS (configuracion.sinpe_destinos, que se arma en Ajustes del Mostrador) y el nombre de cada tiquete
function destinosConfig(POS){
  try{
    const f=POS.prepare("SELECT valor FROM configuracion WHERE clave = 'sinpe_destinos'").get(),a=JSON.parse((f&&f.valor)||'[]');
    return Array.isArray(a)?a.map(x=>({nombre:String(x&&x.nombre||'').replace(/\s+/g,' ').trim(),tel:String(x&&x.tel||'').trim()})).filter(x=>x.nombre||x.tel):[];
  }catch(e){return [];}
}
// `sinpe_destino` guarda «Nombre · número»; `sa` es SOLO el nombre, tal cual está en la lista. Sin destinatario escogido: el primero de la lista.
function nombreDestino(label,lista){
  const s=String(label||'').trim();
  if(s){
    const x=lista.find(d=>(d.tel?(d.nombre||'SINPE')+' · '+d.tel:d.nombre)===s);
    if(x)return x.nombre||'SINPE';
    const i=s.lastIndexOf(' · ');return (i>0?s.slice(0,i):s).trim()||'SINPE';
  }
  return lista.length?(lista[0].nombre||'SINPE'):'ARAMO';
}
function calcular(POS,tienda,fecha){
  const lista=destinosConfig(POS);
  // (2026-11-30) quién vendió: el vendedor que se identificó (POS celular); si no, el dueño de la caja. Y el teléfono del cliente.
  const sel=x=>`SELECT v.id,v.numero,v.fecha,v.total,v.descuento_total,v.metodo_pago,v.estado,v.cliente_nombre,v.caja_id,
      v.pago_tarjeta,v.pago_sinpe,v.sinpe_destino,v.origen_id,${x?"v.cliente_tel,COALESCE(NULLIF(v.vendedor,''),c.usuario) AS cajero":'c.usuario AS cajero'}
    FROM ventas v LEFT JOIN cajas c ON c.id = v.caja_id WHERE substr(v.fecha,1,10) = ? ORDER BY v.fecha, v.id`;
  let vs;try{vs=POS.prepare(sel(true)).all([fecha]);}catch(e){vs=POS.prepare(sel(false)).all([fecha]);}   // base vieja: sin esas columnas
  const tqDe=new Map();
  const d={v:1,tienda,fecha,at:new Date().toISOString(),
    ventas:{efectivo:0,sinpe:0,tarjeta:0,fiado:0,otros:0,total:0,n:0},descuentos:0,anuladas:{n:0,total:0},desechos:0,tiquetes:[],fiados:[],cajas:[]};
  vs.forEach(v=>{
    if(v.estado==='completada'&&esClienteDesechos(v))return;   // va en desechos (al costo), desde detalle()
    if(v.estado==='completada'){
      const p=partir(v),t=rd(v.total),m=String(v.metodo_pago||'').toLowerCase(),ds=rd(v.descuento_total);
      ['efectivo','sinpe','tarjeta','fiado','otros'].forEach(k=>{d.ventas[k]+=p[k];});
      d.ventas.total+=t;d.ventas.n++;d.descuentos+=ds;
      const tq={n:numeroCorto(v.numero),h:horaDe(v.fecha),t,m:m||'efectivo',d:ds,c:v.cajero||'',caja:v.caja_id,ef:p.efectivo};   // ef = lo que entró en efectivo
      if(m==='mixto')tq.p={efectivo:p.efectivo,sinpe:p.sinpe,tarjeta:p.tarjeta};                                                  // y el reparto del pago mixto
      if(p.sinpe>0)tq.sa=nombreDestino(v.sinpe_destino,lista);
      if(v.origen_id)tq.o=String(v.origen_id);
      if(v.cliente_nombre)tq.cl=String(v.cliente_nombre).slice(0,60);                                                          // (2026-11-30) el cliente de la factura
      tqDe.set(v.id,tq);                                                                                      // vino de un cobro del Mostrador (el Control no lo suma dos veces)                                                                     // a quién se le hizo el SINPE (solo el nombre; campo opcional)
      d.tiquetes.push(tq);
      if(m==='fiado'){const fi={n:numeroCorto(v.numero),h:horaDe(v.fecha),cliente:v.cliente_nombre||'',t,c:v.cajero||'',responsable:v.vendedor||v.cajero||'',vendedor:v.vendedor||v.cajero||''};
        const tel=String(v.cliente_tel||'').replace(/\D/g,'').slice(-8);if(tel.length===8)fi.tel=tel;d.fiados.push(fi);}   // con su número y quién fió
    }else if(v.estado==='anulada'&&v.metodo_pago!=='desecho'){d.anuladas.n++;d.anuladas.total+=rd(v.total);}
    else if(v.estado==='desecho')d.desechos+=rd(v.total);
  });
  // 2026-12-27 · una venta en efectivo anulada DESPUÉS de cerrada su caja: la plata sí entró a ese turno y salió al anular.
  // Sin esto el turno que la vendió aparece con «plata de más» y al que la anuló se le cobra un faltante.
  try{
    const aCR=s=>{const t=Date.parse(s);return isNaN(t)?'':new Date(t-6*3600e3).toISOString().slice(0,19).replace('T',' ');};
    POS.prepare(`SELECT v.numero,v.fecha,v.total,v.metodo_pago,v.pago_tarjeta,v.pago_sinpe,v.anulado_fecha,c.fecha_cierre FROM ventas v JOIN cajas c ON c.id = v.caja_id
      WHERE v.estado = 'anulada' AND c.fecha_cierre IS NOT NULL AND (substr(v.fecha,1,10) = ? OR substr(datetime(v.anulado_fecha,'-6 hours'),1,10) = ?)
        AND v.id NOT IN (SELECT venta_id FROM caja_efectivo WHERE venta_id IS NOT NULL)`).all([fecha,fecha]).forEach(v=>{
      const an=aCR(v.anulado_fecha),ef=partir(v).efectivo;if(!an||ef<=0||an<=String(v.fecha_cierre))return;
      const x=d.cajaAnuladas||(d.cajaAnuladas=[]),n=numeroCorto(v.numero);
      if(fechaDe(v.fecha)===fecha)x.push({h:horaDe(v.fecha),ef,n});
      if(fechaDe(an)===fecha)x.push({h:horaDe(an),ef:-ef,n});
    });
  }catch(e){}
  // 2026-12-30 · lo que salió del cajón. `salidas`: cada una a su hora (anotadas a mano, devoluciones y anulaciones). Lo devuelto o
  // anulado sí había entrado a su hora: eso se suma en `cajaAnuladas`, porque el tiquete ya no lo trae.
  try{
    POS.prepare(`SELECT m.monto,m.entro,v.numero FROM caja_efectivo m LEFT JOIN ventas v ON v.id = m.venta_id
      WHERE m.estado = 'ok' AND substr(m.entro,1,10) = ? ORDER BY m.entro,m.id`).all([fecha]).forEach(m=>{
      (d.cajaAnuladas||(d.cajaAnuladas=[])).push({h:horaDe(m.entro),ef:rd(m.monto),n:numeroCorto(m.numero)});
    });
    const L=POS.prepare(`SELECT id,fecha,tipo,monto,motivo,quien FROM caja_efectivo WHERE estado = 'ok' AND substr(fecha,1,10) = ? ORDER BY fecha,id`).all([fecha]);
    if(L.length)d.salidas=L.map(m=>({id:m.id,h:horaDe(m.fecha),t:rd(m.monto),tipo:m.tipo,motivo:m.motivo||'',c:m.quien||''}));
  }catch(e){}
  // Cajas de ese día: las que abrieron o cerraron ese día, o que cobraron o sacaron plata ese día
  const cajas=POS.prepare(`SELECT * FROM cajas WHERE substr(fecha_apertura,1,10) = ? OR substr(fecha_cierre,1,10) = ?
      OR id IN (SELECT caja_id FROM ventas WHERE substr(fecha,1,10) = ?)
      OR id IN (SELECT caja_id FROM caja_efectivo WHERE substr(fecha,1,10) = ?) ORDER BY id`).all([fecha,fecha,fecha,fecha]);
  cajas.forEach(c=>{
    const cerrada=c.estado==='cerrada';
    let calculado=rd(c.monto_cierre_calculado);
    if(!cerrada){   // abierta (o cerrada a la fuerza): la misma cuenta de la barra «Debe haber en caja» (pos-main.js)
      let t=null;try{t=window.posEfectivoTurno(c.id);}catch(e){}
      calculado=rd(t?t.total:c.monto_apertura);
    }
    d.cajas.push({id:c.id,usuario:c.encargado||c.usuario||'',abrio:c.usuario||'',cerro:c.cerro||'',abre:isoCR(c.fecha_apertura),cierra:isoCR(c.fecha_cierre),
      apertura:rd(c.monto_apertura),calculado,real:cerrada?rd(c.monto_cierre_real):null,diferencia:cerrada?rd(c.diferencia):null,estado:c.estado});
  });
  // Pagos de fiado de ese día (POS celular, tabla fiado_pagos). No son venta nueva: es plata que entra de algo fiado antes.
  try{
    POS.prepare(`SELECT id,cliente,monto,metodo,fecha,usuario,caja_id FROM fiado_pagos WHERE estado = 'ok' AND substr(fecha,1,10) = ? ORDER BY fecha,id`).all([fecha])
      .forEach(p=>{(d.fiadoPagos=d.fiadoPagos||[]).push({h:horaDe(p.fecha),cliente:p.cliente||'',t:rd(p.monto),m:p.metodo||'efectivo',c:p.usuario||'',recibio:p.usuario||'',caja:p.caja_id});});
  }catch(e){}
  // 2026-11-28 · Control total: lo vendido y lo desechado, producto por producto (claves nuevas; las de arriba no cambian)
  try{
    const x=detalle(POS,fecha,vs);d.productos=x.productos;d.desechosDet=x.desechosDet;d.iva=x.iva;d.departamentos=x.departamentos;
    // (2026-11-30) cada factura con lo que se llevó: así se ve en el Control sin ir al POS (lo cobrado de cada línea, antes del descuento general)
    (x.lineas||new Map()).forEach((L,id)=>{const tq=tqDe.get(id);if(tq&&L.length)tq.it=L.slice(0,40);});
    if(x.desechosCliente)d.desechos+=x.desechosCliente;      // lo cobrado a «Desechos», al costo
  }
  catch(e){console.warn('[pos] detalle por producto',e);d.productos=[];d.desechosDet=[];d.iva=0;}
  return d;
}

// ── 1b) Detalle por producto (Control total, 2026-11-28) ──
// Reparte un total entero entre unas partes según sus pesos, sin perder ni un colón (mayor residuo; los empates, en orden).
function repartir(total,pesos){
  const T=Math.max(0,rd(total)),P=pesos.map(p=>Math.max(0,+p||0)),S=P.reduce((a,b)=>a+b,0),n=P.length;
  if(!n)return [];
  const Q=S>0?P:P.map(()=>1),QS=S>0?S:n;
  const b=Q.map((p,i)=>{const x=T*p/QS,v=Math.floor(x+1e-9);return{i,v,r:x-v};});
  let resto=T-b.reduce((a,x)=>a+x.v,0);
  b.slice().sort((x,y)=>y.r-x.r||x.i-y.i).forEach(x=>{if(resto>0){x.v++;resto--;}});
  return b.map(x=>x.v);
}
// Devolver un ítem NO toca venta_items: solo baja el total de la venta y deja «[DEV] nombre xCantidad» en las notas.
// Devuelve los renglones que SIGUEN vendidos (cada devolución quita un renglón con ese nombre y esa cantidad).
function sinDevueltos(items,notas){
  const dev=[];
  String(notas||'').split('\n').forEach(l=>{const m=l.match(/^\[DEV\]\s+(.*)\s+x(-?[\d.]+)\s*$/);if(m)dev.push({n:m[1].trim(),q:+m[2]});});
  if(!dev.length)return items;
  const quitar=new Set();
  dev.forEach(x=>{const it=items.find(i=>!quitar.has(i.iid)&&String(i.nombre).trim()===x.n&&Math.abs((+i.cantidad||0)-x.q)<1e-9);if(it)quitar.add(it.iid);});
  return items.filter(i=>!quitar.has(i.iid));
}
// El mismo id que usa el catálogo de ARAMO; sin catálogo, 'p'+id del producto; un producto suelto («Envío Uber») no tiene id: 'g:'+nombre
// el departamento de una línea: el que se escogió al cobrarla (producto suelto); si no, la categoría y el nombre
const depDe=i=>i&&(i.dep_vi==='bodega'||i.dep_vi==='verduleria')?i.dep_vi:departamento(i&&i.nombre,i&&i.categoria);
const idProducto=it=>{
  if(it.producto_id){const c=String(it.catalogo_id||'').trim();return c||('p'+it.producto_id);}
  return 'g:'+String(it.nombre||'').trim().toLowerCase();
};
function agregar(m,x){
  const k=x.id+'|'+x.u,g=m.get(k)||{id:x.id,n:x.n,u:x.u,q:0,t:0,d:0,c:0,sc:false,dep:x.dep||'verduleria'};
  g.q+=x.q;g.t+=x.t;g.d+=x.d;g.c+=x.c;if(x.sc)g.sc=true;m.set(k,g);
}
// productos: lo vendido ese día por producto (t = lo cobrado con el descuento global y las devoluciones ya repartidos: Σ t = ventas.total)
// desechosDet: cada línea desechada al costo (Σ c = desechos) · iva: Σ impuesto de las ventas completadas
function detalle(POS,fecha,vs){
  const filas=sql=>POS.prepare(sql).all([fecha]);
  const base=`SELECT vi.id AS iid, vi.venta_id, vi.producto_id, vi.nombre, vi.cantidad, vi.unidad, vi.precio_unitario, vi.subtotal,
      p.catalogo_id, %COSTO% AS costo_mom %DEP% %CAT%
    FROM venta_items vi JOIN ventas v ON v.id = vi.venta_id LEFT JOIN productos p ON p.id = vi.producto_id %JOIN%
    WHERE substr(v.fecha,1,10) = ? AND v.estado IN ('completada','desecho') ORDER BY vi.venta_id, vi.id`;
  // el costo del momento (venta_items.costo_unitario; en las ventas viejas, el costo que tiene hoy el producto) y la
  // categoría (para el departamento). Si la base es vieja y algo no está, se pide sin eso.
  const conCat=b=>b.replace('%CAT%',', ca.nombre AS categoria').replace('%JOIN%','LEFT JOIN categorias ca ON ca.id = p.categoria_id');
  const sinCat=b=>b.replace('%CAT%','').replace('%JOIN%','');
  // (2026-11-30) el departamento escogido para un producto suelto (venta_items.departamento); en una base vieja no está
  const conDep=b=>b.replace('%DEP%',', vi.departamento AS dep_vi'),sinDep=b=>b.replace('%DEP%','');
  // sin costo guardado en la línea, el costo de hoy del producto; pero no si la línea va en otra unidad (una caja de un producto por unidad)
  const cu1=base.replace('%COSTO%',"CASE WHEN vi.costo_unitario IS NOT NULL THEN vi.costo_unitario WHEN lower(COALESCE(vi.unidad,'')) <> '' AND lower(COALESCE(p.unidad,'')) <> '' AND lower(vi.unidad) <> lower(p.unidad) THEN NULL ELSE p.costo END");
  let its=null;
  for(const q of [conCat(conDep(cu1)),conCat(sinDep(cu1)),sinCat(sinDep(cu1)),sinCat(sinDep(base.replace('%COSTO%','p.costo')))]){
    try{its=filas(q);break;}catch(e){}
  }
  if(!its)its=[];
  // notas (devoluciones) e impuesto de cada venta: consulta aparte, para no tocar el SELECT de las ventas
  const extra=new Map();
  try{filas('SELECT id,notas,impuesto FROM ventas WHERE substr(fecha,1,10) = ?').forEach(x=>extra.set(x.id,x));}catch(e){}
  const porVenta=new Map();
  its.forEach(i=>{if(!porVenta.has(i.venta_id))porVenta.set(i.venta_id,[]);porVenta.get(i.venta_id).push(i);});
  const grupos=new Map(),desechosDet=[],lineas=new Map();let iva=0,desechosCliente=0;
  // lo de cada departamento por forma de pago: cada tiquete se reparte según lo que llevó de cada uno (colones enteros)
  const MET=['efectivo','sinpe','tarjeta','fiado','otros'],vacioDep=()=>({efectivo:0,sinpe:0,tarjeta:0,fiado:0,otros:0,total:0,n:0});
  const deps={verduleria:vacioDep(),bodega:vacioDep()};
  const sumarDep=(v,tv,tb)=>{
    const p=partir(v);
    MET.forEach(k=>{const [a,b]=repartir(p[k],[tv,tb]);deps.verduleria[k]+=a;deps.bodega[k]+=b;});
    const [a,b]=repartir(rd(v.total),[tv,tb]);deps.verduleria.total+=a;deps.bodega.total+=b;
    if(a>0)deps.verduleria.n++;if(b>0)deps.bodega.n++;
  };
  vs.forEach(v=>{
    const T=rd(v.total),todos=porVenta.get(v.id)||[];
    if(v.estado==='completada'&&esClienteDesechos(v)){
      // cobrado a «Desechos»: cada línea al costo (costo × cantidad); sin costo, lo cobrado
      if(!todos.length){if(T>0){desechosDet.push({n:v.numero,h:horaDe(v.fecha),id:'sd',nom:'Sin detalle',u:'',q:0,cu:0,c:T,cajero:v.cajero||'',dep:'verduleria'});desechosCliente+=T;}return;}
      todos.forEach(i=>{
        // al costo del momento; si el producto no tiene costo, vale ₡0 y queda marcado (sc) para que se corrija (no se usa el precio de venta)
        const q=+i.cantidad||0,cu=i.costo_mom!=null&&+i.costo_mom>0?+i.costo_mom:0,c=rd(q*cu);
        const o={n:v.numero,h:horaDe(v.fecha),id:idProducto(i),nom:i.nombre||'',u:i.unidad||'',q:Math.round(q*1000)/1000,cu:Math.round(cu*100)/100,c,cajero:v.cajero||'',dep:depDe(i),cliente:1};
        if(!(cu>0))o.sc=1;desechosDet.push(o);
        desechosCliente+=c;
      });
      return;
    }
    if(v.estado==='completada'){
      const ex=extra.get(v.id)||{};iva+=rd(ex.impuesto);
      const L=sinDevueltos(todos,ex.notas);
      if(!L.length){if(T>0){agregar(grupos,{id:'sd',n:'Sin detalle',u:'',q:0,t:T,d:0,c:0,sc:true});sumarDep(v,T,0);}return;}
      const t=repartir(T,L.map(i=>Math.max(0,+i.subtotal||0)));
      lineas.set(v.id,L.map(i=>({k:idProducto(i)+'|'+(i.unidad||''),n:i.nombre||'',q:Math.round((+i.cantidad||0)*1000)/1000,u:i.unidad||'',s:rd(i.subtotal)})));
      let tb=0;
      L.forEach((i,k)=>{
        const q=+i.cantidad||0,cu=i.costo_mom==null?0:+i.costo_mom,sc=!(cu>0),dep=depDe(i);
        if(dep==='bodega')tb+=t[k];
        agregar(grupos,{id:idProducto(i),n:i.nombre||'',u:i.unidad||'',q,t:t[k],d:Math.max(0,rd((+i.precio_unitario||0)*q)-t[k]),c:sc?0:q*cu,sc,dep});
      });
      sumarDep(v,T-tb,tb);
    }else if(v.estado==='desecho'){
      if(!todos.length){if(T>0)desechosDet.push({n:v.numero,h:horaDe(v.fecha),id:'sd',nom:'Sin detalle',u:'',q:0,cu:0,c:T,cajero:v.cajero||''});return;}
      const c=repartir(T,todos.map(i=>Math.max(0,+i.subtotal||0)));
      // cu = lo que costó cada unidad de lo botado (el costo repartido entre la cantidad), igual que c
      todos.forEach((i,k)=>{const q=Math.round((+i.cantidad||0)*1000)/1000;desechosDet.push({n:v.numero,h:horaDe(v.fecha),id:idProducto(i),nom:i.nombre||'',u:i.unidad||'',q,
        cu:q>0?Math.round(c[k]/q*100)/100:0,c:c[k],cajero:v.cajero||'',dep:depDe(i)});});
    }
  });
  const productos=[...grupos.values()].map(g=>{const o={id:g.id,n:g.n,u:g.u,q:Math.round(g.q*1000)/1000,t:g.t,d:g.d,c:rd(g.c)};if(g.sc)o.sc=1;if(g.dep==='bodega')o.dep='bodega';return o;})
    .sort((a,b)=>b.t-a.t||(a.id<b.id?-1:1));
  // cada línea de factura, corta: [índice en productos, cantidad, lo cobrado]; si no está en productos, [nombre, cantidad, unidad, lo cobrado]
  const idx=new Map(productos.map((p,j)=>[p.id+'|'+p.u,j])),lin=new Map();
  lineas.forEach((L,id)=>lin.set(id,L.map(x=>{const j=idx.get(x.k);return j!=null?[j,x.q,x.s]:[x.n,x.q,x.u,x.s];})));
  return{productos,desechosDet,iva,departamentos:deps,desechosCliente,lineas:lin};
}
const firma=d=>{const {at,...r}=d||{};return JSON.stringify(r);};
const vacio=d=>!d.ventas.n&&!d.anuladas.n&&!d.desechos&&!d.cajas.length&&!d.salidas;

// ── 2) Copia local y nube ──
function guardarLocal(d){
  const todo=LS.get(CLAVE_LOCAL,{}),corte=sumarDias(hoyCR(),-(DIAS-1));
  todo[d.tienda+'|'+d.fecha]=d;
  Object.keys(todo).forEach(k=>{const f=k.split('|')[1]||'';if(f<corte)delete todo[k];});
  LS.set(CLAVE_LOCAL,todo);
}
const claveEspera=()=>'aramo_pos_dia_pend_'+ctx.suc();
function guardarEspera(){LS.set(claveEspera(),[...pend]);}
// El Control es SOLO de Los Ángeles (LASR): el resumen del día lo publica únicamente el POS de esas tiendas.
// (Las pruebas pueden poner window.ARAMO_CONTROL_TIENDAS para revisar el cálculo en otra tienda.)
const tiendasControl=()=>Array.isArray(window.ARAMO_CONTROL_TIENDAS)?window.ARAMO_CONTROL_TIENDAS:['angeles'];
const paraControl=()=>!!(ctx&&tiendasControl().includes(ctx.suc()));
const activa=()=>!!(ctx&&ctx.puede()&&paraControl());
function marcar(fechas){
  if(!activa())return;
  fechas.forEach(f=>{if(/^\d{4}-\d\d-\d\d$/.test(f)){pend.add(f);ver.set(f,(ver.get(f)||0)+1);}});
  guardarEspera();
  const POS=ctx.POS(),tienda=ctx.suc();
  pend.forEach(f=>{try{guardarLocal(calcular(POS,tienda,f));}catch(e){}});   // la copia local queda al instante
  clearTimeout(tEspera);tEspera=setTimeout(()=>enviar(),ESPERA);               // la nube espera unos segundos a juntar cambios
  if(!tMax)tMax=setTimeout(()=>{tMax=0;enviar();},ESPERA_MAX);
}
async function post(filas){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),12000);
  try{
    const r=await fetch(ctx.url+'/rest/v1/aramo_pos_dia?on_conflict=tienda,fecha',{method:'POST',keepalive:JSON.stringify(filas).length<60000,signal:c.signal,
      headers:{apikey:ctx.key,Authorization:'Bearer '+ctx.key,'Content-Type':'application/json',Prefer:'resolution=merge-duplicates,return=minimal'},body:JSON.stringify(filas)});
    if(!r.ok)throw new Error('nube '+r.status);
  }finally{clearTimeout(t);}
}
// Manda a la nube las fechas pendientes
async function enviar(){
  clearTimeout(tEspera);clearTimeout(tMax);tMax=0;
  if(!ctx||enviando||!pend.size)return false;
  if(!activa())return false;
  enviando=true;
  const fechas=[...pend],v0=new Map(fechas.map(f=>[f,ver.get(f)])),tienda=ctx.suc(),POS=ctx.POS();
  try{
    const filas=fechas.map(f=>{const d=calcular(POS,tienda,f);guardarLocal(d);return{tienda,fecha:f,datos:d,updated_at:new Date().toISOString()};});
    await post(filas);
    fechas.forEach(f=>{if(ver.get(f)===v0.get(f))pend.delete(f);});guardarEspera();falloRed=0;ultimoEnvio=Date.now();ultimoError='';LS.del('aramo_pos_dia_error_'+tienda);   // lo que cambió mientras se mandaba sigue pendiente
    return true;
  }catch(e){
    falloRed++;ultimoError=String(e&&e.message||e||'Error de red');LS.set('aramo_pos_dia_error_'+tienda,{at:new Date().toISOString(),error:ultimoError,intentos:falloRed});clearTimeout(tReintento);tReintento=setTimeout(()=>enviar(),Math.min(300000,15000*falloRed));   // sin internet o sin tabla: se reintenta
    return false;
  }finally{enviando=false;if(pend.size&&!falloRed){clearTimeout(tEspera);tEspera=setTimeout(()=>enviar(),ESPERA);}}
}
// Qué fechas toca un cambio: siempre HOY, y la fecha de lo que se tocó (un tiquete de ayer, una caja abierta desde ayer)
function cambio(cmd,args,res){
  if(!/^(ventas:(crear|anular|devolver_item)|caja:(abrir|cerrar)|fiados:(abonar|anular_pago)|efectivo:(salida|anular_salida))$/.test(cmd)||!activa())return;
  const POS=ctx.POS(),f=new Set([hoyCR()]);
  const q=(sql,a)=>{try{return POS.prepare(sql).get(a)||null;}catch(e){return null;}};
  try{
    if(cmd==='ventas:crear'){if(res&&res.fecha)f.add(fechaDe(res.fecha));}
    else if(cmd==='ventas:anular'||cmd==='ventas:devolver_item'){const v=q('SELECT fecha FROM ventas WHERE id = ?',[args[0]]);if(v)f.add(fechaDe(v.fecha));}
    else if(cmd==='fiados:anular_pago'){const fp=q('SELECT fecha FROM fiado_pagos WHERE id = ?',[args[0]]);if(fp&&fp.fecha)f.add(fechaDe(fp.fecha));}   // el día de ese pago también cambia
    else if(cmd==='efectivo:salida'||cmd==='efectivo:anular_salida'){   // el día de la salida y el de la caja de donde salió
      const m=q('SELECT m.fecha,c.fecha_apertura FROM caja_efectivo m LEFT JOIN cajas c ON c.id = m.caja_id WHERE m.id = ?',[cmd==='efectivo:salida'?(res&&res.id):args[0]]);
      if(m){f.add(fechaDe(m.fecha));if(m.fecha_apertura)f.add(fechaDe(m.fecha_apertura));}
    }
    else if(cmd==='caja:abrir'||cmd==='caja:cerrar'){
      const id=cmd==='caja:cerrar'?args[0]:(res&&res.id),c=q('SELECT fecha_apertura FROM cajas WHERE id = ?',[id]);
      if(c)f.add(fechaDe(c.fecha_apertura));
      // al abrir una caja se cierra a la fuerza la que siguiera abierta: también cambia el día en que abrió
      POS.prepare(`SELECT fecha_apertura FROM cajas WHERE substr(fecha_cierre,1,10) = ?`).all([hoyCR()]).forEach(x=>f.add(fechaDe(x.fecha_apertura)));
    }
  }catch(e){}
  marcar([...f]);
}
// Al abrir el POS (o al tomar la caja): si quedó algo pendiente o si hoy tiene movimientos, se publica lo de hoy.
// (2026-11-30) Aunque la copia local sea igual: la fila de la nube pudo quedar pisada por otro aparato o por una versión
// vieja, y así se arregla sola. Es un solo envío al abrir.
function alIniciar(){
  if(!activa())return;
  const POS=ctx.POS(),tienda=ctx.suc(),hoy=hoyCR(),f=new Set(LS.get(claveEspera(),[]));
  try{
    const d=calcular(POS,tienda,hoy),l=(LS.get(CLAVE_LOCAL,{}))[tienda+'|'+hoy];
    if(!vacio(d)||(l&&firma(l)!==firma(d)))f.add(hoy);
  }catch(e){}
  if(f.size)marcar([...f]);
}
// Manda lo que esté pendiente ya, sin esperar (al ocultar o cerrar la página)
function vaciar(){if(pend.size&&activa())enviar();}

// ── 3) Reinicio a cero ──
// Fechas con algo en la base (ventas o cajas) y en la copia local: son las que se publican en cero
function fechasConDatos(POS,tienda){
  const s=new Set();
  try{
    POS.prepare(`SELECT DISTINCT substr(fecha,1,10) AS f FROM ventas`).all().forEach(r=>r.f&&s.add(r.f));
    POS.prepare(`SELECT DISTINCT substr(fecha_apertura,1,10) AS f FROM cajas`).all().forEach(r=>r.f&&s.add(r.f));
    POS.prepare(`SELECT DISTINCT substr(fecha_cierre,1,10) AS f FROM cajas WHERE fecha_cierre IS NOT NULL`).all().forEach(r=>r.f&&s.add(r.f));
  }catch(e){}
  Object.keys(LS.get(CLAVE_LOCAL,{})).forEach(k=>{const p=k.split('|');if(p[0]===tienda&&p[1])s.add(p[1]);});
  return [...s].sort().slice(-40);
}
// Borra ventas, sus items y las cajas con lo que cuelga de ellas. Se quedan productos, precios, categorías, stock, clientes,
// usuarios y ajustes. NO se toca la configuración: `siguiente_numero` arma el consecutivo de las facturas de Hacienda y no se repite.
function reiniciarDatos(POS){
  POS.transaction(()=>{
    ['DELETE FROM facturas_electronicas','DELETE FROM venta_items','DELETE FROM ventas','DELETE FROM arqueo_detalle','DELETE FROM cajas','DELETE FROM fiado_pagos','DELETE FROM caja_efectivo'].forEach(sql=>POS.prepare(sql).run());
  })();
}
// ── «Como un carro nuevo» (dueño, 28 dic 2026: «tampoco elimines los productos pero sí los precios, y por default la unidad de medida») ──
// Queda: los productos (con su categoría, código y CABYS) y quién puede entrar (cajeros). Se borra todo lo demás anterior a `corte`:
// ventas, cajas, fiados, promociones, clientes de factura, «Quién hizo qué», existencias, costos, precios y los ajustes de la caja (vuelven a los
// de fábrica). Lo que se haya hecho DESPUÉS del corte se respeta. La marca queda en la misma base: así no importa cuál aparato tenga la caja.
const UNIDAD_FABRICA={'Piña':'unidad','Sandía':'unidad','Lechuga':'unidad','Brócoli':'unidad','Repollo':'unidad','Culantro':'unidad','Apio':'unidad',
  'Manzana Roja':'kg','Banano':'kg','Papaya':'kg','Naranja':'kg','Limón':'kg','Zanahoria':'kg','Tomate':'kg','Chile Dulce':'kg','Pepino':'kg','Yuca':'kg','Ñame':'kg','Camote':'kg','Plátano Maduro':'kg'};
function horaLocal(t){const d=new Date(t),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;}
function comoNueva(POS,at,corteMs){
  const f=horaLocal(corteMs),run=(s,a)=>POS.prepare(s).run(a||[]),n=(s,a)=>+(POS.prepare(s).get(a||[])||{}).n||0,D=(POS.CONFIG_FABRICA||[]);
  const uni=new Map();try{(window.ARAMO_CAT?window.ARAMO_CAT.todos():[]).forEach(x=>uni.set(x.id,x.u==='kg'?'kg':'unidad'));}catch(e){}
  POS.transaction(()=>{
    run('DELETE FROM facturas_electronicas WHERE venta_id IN (SELECT id FROM ventas WHERE fecha < ?)',[f]);
    run('DELETE FROM venta_items WHERE venta_id IN (SELECT id FROM ventas WHERE fecha < ?)',[f]);
    run('DELETE FROM ventas WHERE fecha < ?',[f]);
    run('DELETE FROM fiado_pagos WHERE fecha < ?',[f]);
    run('DELETE FROM caja_efectivo WHERE fecha < ?',[f]);
    run('DELETE FROM arqueo_detalle WHERE caja_id IN (SELECT id FROM cajas WHERE fecha_apertura < ? AND id NOT IN (SELECT caja_id FROM ventas WHERE caja_id IS NOT NULL) AND id NOT IN (SELECT caja_id FROM fiado_pagos WHERE caja_id IS NOT NULL) AND id NOT IN (SELECT caja_id FROM caja_efectivo WHERE caja_id IS NOT NULL))',[f]);
    run('DELETE FROM cajas WHERE fecha_apertura < ? AND id NOT IN (SELECT caja_id FROM ventas WHERE caja_id IS NOT NULL) AND id NOT IN (SELECT caja_id FROM fiado_pagos WHERE caja_id IS NOT NULL) AND id NOT IN (SELECT caja_id FROM caja_efectivo WHERE caja_id IS NOT NULL)',[f]);
    run('DELETE FROM movimientos_inventario WHERE fecha < ?',[f]);
    run('DELETE FROM promociones WHERE fecha_creacion < ?',[f]);
    run('DELETE FROM clientes_factura WHERE fecha < ?',[f]);
    run('DELETE FROM registro WHERE fecha < ?',[f]);
    run('DELETE FROM precio_notas');
    POS.prepare('SELECT id,nombre,unidad,catalogo_id FROM productos WHERE COALESCE(fecha_modificacion,\'\') < ?').all([f]).forEach(p=>
      run("UPDATE productos SET precio=0,costo=0,stock=0,stock_minimo=0,precios_unidad='{}',unidad=? WHERE id=?",[UNIDAD_FABRICA[p.nombre]||uni.get(p.catalogo_id)||p.unidad||'unidad',p.id]));
    // los ajustes de la caja vuelven a los de fábrica. El consecutivo solo vuelve a 1 si no quedó ninguna venta (no se repite un número)
    const limpia=!n('SELECT COUNT(*) AS n FROM ventas'),fijas=['catalogo_agregados',...(limpia?[]:['siguiente_numero'])];
    POS.prepare('SELECT clave FROM configuracion').all().forEach(c=>{if(!fijas.includes(c.clave))run('DELETE FROM configuracion WHERE clave=?',[c.clave]);});
    D.forEach(([k,v])=>run('INSERT OR IGNORE INTO configuracion (clave, valor) VALUES (?, ?)',[k,v]));
    ['ventas','venta_items','cajas','fiado_pagos','caja_efectivo','promociones','registro','facturas_electronicas','movimientos_inventario','arqueo_detalle'].forEach(t=>{
      if(!n('SELECT COUNT(*) AS n FROM '+t))try{run('DELETE FROM sqlite_sequence WHERE name=?',[t]);}catch(e){}});   // la primera caja vuelve a ser la 1
    run("INSERT OR REPLACE INTO configuracion (clave, valor) VALUES ('como_nueva', ?)",[at]);
  })();
}
// Lo que este aparato guarda de ventas de prueba, pedidos de La Feria, tiquetes y notas
function limpiarLocal(tienda){
  try{
    const claves=[];
    for(let i=0;i<localStorage.length;i++)claves.push(localStorage.key(i));
    claves.forEach(k=>{if(/^aramo_pos_cotizacion_/.test(k)||/^aramo_pos_venta_/.test(k))localStorage.removeItem(k);});
  }catch(e){}
  ['aramo_pos_feria_'+tienda,CLAVE_LOCAL,'aramo_pos_dia_pend_'+tienda,'pos_notas_precio_'+tienda,'aramo_pos_pend_'+tienda,'aramo_pos_marcar_'+tienda].forEach(k=>LS.del(k));
  pend=new Set();ver=new Map();clearTimeout(tEspera);clearTimeout(tMax);tMax=0;
}
// Publica el resumen de esas fechas (cuando la base ya está en cero salen en cero). Sin tocar la copia local.
async function publicarFechas(fechas){
  if(!ctx||!fechas.length||!paraControl())return false;
  const tienda=ctx.suc(),POS=ctx.POS();
  try{await post(fechas.map(f=>({tienda,fecha:f,datos:calcular(POS,tienda,f),updated_at:new Date().toISOString()})));return true;}
  catch(e){return false;}
}

// ── 4) Ayudas para el cobro ──
// Lo que cuesta lo que hay en el carrito (costo × cantidad): es lo que vale un desecho
function costoCarrito(items){
  if(!ctx)return 0;
  const POS=ctx.POS();let t=0;
  (items||[]).forEach(it=>{
    const id=it.productoId||it.producto_id;if(!id)return;
    try{const p=POS.prepare('SELECT costo FROM productos WHERE id = ?').get([id]);t+=Math.max(0,+(p&&p.costo)||0)*(+it.cantidad||0);}catch(e){}
  });
  return Math.round(t*100)/100;
}
// Los últimos clientes a los que se les fió (para escogerlos de un toque)
function clientesFiado(n){
  if(!ctx)return [];
  try{
    return ctx.POS().prepare(`SELECT cliente_nombre AS n, MAX(fecha) AS f FROM ventas WHERE metodo_pago = 'fiado' AND estado = 'completada' AND TRIM(cliente_nombre) <> ''
      GROUP BY lower(TRIM(cliente_nombre)) ORDER BY f DESC LIMIT ?`).all([n||6]).map(r=>String(r.n).trim());
  }catch(e){return [];}
}
window.posCostoCarrito=items=>costoCarrito(items);
window.posFiadoClientes=()=>clientesFiado(6);
// (2026-11-30) el número del último fiado de ese cliente: al escogerlo de un toque se llena también su número
window.posFiadoTel=nombre=>{
  if(!ctx)return '';
  try{const r=ctx.POS().prepare(`SELECT cliente_tel AS t FROM ventas WHERE metodo_pago = 'fiado' AND lower(TRIM(cliente_nombre)) = lower(TRIM(?)) AND COALESCE(cliente_tel,'') <> '' ORDER BY fecha DESC, id DESC LIMIT 1`).get([String(nombre||'')]);
    const t=String(r&&r.t||'').replace(/\D/g,'').slice(-8);return t.length===8?t.slice(0,4)+'-'+t.slice(4):'';}catch(e){return '';}
};

function iniciar(o){
  ctx=o;
  pend=new Set(LS.get(claveEspera(),[]));
  window.addEventListener('online',()=>{if(pend.size){falloRed=0;enviar();}});
}
return{iniciar,cambio,alIniciar,vaciar,enviar,estado:()=>({pendientes:[...pend],ultimoEnvio,ultimoError,falloRed}),calcular,detalle,partir,firma,departamento,esClienteDesechos,destinosConfig,nombreDestino,hoyCR,fechasConDatos,reiniciarDatos,comoNueva,limpiarLocal,publicarFechas,costoCarrito,clientesFiado,
  get pendientes(){return[...pend];}};
})();
