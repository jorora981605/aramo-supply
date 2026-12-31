/* pos-registro.js — Quién hizo qué, en los DOS POS (dueño, 25 dic 2026: «que todo quede registrado… siempre bien identificado, para cada
   paso, cada uno de los usuarios que son los responsables, para ver si hay algún error quién es el que lo hace»).
   · La tabla `registro` vive en la base del POS de cada tienda: la ven igual la computadora y el celular, y las tiendas no se mezclan.
   · La llena el puente (pos-web.js, hacerYAnotar) después de CADA orden que escribe, venga de donde venga; si la hizo el otro aparato, viaja
     por la fila con el nombre de la persona. Lo que cambia solo (precios del Cierre) queda como «Solo».
   · Ventas, pagos de fiado y cajas no se copian: se leen de sus tablas (ahí ya va el nombre).
   · Aquí viven también las dos ventanas de la caja que usan los dos POS: «falta cerrar la caja» (urgente) y «¿quién queda a cargo?». */
window.PosRegistro=(function(){
'use strict';
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const col=n=>'₡'+Math.round(+n||0).toLocaleString('es-CR');
const corto=n=>String(n||'').replace(/^.*-0*/,'')||String(n||'');
const igual=(a,b)=>String(a||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase()===String(b||'').normalize('NFD').replace(/[̀-ͯ]/g,'').trim().toLowerCase();
const ico=(n,t)=>window.Calma&&window.Calma.icono?window.Calma.icono(n,{t:t||22}):'';
const parse=(s,d)=>{try{const v=JSON.parse(s);return v==null?d:v;}catch(e){return d;}};
const SOLO='Solo (la app)';

// ── 1) Anotar ──
function pon(POS,o){
  POS.prepare('INSERT INTO registro (quien,que,detalle,antes,despues,ap,ref,aut) VALUES (?,?,?,?,?,?,?,?)').run([
    String(o.quien||'Sin nombre').slice(0,60),o.que||'otro',String(o.detalle||'').slice(0,240),String(o.antes==null?'':o.antes).slice(0,60),
    String(o.despues==null?'':o.despues).slice(0,60),o.ap||'',o.ref||'',String(o.aut||'').slice(0,60)]);
}
const una=(POS,sql,a)=>{try{return POS.prepare(sql).get(a)||null;}catch(e){return null;}};
// Cómo estaba antes de hacerlo (para decir «de cuánto a cuánto»)
function foto(POS,c,a){
  if(/^productos:(actualizar|eliminar|ajustar_stock)$/.test(c))return una(POS,'SELECT * FROM productos WHERE id=?',[a[0]]);
  if(/^promociones:(actualizar|eliminar)$/.test(c))return una(POS,'SELECT * FROM promociones WHERE id=?',[a[0]]);
  if(/^cajeros:(actualizar|eliminar|guardarPermisos)$/.test(c))return una(POS,'SELECT id,nombre,rol,estado,desc_max_pct,permisos FROM cajeros WHERE id=?',[a[0]]);
  if(c==='ventas:anular')return una(POS,'SELECT id,numero,total,cliente_nombre FROM ventas WHERE id=?',[a[0]]);
  if(c==='ventas:devolver_item')return una(POS,'SELECT i.nombre,i.cantidad,i.unidad,i.subtotal,v.numero FROM venta_items i JOIN ventas v ON v.id=i.venta_id WHERE i.id=? AND v.id=?',[a[1],a[0]]);
  if(c==='caja:abrir'||c==='caja:relevo')return una(POS,"SELECT id,usuario,encargado,fecha_apertura FROM cajas WHERE estado='abierta' ORDER BY id DESC LIMIT 1",[]);
  if(c==='caja:cerrar')return una(POS,'SELECT id,usuario,encargado,fecha_apertura FROM cajas WHERE id=?',[a[0]]);
  if(c==='facturas:quitar')return una(POS,'SELECT fe.receptor_nombre,v.numero FROM facturas_electronicas fe JOIN ventas v ON v.id=fe.venta_id WHERE fe.id=?',[a[0]]);
  if(c==='fiados:anular_pago')return una(POS,'SELECT * FROM fiado_pagos WHERE id=?',[a[0]]);
  if(c==='efectivo:anular_salida')return una(POS,'SELECT monto,motivo FROM caja_efectivo WHERE id=?',[a[0]]);
  if(c==='inventario:ajustar')return una(POS,'SELECT nombre,stock FROM productos WHERE id=?',[a[0]&&a[0].producto_id]);
  if(c==='config:guardar'){const o={};Object.keys(a[0]||{}).forEach(k=>{const r=una(POS,'SELECT valor FROM configuracion WHERE clave=?',[k]);o[k]=r?String(r.valor):'';});return o;}
  if(c==='ventas:crear'){const o={};(a[0]&&a[0].items||[]).forEach(i=>{if(i.producto_id)o[i.producto_id]=una(POS,'SELECT precio,unidad,precios_unidad FROM productos WHERE id=?',[i.producto_id]);});return o;}
  return null;
}
const AJUSTES={sinpe_numero:'el número de SINPE',sinpe_destinos:'a quién se hace el SINPE',empresa_nombre:'el nombre del negocio',empresa_telefono:'el teléfono del negocio',
  empresa_direccion:'la dirección',empresa_correo:'el correo',empresa_cedula:'la cédula',mostrar_impuesto:'si se ve el impuesto'};
const PROD=[['nombre','nombre'],['unidad','cómo se vende'],['costo','costo',1],['stock','existencias'],['stock_minimo','mínimo'],['tasa_impuesto','impuesto'],['codigo','código de barras'],
  ['categoria_id','categoría'],['codigo_cabys','código CABYS'],['emoji','dibujo'],['descripcion','descripción']];
const diaTxt=f=>{const [y,m,d]=String(f||'').slice(0,10).split('-').map(Number);return y?new Date(y,m-1,d).toLocaleDateString('es-CR',{weekday:'long',day:'numeric',month:'long'}).replace(',',''):'';};
const hoyISO=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return d.getFullYear()+'-'+p(d.getMonth()+1)+'-'+p(d.getDate());};
const aCargoDe=c=>c&&(c.encargado||c.usuario)||'';
// c = la orden, a = lo que llevaba, r = lo que devolvió, f = la foto de antes, q = {quien, ap}
function anotar(POS,c,a,r,f,q){
  if(!r||r.ok===false||r.pendiente)return;
  const p=o=>pon(POS,{quien:q.quien,ap:q.ap,...o}),d=a[1]||{},x=a[0]||{};
  if(c==='productos:actualizar'){
    if(!f)return;const n=una(POS,'SELECT * FROM productos WHERE id=?',[a[0]])||f,nom=n.nombre||f.nombre;
    if(Math.abs((+n.precio||0)-(+f.precio||0))>=.005)p({que:'precio',detalle:(+f.precio>0?'Cambió el precio de ':'Puso el precio de ')+nom,antes:+f.precio>0?col(f.precio):'',despues:col(n.precio),ref:'prod:'+a[0]});
    const u0=parse(f.precios_unidad,{}),u1=parse(n.precios_unidad,{});
    [...new Set([...Object.keys(u0),...Object.keys(u1)])].forEach(k=>{if((+u0[k]||0)!==(+u1[k]||0))p({que:'precio',detalle:`Cambió el precio de ${nom} por ${k}`,antes:+u0[k]>0?col(u0[k]):'',despues:+u1[k]>0?col(u1[k]):'sin precio',ref:'prod:'+a[0]});});
    const cam=PROD.filter(([k])=>String(n[k]==null?'':n[k])!==String(f[k]==null?'':f[k])&&!(typeof n[k]==='number'&&+n[k]===+f[k]));
    if(cam.length===1&&cam[0][0]!=='categoria_id')p({que:'producto',detalle:`Cambió ${cam[0][1]} de ${f.nombre}`,antes:cam[0][2]?col(f[cam[0][0]]):f[cam[0][0]],despues:cam[0][2]?col(n[cam[0][0]]):n[cam[0][0]],ref:'prod:'+a[0]});
    else if(cam.length)p({que:'producto',detalle:`Cambió ${nom}: ${cam.map(k=>k[1]).join(', ')}`,ref:'prod:'+a[0]});
  }
  else if(c==='productos:crear')p({que:'producto',detalle:'Agregó el producto '+(x.nombre||''),despues:+x.precio>0?col(x.precio):'',ref:'prod:'+(r.id||'')});
  else if(c==='productos:crear_lote')p({que:'producto',detalle:`Agregó ${(x.length||0)} productos de una lista`});
  else if(c==='productos:eliminar')p({que:'producto',detalle:'Quitó el producto '+(f&&f.nombre||''),ref:'prod:'+a[0]});
  else if(c==='productos:ajustar_stock')p({que:'producto',detalle:'Cambió las existencias de '+(f&&f.nombre||''),antes:f&&f.stock,despues:r.stock,ref:'prod:'+a[0]});
  else if(c==='inventario:ajustar')p({que:'producto',detalle:'Corrigió las existencias de '+(f&&f.nombre||'')+(x.motivo?' · '+x.motivo:''),antes:r.stock_anterior,despues:r.stock_nuevo});
  else if(c==='inventario:entrada')p({que:'producto',detalle:`Anotó mercadería que entró: ${(x.items||[]).length} ${(x.items||[]).length===1?'producto':'productos'}${x.proveedor?' de '+x.proveedor:''}`});
  else if(c==='promociones:crear')p({que:'promo',detalle:'Puso la promoción '+(x.nombre||'')});
  else if(c==='promociones:actualizar'){const n=una(POS,'SELECT * FROM promociones WHERE id=?',[a[0]])||{};p({que:'promo',detalle:(f&&n&&(+f.activo!==+n.activo)?(+n.activo?'Prendió':'Apagó'):'Cambió')+' la promoción '+(n.nombre||f&&f.nombre||'')});}
  else if(c==='promociones:eliminar')p({que:'promo',detalle:'Quitó la promoción '+(f&&f.nombre||'')});
  else if(c==='caja:abrir'){
    if(f&&f.id!==r.id)p({que:'caja',detalle:`Abrió otra caja sin cerrar la de ${aCargoDe(f)} del ${diaTxt(f.fecha_apertura)}`,ref:'caja:'+f.id+':sola'});
    p({que:'caja',detalle:`Abrió la caja con ${col(r.monto_apertura)} de sencillo`,ref:'caja:'+r.id+':abrir'});
    try{POS.prepare("DELETE FROM registro WHERE fecha < datetime('now','localtime','-400 days')").run();}catch(e){}
  }
  else if(c==='caja:relevo')p({que:'caja',detalle:`Recibió la caja de ${r.de||''}: debía haber ${col(r.debe)} en el cajón`,ref:'caja:'+r.id+':relevo'});
  else if(c==='caja:cerrar'){
    try{POS.prepare('UPDATE cajas SET cerro=? WHERE id=?').run([String(q.quien||'').slice(0,60),a[0]]);}catch(e){}
    const dif=Math.round(+r.diferencia||0),de=aCargoDe(f||r),tarde=String(r.fecha_apertura||'').slice(0,10)<String(r.fecha_cierre||'').slice(0,10);
    p({que:'caja',detalle:`Cerró la caja${tarde?` que ${de} dejó abierta el ${diaTxt(r.fecha_apertura)}`:igual(de,q.quien)?'':' de '+de}: contó ${col(r.monto_cierre_real)}, ${dif?(dif<0?'faltaron ':'sobraron ')+col(Math.abs(dif)):'cuadró exacto'}`,ref:'caja:'+a[0]+':cerrar'});
  }
  else if(c==='ventas:crear'){
    if(x.fe&&r.fe&&!r.repetida)p({que:'venta',detalle:`Pidió la factura electrónica de ${r.fe.receptor_nombre} (factura ${corto(r.numero)})`,ref:'venta:'+r.id+':fe'});
    if(r.repetida||x.origen_id||x.metodo_pago==='desecho'||/La Feria|Pedido web/.test(x.notas||''))return;
    (x.items||[]).forEach(i=>{
      const o=f&&i.producto_id&&f[i.producto_id];if(!o||i.promocion_id)return;
      const pu=parse(o.precios_unidad,{}),base=i.unidad===o.unidad?+o.precio:+pu[i.unidad]||0,q0=+i.cantidad||0;if(!(base>0)||!(q0>0))return;
      const debia=base*q0,fue=+i.subtotal||0;if(Math.abs(debia-fue)<=Math.max(10,debia*.005))return;
      p({que:'venta',detalle:`Vendió ${i.nombre} a otro precio (factura ${corto(r.numero)})`,antes:col(base),despues:col(fue/q0),ref:'venta:'+r.id+':precio'});
    });
  }
  else if(c==='facturas:pedir'){if(!r.error)p({que:'venta',detalle:`Pidió la factura electrónica de ${d.nombre||r.receptor_nombre||''} (factura ${corto((una(POS,'SELECT numero FROM ventas WHERE id=?',[a[0]])||{}).numero)})`,ref:'venta:'+a[0]+':fe'});}
  else if(c==='facturas:marcar'){const n=corto((una(POS,'SELECT v.numero FROM facturas_electronicas fe JOIN ventas v ON v.id=fe.venta_id WHERE fe.id=?',[a[0]])||{}).numero);p({que:'venta',detalle:a[1]==='enviada'?`Hizo en Hacienda la factura electrónica de la factura ${n}`:a[1]==='anulada'?`Hizo la nota de crédito de la factura ${n}`:`Marcó sin hacer la factura electrónica de la factura ${n}`,ref:'fe:'+a[0]});}
  else if(c==='facturas:quitar'){if(!r.error)p({que:'venta',detalle:`Quitó la factura electrónica de ${f&&f.receptor_nombre||'una venta'}${f&&f.numero?' (factura '+corto(f.numero)+')':''}`});}
  else if(c==='ventas:anular')p({que:'venta',detalle:`Anuló la factura ${corto(f&&f.numero)} de ${col(f&&f.total)}${d.motivo?' · '+d.motivo:''}`,aut:d.cajeroNombre||'',ref:'venta:'+a[0]+':anular'});
  else if(c==='ventas:devolver_item')p({que:'venta',detalle:`Devolvió ${f&&f.nombre||'un producto'} de ${col(f&&f.subtotal)} (factura ${corto(f&&f.numero)})`,aut:a[2]&&a[2].autorizo||'',ref:'venta:'+a[0]+':devolver'});
  else if(c==='fiados:anular_pago')p({que:'fiado',detalle:`Anuló un pago de fiado de ${f&&f.cliente||''}: ${col(f&&f.monto)}${d.motivo?' · '+d.motivo:''}`,aut:d.quien||''});
  else if(c==='efectivo:salida')p({que:'caja',detalle:`Anotó una salida de efectivo de ${col(r.monto)} · ${{gasto:'gasto',guardado:'se guardó o entregó plata',cliente:'devolución a un cliente',otro:'otro'}[r.tipo]||r.tipo} · ${r.motivo}`,ref:'efectivo:'+r.id});
  else if(c==='efectivo:anular_salida')p({que:'caja',detalle:`Anuló una salida de efectivo de ${col(f&&f.monto)}${f&&f.motivo?' · '+f.motivo:''}`,aut:a[1]&&a[1].autorizo||'',ref:'efectivo:'+a[0]+':anular'});
  else if(c==='config:guardar'){const k=Object.keys(x).filter(k=>f&&String(x[k])!==f[k]);if(k.length)p({que:'ajuste',detalle:'Cambió '+[...new Set(k.map(y=>AJUSTES[y]||'un ajuste del POS'))].join(', ')});}
  else if(c==='cajeros:crear')p({que:'persona',detalle:'Agregó a '+(x.nombre||'')+(x.rol==='administrador'?' como administrador':'')});
  else if(c==='cajeros:actualizar')p({que:'persona',detalle:'Cambió los datos de '+(f&&f.nombre||d.nombre||'')+(d.pin?' (PIN nuevo)':'')});
  else if(c==='cajeros:guardarPermisos')p({que:'persona',detalle:'Cambió los permisos de '+(f&&f.nombre||'')});
  else if(c==='cajeros:eliminar')p({que:'persona',detalle:'Quitó a '+(f&&f.nombre||'')});
  else if(c==='registro:nota')p({que:x.que||'otro',detalle:x.detalle||'',ref:x.ref||''});
}
// Una caja de otro día sin cerrar: queda anotada UNA vez por día, a nombre de quien la tenía a cargo
function sinCerrar(POS,v){
  if(!v||!v.id)return false;const ref='caja:'+v.id+':sincerrar:'+hoyISO();
  if(una(POS,'SELECT id FROM registro WHERE ref=?',[ref]))return false;
  pon(POS,{quien:v.usuario,que:'caja',detalle:`No cerró la caja del ${diaTxt(v.fecha)}`,ref});return true;
}

// ── 2) Leer un día ──
const COMO={efectivo:'efectivo',tarjeta:'tarjeta',sinpe:'SINPE',mixto:'en dos partes',fiado:'fiado',link:'tarjeta'};
const aLocal=iso=>{const s=String(iso||'');if(!/T.*Z$/.test(s))return s;const d=new Date(s),p=n=>String(n).padStart(2,'0');return isNaN(d)?s:`${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}:${p(d.getSeconds())}`;};
function delDia(POS,dia){
  const q=(s,a)=>{try{return POS.prepare(s).all(a);}catch(e){return[];}};
  const L=q('SELECT * FROM registro WHERE substr(fecha,1,10)=?',[dia]).map(r=>({...r})),ya=new Set(L.map(r=>r.ref));
  q(`SELECT v.id,v.numero,v.fecha,v.total,v.metodo_pago,v.estado,v.descuento_total,v.cliente_nombre,v.origen_id,v.anulado_por,v.anulado_fecha,v.anulado_motivo,COALESCE(NULLIF(v.vendedor,''),c.usuario,'') AS quien
     FROM ventas v LEFT JOIN cajas c ON c.id=v.caja_id WHERE substr(v.fecha,1,10)=? OR substr(v.anulado_fecha,1,10)>=?`,[dia,dia]).forEach(v=>{
    if(String(v.fecha).slice(0,10)===dia){const des=v.metodo_pago==='desecho';
      L.push({fecha:v.fecha,quien:v.quien,que:'venta',monto:v.estado==='completada'&&!des?+v.total||0:0,vende:!des&&v.estado==='completada'?1:0,
        detalle:des?`Anotó un desecho de ${col(v.total)}`:`Vendió ${col(v.total)} · ${COMO[v.metodo_pago]||v.metodo_pago}${v.cliente_nombre?' · '+v.cliente_nombre:''}${+v.descuento_total>0?` · con ${col(v.descuento_total)} de descuento`:''}${v.origen_id?' · pedido de La Feria':''} · factura ${corto(v.numero)}${v.estado==='anulada'?' · después se anuló':''}`});}
    const an=aLocal(v.anulado_fecha);
    if(v.estado==='anulada'&&an.slice(0,10)===dia&&!ya.has('venta:'+v.id+':anular'))L.push({fecha:an,quien:v.anulado_por||'',que:'venta',detalle:`Anuló la factura ${corto(v.numero)} de ${col(v.total)}${v.anulado_motivo?' · '+v.anulado_motivo:''}`});
  });
  q('SELECT * FROM fiado_pagos WHERE substr(fecha,1,10)=?',[dia]).forEach(p=>L.push({fecha:p.fecha,quien:p.usuario||'',que:'fiado',detalle:`Recibió ${col(p.monto)} de ${p.cliente} por su fiado · ${COMO[p.metodo]||p.metodo}${p.estado!=='ok'?' · después se anuló':''}`}));
  // cajas de antes de este registro
  q('SELECT * FROM cajas WHERE substr(fecha_apertura,1,10)=? OR substr(fecha_cierre,1,10)=?',[dia,dia]).forEach(c=>{
    if(String(c.fecha_apertura).slice(0,10)===dia&&!ya.has('caja:'+c.id+':abrir'))L.push({fecha:c.fecha_apertura,quien:c.usuario,que:'caja',detalle:`Abrió la caja con ${col(c.monto_apertura)} de sencillo`});
    if(c.estado==='cerrada'&&String(c.fecha_cierre).slice(0,10)===dia&&!ya.has('caja:'+c.id+':cerrar'))L.push({fecha:c.fecha_cierre,quien:c.cerro||'',que:'caja',detalle:`Se cerró la caja de ${aCargoDe(c)}: había ${col(c.monto_cierre_real)}`});
  });
  L.forEach((r,i)=>{r.n=i;if(!r.quien)r.quien='Sin nombre';});
  return L.sort((x,y)=>String(y.fecha).localeCompare(String(x.fecha))||y.n-x.n);   // en el mismo segundo, lo último primero
}

// ── 3) La ventana «Quién hizo qué» ──
let ctx=null;const V={dia:'',quien:'',que:'',mas:80,vuelve:null};
const TIPOS=[['','Todo'],['venta','Ventas'],['precio','Precios'],['caja','Caja'],['otros','Lo demás']];
const esTipo=(r,t)=>!t||(t==='otros'?!['venta','precio','caja'].includes(r.que):r.que===t);
const hora=f=>{const m=String(f||'').match(/[ T](\d\d):(\d\d)/);if(!m)return '';let h=+m[1];const s=h<12?'a. m.':'p. m.';h=h%12||12;return h+':'+m[2]+' '+s;};
function ventana(){
  let v=document.getElementById('prVentana');if(v)return v;
  v=document.createElement('div');v.id='prVentana';v.className='pr';v.hidden=true;document.body.appendChild(v);
  v.addEventListener('click',e=>{
    if(e.target===v)return cerrar();const b=e.target.closest('[data-pr]');if(!b)return;const k=b.dataset.pr,x=b.dataset.v||'';
    if(k==='cerrar')return cerrar();if(k==='dia'){V.dia=x;V.mas=80;}if(k==='quien')V.quien=V.quien===x?'':x;if(k==='que'){V.que=x;V.mas=80;}if(k==='mas')V.mas+=120;
    pintar();
  });
  v.addEventListener('change',e=>{if(e.target.id==='prDia'&&e.target.value){V.dia=e.target.value;V.mas=80;pintar();}});
  v.addEventListener('keydown',e=>{e.stopPropagation();if(e.key==='Escape')cerrar();});
  return v;
}
function pintar(){
  const v=ventana(),POS=ctx&&ctx.POS();if(!POS)return;
  const hoy=hoyISO(),d0=new Date();d0.setDate(d0.getDate()-1);const p2=n=>String(n).padStart(2,'0'),ayer=d0.getFullYear()+'-'+p2(d0.getMonth()+1)+'-'+p2(d0.getDate());
  const T=delDia(POS,V.dia),G=new Map();
  T.forEach(r=>{const g=G.get(r.quien)||G.set(r.quien,{n:r.quien,c:0,v:0,m:0,p:0}).get(r.quien);g.c++;if(r.vende){g.v++;g.m+=r.monto;}if(r.que==='precio')g.p++;});
  if(V.quien&&!G.has(V.quien))V.quien='';
  const L=T.filter(r=>(!V.quien||r.quien===V.quien)&&esTipo(r,V.que)),ver=L.slice(0,V.mas);
  const f=v.querySelector('.pr-l'),alto=f?f.scrollTop:0;
  v.innerHTML=`<div class="pr-c" role="dialog" aria-modal="true" aria-labelledby="prT">
    <div class="pr-cab"><div><h2 id="prT">Quién hizo qué</h2><small>${esc(ctx.tienda())} · ${V.dia===hoy?'hoy':V.dia===ayer?'ayer':esc(diaTxt(V.dia))}</small></div><button type="button" class="pr-x" data-pr="cerrar" aria-label="Cerrar">${ico('cerrar',22)||'✕'}</button></div>
    <div class="pr-fila"><button type="button" class="pr-b${V.dia===hoy?' on':''}" data-pr="dia" data-v="${hoy}">Hoy</button><button type="button" class="pr-b${V.dia===ayer?' on':''}" data-pr="dia" data-v="${ayer}">Ayer</button><label class="pr-f${V.dia!==hoy&&V.dia!==ayer?' on':''}"><span>Otro día</span><input id="prDia" type="date" max="${hoy}" value="${V.dia}"></label></div>
    ${G.size?`<div class="pr-gente">${[...G.values()].sort((a,b)=>(a.n===SOLO)-(b.n===SOLO)||b.c-a.c).map(g=>`<button type="button" class="pr-p${V.quien===g.n?' on':''}" data-pr="quien" data-v="${esc(g.n)}" aria-pressed="${V.quien===g.n}"><i>${esc((g.n[0]||'?').toUpperCase())}</i><span><b>${esc(g.n)}</b><small>${g.v?`${g.v} ${g.v===1?'venta':'ventas'} · ${col(g.m)}`:`${g.c} ${g.c===1?'cosa':'cosas'}`}${g.p?` · ${g.p} ${g.p===1?'precio':'precios'}`:''}</small></span></button>`).join('')}</div>`:''}
    <div class="pr-fila pr-tipos" role="group" aria-label="Qué ver">${TIPOS.map(([k,n])=>`<button type="button" class="pr-b${V.que===k?' on':''}" data-pr="que" data-v="${k}">${n}</button>`).join('')}</div>
    ${ver.length?`<ul class="pr-l">${ver.map(r=>`<li class="pr-${esc(r.que)}"><time>${hora(r.fecha)}</time><div><b>${esc(r.quien)}</b><p>${esc(r.detalle)}${r.antes!==''&&r.antes!=null||r.despues!==''&&r.despues!=null?`<em>${r.antes!==''&&r.antes!=null?esc(r.antes)+' → ':''}${esc(r.despues)}</em>`:''}</p>${r.aut?`<small>Autorizó ${esc(r.aut)}</small>`:''}${r.ap?`<small>${esc(r.ap)}</small>`:''}</div></li>`).join('')}${L.length>ver.length?`<li class="pr-mas"><button type="button" class="pr-b" data-pr="mas">Ver más (${L.length-ver.length})</button></li>`:''}</ul>`:'<p class="pr-vacio">No hay nada anotado.</p>'}
  </div>`;
  const n=v.querySelector('.pr-l');if(n)n.scrollTop=alto;
}
function abrir(o){V.dia=hoyISO();V.quien=o&&o.quien||'';V.que=o&&o.que||'';V.mas=80;V.vuelve=document.activeElement;pintar();const v=ventana();v.hidden=false;const b=v.querySelector('.pr-x');if(b)b.focus();}
function cerrar(){const v=document.getElementById('prVentana');if(v)v.hidden=true;try{V.vuelve&&V.vuelve.focus&&V.vuelve.focus();}catch(e){}}
window.addEventListener('pos-base-nueva',()=>{const v=document.getElementById('prVentana');if(v&&!v.hidden)pintar();});

// ── 4) Las dos ventanas de la caja (las usan la computadora y el celular) ──
// Tapan toda la pantalla: son cosas que hay que resolver antes de vender.
function tapa(id,cls,html,botones){
  let t=document.getElementById(id);
  if(!t){t=document.createElement('div');t.id=id;t.setAttribute('role','alertdialog');t.setAttribute('aria-modal','true');t.setAttribute('aria-labelledby',id+'T');
    t.addEventListener('click',e=>{const b=e.target.closest('[data-pu]');if(b&&!b.disabled&&t.__b[b.dataset.pu]){b.disabled=true;Promise.resolve(t.__b[b.dataset.pu]()).catch(()=>{}).then(()=>{b.disabled=false;});}});
    t.addEventListener('keydown',e=>{e.stopPropagation();if(e.key!=='Tab')return;const b=[...t.querySelectorAll('button')],i=b.indexOf(document.activeElement);if(!b.length)return;e.preventDefault();b[(i+(e.shiftKey?-1:1)+b.length)%b.length].focus();});}
  t.className='pu '+cls;t.__b=botones;
  if(t.__h!==html){t.__h=html;t.innerHTML=html;}
  if(!t.isConnected){document.body.appendChild(t);const b=t.querySelector('.pu-c');if(b)b.focus();}   // el foco va a la tarjeta y no al botón: el Enter del lector de códigos no puede aceptar solo
  return t;
}
const quitar=id=>{const t=document.getElementById(id);if(t)t.remove();};
// «URGENTE: falta cerrar la caja», con el nombre de quien no la cerró. La caja NUNCA se cierra sola: la plata la cuenta una persona.
const ESPERA=10*60000,luegoK=v=>'pos_urge_luego_'+v.id;
const pospuesta=v=>{try{return +sessionStorage.getItem(luegoK(v))>Date.now();}catch(e){return false;}};
function urgente(v,o){
  if(!v){quitar('puUrge');return false;}
  const yo=o.yo||'',mia=igual(v.usuario,yo),nom=esc(v.usuario||'Alguien');
  tapa('puUrge','pu-urge',`<div class="pu-c" tabindex="-1"><i class="pu-i">${ico('alerta',40)}</i><strong class="pu-s">Urgente</strong><h2 id="puUrgeT">Falta cerrar la caja</h2>
    <p class="pu-n">${mia?`<b>${nom}</b>, no cerraste la caja del <b>${esc(diaTxt(v.fecha))}</b>`:`<b>${nom}</b> no cerró la caja del <b>${esc(diaTxt(v.fecha))}</b>`}${v.dias>1?` (hace ${v.dias} días)`:' (ayer)'}.</p>
    <p class="pu-t">Contá la plata del cajón y cerrala. Después se abre la de hoy${yo?` a nombre de ${esc(yo)}`:''}.</p>
    <button type="button" class="pu-b prim" data-pu="si">Contar la plata y cerrarla</button><button type="button" class="pu-b" data-pu="no">Hay un cliente esperando: en 10 minutos</button></div>`,
    {si:()=>{quitar('puUrge');return o.cerrar();},no:async()=>{try{sessionStorage.setItem(luegoK(v),String(Date.now()+ESPERA));}catch(e){}quitar('puUrge');if(o.luego)o.luego();
      try{await window.POSWEB.invoke('registro:nota',{que:'caja',detalle:`Dejó para 10 minutos después el cierre de la caja de ${v.usuario||''} del ${diaTxt(v.fecha)}`});}catch(e){}}});
  return true;
}
// La caja la tiene otra persona: se escoge, una sola vez, quién responde por ella. Las ventas siempre quedan a nombre de quien entró.
function relevo(o){
  if(!o){quitar('puRelevo');return false;}
  const de=esc(o.de),yo=esc(o.yo);
  tapa('puRelevo','pu-relevo',`<div class="pu-c" tabindex="-1"><i class="pu-i">${ico('caja',36)}</i><h2 id="puRelevoT">¿Quién queda a cargo de la caja?</h2>
    <p class="pu-n">La tiene <b>${de}</b>${o.desde?` (se abrió ${esc(o.desde)})`:''}. Vos entraste como <b>${yo}</b>.</p>
    <button type="button" class="pu-b prim" data-pu="yo"><b>${yo} queda a cargo</b><small>De la caja y de las ventas, desde ahora${o.debe!=null?`. Debe haber ${col(o.debe)} en el cajón`:''}</small></button>
    <button type="button" class="pu-b" data-pu="el"><b>${de} sigue a cargo de la caja</b><small>${yo} solo vende: sus ventas quedan a su nombre</small></button>
    ${o.cerrar?`<button type="button" class="pu-b" data-pu="cerrar"><b>Cerrar la caja de ${de}</b><small>Se cuenta la plata y se abre una nueva a nombre de ${yo}</small></button>`:''}</div>`,
    {yo:async()=>{await o.tomar();quitar('puRelevo');},el:()=>{quitar('puRelevo');return o.seguir();},cerrar:()=>{quitar('puRelevo');return o.cerrar();}});
  return true;
}
// «¿Es la misma persona la de la caja y la que vende?», para el letrero de los dos POS
function cargoHtml(k){
  if(!k)return '';const l=n=>`<i>${esc((n[0]||'?').toUpperCase())}</i>`;
  if(!k.caja)return `<span class="pc-p">${l(k.vende)}<span><small>A cargo de las ventas</small><b>${esc(k.vende)}</b></span></span>`;
  return k.misma?`<span class="pc-p">${l(k.caja)}<span><small>A cargo de la caja y de las ventas</small><b>${esc(k.caja)}</b></span></span>`
    :`<span class="pc-p">${l(k.vende)}<span><small>A cargo de las ventas</small><b>${esc(k.vende)}</b></span></span><span class="pc-p otra">${l(k.caja)}<span><small>A cargo de la caja</small><b>${esc(k.caja)}</b></span></span>`;
}
return{foto,anotar,pon,sinCerrar,delDia,abrir,cerrar,urgente,pospuesta,relevo,cargoHtml,igual,col,SOLO,iniciar:o=>{ctx=o;}};
})();
