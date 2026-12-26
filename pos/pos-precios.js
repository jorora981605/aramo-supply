/* pos-precios.js — el costo del Cierre de compras actualiza solo los precios de este ARAMO POS (2026-11-26).
   La regla es la misma en todo ARAMO (la fórmula vive en catalogo-aramo.js: ARAMO_CAT.precioMeta):
     precio meta = costo + 40 %, redondeado hacia arriba a ₡25.
   · De dónde sale el costo: la tabla `precios` de la nube (proveedor, producto_id, precio, updated_at), que llena el
     Cierre de compras. Se lee SOLO con GET. El nombre de cada producto sale de los proveedores de Inventario
     (app_config.custom_providers y supplier-base.js) y se une con el POS por catalogo_id (ARAMO_CAT.idDe).
   · Cuándo se aplica: cuando el costo de Inventario es distinto del `costo` que tiene el POS. Si alguien cambia el
     precio a mano y el costo no cambió, no se toca.
       – el precio queda por debajo de la meta → sube solo a la meta y queda una nota («Subió solo»);
       – la meta es más del doble del precio de hoy → no se toca: nota «Revisar» con botón «Subir a ₡X»;
       – el costo bajó y el precio está por encima de la meta → NUNCA baja solo: nota con el botón «Bajar a ₡X».
     Siempre se actualiza el `costo` del POS. Si un producto tiene varios proveedores, vale el costo más nuevo.
   · Cada local (Moravia / Los Ángeles) lo aplica a SUS precios con SU base; una tienda no toca a la otra.
   · Las notas quedan en la base del POS (tabla precio_notas): así salen IGUAL en la computadora y en el celular (dueño, 25 dic 2026).
     Se responden desde cualquiera de los dos («Precio nuevo», subir, bajar o «Entendido»); si es el que no tiene la caja, va por la fila.
   · Todo cambio de precio queda en «Quién hizo qué» (pos-registro.js): el que hace una persona, con su nombre; el que hace el Cierre, como «Solo». */
window.PosPrecios=(function(){
'use strict';
const SALTO_MAX=2;               // si la meta es más del doble del precio de hoy, no se sube sola: se pide revisar
const CADA=5*60000, MIN_ENTRE=60000;
const C=()=>window.ARAMO_CAT;
const norm=s=>String(s==null?'':s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'').trim();
const dinero=n=>'₡'+Math.round(+n||0).toLocaleString('es-CR');   // como en el resto del POS
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ALIAS_U={unidades:'unidad',cajas:'caja',bolsas:'caja',paquetes:'caja',rollos:'unidad',atados:'unidad',racimos:'unidad',litros:'unidad',gramos:'kg'};
const unidadInv=u=>{const x=String(u||'').trim().toLowerCase();return(x==='kg'||x==='unidad'||x==='caja')?x:(ALIAS_U[x]||'kg');}; // igual que normUnit de Inventario

// ── 1) De la nube a "costo por producto de ARAMO" ──
// Los productos vivos de un proveedor: igual que Inventario (lo que el proveedor tiene en la nube; si no está ahí, la base de fábrica).
function listaDe(prov,cp,base){
  const d=cp&&cp[prov];
  if(d){
    if(d.deleted)return[];
    const borr=(cp.Otros&&cp.Otros.borrados)||{},q=d.quitados||{};
    return[...(d.products||[]),...(d.masterProducts||[])].filter(p=>{
      const n=norm(p&&p.name);if(!n)return false;
      const a=+p.agregado||0,t=q[n];if(t&&!(a>t))return false;
      const b=borr[n];return !(b&&a<=b);
    });
  }
  const b=base&&base[prov];return b?(b.products||[]):[];
}
// filas = precios de la nube; devuelve {porId: Map(catalogo_id → [{costo,u,t,prov,pid,nombre}]), sinNombre:[...]}
function unir(filas,cp,base){
  const cat=C(),porId=new Map(),sinNombre=[],listas={};
  (filas||[]).forEach(f=>{
    const costo=+f.precio;if(!(costo>0)||!f.proveedor)return;
    const L=listas[f.proveedor]||(listas[f.proveedor]=new Map(listaDe(f.proveedor,cp,base).map(p=>[p.id,p])));
    const p=L.get(f.producto_id);
    if(!p||!p.name||cat.fuera(p.name)){sinNombre.push({prov:f.proveedor,pid:f.producto_id,costo});return;}
    const id=cat.idDe(p.name),x={costo,u:unidadInv(p.unit),t:Date.parse(f.updated_at)||0,prov:f.proveedor,pid:f.producto_id,nombre:p.name};
    (porId.get(id)||porId.set(id,[]).get(id)).push(x);
  });
  return{porId,sinNombre};
}
// El costo que vale para un producto del POS: el de la unidad que se vende (kilo ↔ kilo, unidad ↔ unidad) y, entre varios, el más nuevo.
function costoPara(lista,unidadPos){
  const kg=unidadPos==='kg';
  const ok=(lista||[]).filter(x=>x.u==='kg'?kg:x.u==='unidad'?!kg:false);
  if(!ok.length)return null;
  return ok.reduce((a,b)=>(b.t>a.t||(b.t===a.t&&b.costo<a.costo))?b:a);
}

// ── 2) La regla ──
// Qué hacer con un producto cuyo costo cambió. Devuelve {precio, nota|null}
function decidir(p,costoNuevo,margen){
  const cat=C(),precio=+p.precio||0,costoAntes=+p.costo||0,meta=cat.precioMeta(costoNuevo,margen);
  if(!(precio>0)||!meta)return{precio,meta,nota:null};            // sin precio todavía: se pone la primera vez que se vende
  if(precio<meta){
    if(meta>precio*SALTO_MAX)return{precio,meta,nota:{tipo:'revisar',antes:precio,sugerido:meta}};
    return{precio:meta,meta,nota:{tipo:'subio',antes:precio,ahora:meta}};
  }
  if(costoAntes>0&&costoNuevo<costoAntes&&precio>meta)return{precio,meta,nota:{tipo:'bajo',antes:precio,sugerido:meta}};
  return{precio,meta,nota:null};
}
// Aplica la regla a todos los productos activos del POS. `notas` (arreglo) se actualiza.
function aplicar(POS,porId,opc){
  opc=opc||{};const notas=opc.notas||[],margen=opc.margen;
  const res={cambiaron:0,costos:0,subio:0,bajo:0,revisar:0,sinUnidad:0,sinPOS:0};
  const prods=POS.prepare("SELECT id,nombre,precio,costo,unidad,catalogo_id FROM productos WHERE activo = 1 AND catalogo_id IS NOT NULL AND catalogo_id <> ''").all();
  const vistos=new Set();
  prods.forEach(p=>{
    const lista=porId.get(p.catalogo_id);if(!lista)return;
    vistos.add(p.catalogo_id);
    const c=costoPara(lista,p.unidad);if(!c){res.sinUnidad++;return;}
    if(Math.abs(c.costo-(+p.costo||0))<0.005)return;               // el costo no cambió: no se toca nada (ni un precio puesto a mano)
    const d=decidir(p,c.costo,margen);
    POS.prepare("UPDATE productos SET costo = ?, precio = ?, fecha_modificacion = datetime('now','localtime') WHERE id = ?").run([c.costo,d.precio,p.id]);
    if(d.precio!==(+p.precio||0))registrar(POS,'','Subió el precio de '+p.nombre+' por el costo del Cierre de compras',p.precio,d.precio,p.id);
    res.costos++;
    if(d.nota){
      const prev=notas.findIndex(n=>n.pid===p.id);
      const n={pid:p.id,cid:p.catalogo_id,nombre:p.nombre,costo:c.costo,t:new Date().toISOString(),...d.nota};
      if(prev>=0)notas.splice(prev,1);notas.push(n);res[n.tipo]++;
    }
    if(d.precio!==(+p.precio||0))res.cambiaron++;
  });
  porId.forEach((_,id)=>{if(!vistos.has(id))res.sinPOS++;});
  return res;
}

// ── 3) Notas (tabla precio_notas de la base del POS) ──
const LS={get(k,d){try{const v=JSON.parse(localStorage.getItem(k));return v==null?d:v;}catch(e){return d;}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}}};
let ctx=null,cargando=false,ultima=0,timer=0,diag=null;
const claveNotas=()=>'pos_notas_precio_'+ctx.suc();   // donde vivían antes (en un solo aparato): se pasan a la base una vez
const puedo=()=>!!(ctx&&ctx.puede());
function leerNotas(){
  const POS=ctx&&ctx.POS();if(!POS)return[];
  try{return POS.prepare('SELECT datos FROM precio_notas').all().map(r=>{try{return JSON.parse(r.datos);}catch(e){return null;}}).filter(n=>n&&n.pid);}catch(e){return[];}
}
function guardarNotas(L){
  const POS=ctx&&ctx.POS();if(!POS)return;
  L=L.slice(-200);const antes=JSON.stringify(leerNotas());if(antes===JSON.stringify(L))return;
  POS.transaction(()=>{POS.prepare('DELETE FROM precio_notas').run();L.forEach(n=>POS.prepare('INSERT OR REPLACE INTO precio_notas (pid,datos) VALUES (?,?)').run([n.pid,JSON.stringify(n)]));})();
}
function pasarNotasViejas(){
  const L=LS.get(claveNotas(),null);if(!L||!puedo())return;
  try{const ya=new Set(leerNotas().map(n=>n.pid));guardarNotas(leerNotas().concat(L.filter(n=>n&&n.pid&&!ya.has(n.pid))));localStorage.removeItem(claveNotas());}catch(e){}
}
function registrar(POS,quien,detalle,antes,despues,pid,ap){
  const R=window.PosRegistro;if(!R)return;
  try{R.pon(POS,{quien:quien||R.SOLO,que:'precio',detalle,antes:+antes>0?dinero(antes):'',despues:dinero(despues),ref:'prod:'+pid,ap:ap||''});}catch(e){}
}
// Solo se muestran las que siguen valiendo: si ya cambiaron el precio a mano, la nota sobra
function vigentes(){
  const POS=ctx&&ctx.POS();if(!POS)return[];
  const dia=14*864e5,out=[],todas=leerNotas().filter(n=>!(YA.get(n.pid)>=Date.parse(n.t)));
  todas.forEach(n=>{
    let p=null;try{p=POS.prepare('SELECT id,nombre,precio,activo FROM productos WHERE id = ?').get([n.pid]);}catch(e){}
    if(!p||!p.activo)return;
    const pr=+p.precio||0;
    if(n.tipo==='bajo'&&!(pr>n.sugerido))return;
    if(n.tipo==='revisar'&&!(pr<n.sugerido))return;
    if((n.tipo==='subio'||n.tipo==='inventario')&&(Date.now()-Date.parse(n.t)>dia||Math.abs(pr-(+n.ahora||0))>=0.005))return;   // ya le pusieron otro
    out.push({...n,hoy:pr,nombre:p.nombre||n.nombre});
  });
  if(out.length!==todas.length&&puedo())guardarNotas(out.map(({hoy,...r})=>r));
  return out;
}
// Lo que se respondió en este aparato mientras vuelve la copia nueva de la caja (no se ve dos veces)
const YA=new Map();
// Responder (lo hace siempre la caja, venga de donde venga): d = {pids:[…]} o {pid, precio}. Devuelve {ok}
function aplicarRespuesta(POS,d,quien,ap){
  d=d||{};
  if(d.pid&&+d.precio>0){
    const p=POS.prepare('SELECT id,nombre,precio FROM productos WHERE id = ?').get([d.pid]);if(!p)return{ok:false,error:'Ese producto ya no está.'};
    const v=Math.round(+d.precio*100)/100;
    POS.prepare("UPDATE productos SET precio = ?, fecha_modificacion = datetime('now','localtime') WHERE id = ?").run([v,p.id]);
    if(Math.abs(v-(+p.precio||0))>=0.005)registrar(POS,quien||'Sin nombre','Cambió el precio de '+p.nombre,p.precio,v,p.id,ap);
    POS.prepare('DELETE FROM precio_notas WHERE pid = ?').run([p.id]);
    return{ok:true,nombre:p.nombre,precio:v};
  }
  const pids=(Array.isArray(d.pids)?d.pids:[]).map(Number).filter(Boolean);if(!pids.length)return{ok:false};
  const noms=pids.map(i=>{const p=POS.prepare('SELECT nombre FROM productos WHERE id = ?').get([i]);POS.prepare('DELETE FROM precio_notas WHERE pid = ?').run([i]);return p&&p.nombre;}).filter(Boolean);
  if(window.PosRegistro)try{window.PosRegistro.pon(POS,{quien:quien||'Sin nombre',que:'precio',ap:ap||'',detalle:'Vio y dejó como está: '+(noms.length>4?noms.slice(0,3).join(', ')+' y '+(noms.length-3)+' más':noms.join(', '))});}catch(e){}
  return{ok:true};
}
let ocupado=false;
async function responder(d){
  if(ocupado)return false;ocupado=true;const h=document.getElementById('pwNotasHoja');if(h)h.classList.add('espera');
  try{
    const r=await ctx.resolver(d);if(!r||r.ok===false)throw new Error(r&&r.error||'');
    (d.pid?[d.pid]:d.pids).forEach(i=>YA.set(i,Date.now()));
    if(ctx.recargar)ctx.recargar();
    if(d.pid&&ctx.aviso)ctx.aviso('✅ '+(d.nombre||r.nombre||'El precio')+' quedó en '+dinero(d.precio));
    return true;
  }catch(e){if(ctx.aviso)ctx.aviso('No se pudo guardar. '+(e&&e.message||'Probá otra vez.'));return false;}
  finally{ocupado=false;if(h)h.classList.remove('espera');pintarFranja();pintarLista();}
}

// ── 4) La franja y la lista ──
function franja(){
  let b=document.getElementById('pwNotas');
  if(!b){b=document.createElement('div');b.id='pwNotas';b.className='pw-notas';b.hidden=true;b.setAttribute('role','status');document.body.appendChild(b);
    b.addEventListener('click',e=>{if(e.target.closest('[data-pn=ver]'))abrirLista();});}
  return b;
}
function pintarFranja(){
  if(!ctx)return;
  const b=franja(),L=vigentes();
  try{window.dispatchEvent(new CustomEvent('pos-precios'));}catch(e){}   // el POS celular pinta su aviso
  if(!L.length){b.hidden=true;b.innerHTML='';if(!document.getElementById('pwNotasHoja')?.hidden)pintarLista();return;}
  const rev=L.filter(n=>n.tipo==='revisar'||n.tipo==='bajo').length;
  b.hidden=false;
  const inv=L.filter(n=>n.tipo==='inventario').length,origen=inv===L.length?' desde Inventario':inv?' por el cierre y desde Inventario':' por el cierre';
  b.innerHTML=`<span class="pw-n-t"><b>💲 ${L.length===1?'1 precio cambió':L.length+' precios cambiaron'}</b><span class="pw-n-resto">${origen}${rev?` · <em>${rev===1?'1 para revisar':rev+' para revisar'}</em>`:''}</span></span><button type="button" data-pn="ver">Ver</button>`;
  if(!document.getElementById('pwNotasHoja')?.hidden)pintarLista();
}
function hoja(){
  let h=document.getElementById('pwNotasHoja');
  if(!h){
    h=document.createElement('div');h.id='pwNotasHoja';h.className='pw-nh';h.hidden=true;document.body.appendChild(h);
    h.addEventListener('click',e=>{
      if(e.target===h||e.target.closest('[data-pn=cerrar]')){cerrarLista();return;}
      const b=e.target.closest('[data-pn]');if(!b)return;
      const a=b.dataset.pn,pid=+b.dataset.pid,n=pid&&vigentes().find(x=>x.pid===pid);
      if(a==='todas')responder({pids:vigentes().map(x=>x.pid)});
      else if(a==='ok')responder({pids:[pid]});
      else if(a==='precio'&&n)responder({pid,precio:+b.dataset.v,nombre:n.nombre});
      else if(a==='nuevo'&&n){const i=h.querySelector('#pwPn'+pid),v=soloNum(i&&i.value);if(!(v>0)){if(i){i.focus();i.classList.add('mal');}return;}responder({pid,precio:v,nombre:n.nombre});}
      else if(a==='historia'&&window.PosRegistro){cerrarLista();window.PosRegistro.abrir({que:'precio'});}
    });
    h.addEventListener('input',e=>{const i=e.target.closest('.pw-pn');if(!i)return;const v=soloNum(i.value);i.classList.remove('mal');BORR.set(+i.dataset.pid,i.value);
      const b=h.querySelector('[data-pn=nuevo][data-pid="'+i.dataset.pid+'"]');if(b)b.disabled=!(v>0);});
    h.addEventListener('keydown',e=>{e.stopPropagation();const i=e.target.closest&&e.target.closest('.pw-pn');
      if(i&&e.key==='Enter'){e.preventDefault();const b=h.querySelector('[data-pn=nuevo][data-pid="'+i.dataset.pid+'"]');if(b)b.click();}else if(e.key==='Escape')cerrarLista();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!h.hidden)cerrarLista();});
  }
  return h;
}
const soloNum=s=>+String(s||'').trim().replace(/[.,]\d{1,2}$/,'').replace(/[^\d]/g,'')||0,BORR=new Map();   // lo que se está escribiendo no se pierde al repintar
const deInv=n=>{const m=String(n.por||'').split('·').map(x=>x.trim());return m[1]||'';};   // quién lo cambió en Inventario (precios-venta.js)
// Una línea corta y clara: de cuánto a cuánto y por qué
function textoNota(n){
  if(n.tipo==='inventario')return`${dinero(n.antes)} → <b>${dinero(n.ahora)}</b><span>Lo cambió ${deInv(n)?esc(deInv(n)):'alguien'} en Inventario</span>`;
  if(n.tipo==='subio')return`${dinero(n.antes)} → <b>${dinero(n.ahora)}</b><span>Subió solo: ahora cuesta ${dinero(n.costo)}</span>`;
  if(n.tipo==='bajo')return`Se vende a <b>${dinero(n.hoy)}</b><span>El costo bajó a ${dinero(n.costo)}: podés venderlo a ${dinero(n.sugerido)}</span>`;
  return`Se vende a <b>${dinero(n.hoy)}</b><span>El costo subió a ${dinero(n.costo)}: debería ir a ${dinero(n.sugerido)}</span>`;
}
function pintarLista(){
  const h=hoja();if(h.hidden&&h.innerHTML)return;
  const L=vigentes(),ORD={revisar:0,bajo:1,subio:2,inventario:3},foco=document.activeElement&&document.activeElement.id,yo=ctx.yo?ctx.yo():'';
  L.sort((a,b)=>ORD[a.tipo]-ORD[b.tipo]||String(a.nombre).localeCompare(String(b.nombre),'es'));
  const l=h.querySelector('.pw-nl'),alto=l?l.scrollTop:0;
  const filas=L.map(n=>{const sug=n.tipo==='bajo'?['Bajar a',n.sugerido]:n.tipo==='revisar'?['Subir a',n.sugerido]:n.tipo==='subio'?['Volver a',n.antes]:null,b=BORR.get(n.pid)||'';
    return `<li class="pw-nf pw-nf-${n.tipo}"><div class="pw-nf-t"><strong>${esc(n.nombre)}</strong><p>${textoNota(n)}</p></div>
      <div class="pw-nf-n"><label for="pwPn${n.pid}">Precio nuevo</label><span class="pw-pn-c"><i>₡</i><input id="pwPn${n.pid}" class="pw-pn" data-pid="${n.pid}" type="text" inputmode="numeric" autocomplete="off" maxlength="7" placeholder="${Math.round(n.hoy)}" value="${esc(b)}"></span><button type="button" class="pw-nb prim" data-pn="nuevo" data-pid="${n.pid}"${soloNum(b)>0?'':' disabled'}>Guardar</button></div>
      <div class="pw-nf-b">${sug&&sug[1]>0?`<button type="button" class="pw-nb" data-pn="precio" data-pid="${n.pid}" data-v="${sug[1]}">${sug[0]} ${dinero(sug[1])}</button>`:''}<button type="button" class="pw-nb" data-pn="ok" data-pid="${n.pid}">${n.tipo==='bajo'||n.tipo==='revisar'?'Dejar en '+dinero(n.hoy):'Está bien así'}</button></div></li>`;}).join('');
  h.innerHTML=`<div class="pw-nh-c" role="dialog" aria-modal="true" aria-labelledby="pwNhT"><div class="pw-nh-cab"><h2 id="pwNhT">Precios que cambiaron</h2><button type="button" class="pw-nb" data-pn="cerrar">Cerrar</button></div>
    ${yo?`<p class="pw-nh-s">Lo que cambiés queda a nombre de <b>${esc(yo)}</b>.</p>`:''}
    ${L.length?`<ul class="pw-nl">${filas}</ul>`:'<p class="pw-nh-vacio">No hay nada pendiente.</p>'}
    <div class="pw-nh-pie">${window.PosRegistro?'<button type="button" class="pw-nb" data-pn="historia">Ver quién cambió cada precio</button>':''}${L.length>1?'<button type="button" class="pw-nb" data-pn="todas">Todos están bien así</button>':''}</div></div>`;
  const m=h.querySelector('.pw-nl');if(m)m.scrollTop=alto;
  if(foco&&/^pwPn/.test(foco)){const i=h.querySelector('#'+foco);if(i){i.focus();try{i.setSelectionRange(i.value.length,i.value.length);}catch(e){}}}
}
function abrirLista(){const h=hoja();h.hidden=false;pintarLista();const b=h.querySelector('[data-pn=cerrar]');if(b)b.focus();}
function cerrarLista(){const h=document.getElementById('pwNotasHoja');if(h)h.hidden=true;}

// ── 5) Leer la nube (solo GET) y aplicar ──
async function leer(ruta){
  const c=new AbortController(),t=setTimeout(()=>c.abort(),9000);
  try{
    const r=await fetch(ctx.url+'/rest/v1/'+ruta,{headers:{apikey:ctx.key,Authorization:'Bearer '+ctx.key},signal:c.signal});
    if(!r.ok)throw new Error('nube '+r.status);
    return await r.json();
  }finally{clearTimeout(t);}
}
async function filasPrecios(){
  const out=[];
  for(let o=0;o<20000;o+=1000){
    const f=await leer('precios?select=proveedor,producto_id,precio,updated_at&order=proveedor,producto_id&limit=1000&offset='+o);
    if(!Array.isArray(f))break;out.push(...f);if(f.length<1000)break;
  }
  return out;
}
async function revisar(forzar){
  if(!ctx||cargando)return null;
  if(!ctx.puede())return null;
  if(!forzar&&Date.now()-ultima<MIN_ENTRE)return null;
  cargando=true;ultima=Date.now();
  try{
    const [filas,cfg]=await Promise.all([filasPrecios(),leer('app_config?select=custom_providers&id=eq.main')]);
    const cp=(cfg&&cfg[0]&&cfg[0].custom_providers)||{},base=(window.ARAMO_SUPPLIER_BASE&&window.ARAMO_SUPPLIER_BASE.providers)||{};
    return aplicarFilas(filas,cp,base);
  }catch(e){return null;}   // sin internet o sin tabla: se vuelve a intentar en la próxima vuelta
  finally{cargando=false;}
}
function aplicarFilas(filas,cp,base){
  const POS=ctx.POS();if(!POS||!window.ARAMO_CAT)return null;
  const u=unir(filas,cp,base),notas=leerNotas(),res=aplicar(POS,u.porId,{notas,margen:C().MARGEN_MIN});
  res.sinNombre=u.sinNombre.length;res.filas=(filas||[]).length;
  diag={t:new Date().toISOString(),...res};LS.set('pos_precios_diag_'+ctx.suc(),diag);
  if(res.costos){guardarNotas(notas);if(ctx.marcar)ctx.marcar();if(ctx.recargar)ctx.recargar();}
  pintarFranja();
  return res;
}
// ── 6) Precio de venta puesto desde Inventario («Productos y precios»): tabla aramo_precio_venta ──
// Una fila por tienda y producto de ARAMO (id = catalogo_id). Si es más nueva que lo que ya se puso (aplicado_at),
// el POS pone ese precio, deja una nota y la marca como puesta. Si el producto no está en este POS, queda para después.
function aplicarVenta(POS,filas,notas){
  const res={puestos:0,marcar:[]};
  (filas||[]).forEach(f=>{
    if(!f||!f.id||!(+f.precio>0))return;
    if(f.aplicado_at&&Date.parse(f.aplicado_at)>=Date.parse(f.at))return;      // ya está puesto
    let p=null;try{p=POS.prepare("SELECT id,nombre,precio FROM productos WHERE activo = 1 AND catalogo_id = ? ORDER BY (precio > 0) DESC, id LIMIT 1").get([f.id]);}catch(e){}
    if(!p)return;
    const antes=+p.precio||0,ahora=Math.round(+f.precio*100)/100;
    if(Math.abs(antes-ahora)>=0.005){
      POS.prepare("UPDATE productos SET precio = ?, fecha_modificacion = datetime('now','localtime') WHERE id = ?").run([ahora,p.id]);
      registrar(POS,deInv(f)||'Desde Inventario','Cambió el precio de '+p.nombre+' en Inventario',antes,ahora,p.id);
      const i=notas.findIndex(n=>n.pid===p.id);if(i>=0)notas.splice(i,1);
      notas.push({pid:p.id,cid:f.id,nombre:p.nombre,tipo:'inventario',antes,ahora,por:f.por||'',t:new Date().toISOString()});
      res.puestos++;
    }
    res.marcar.push(f.id);
  });
  return res;
}
let _venta=false;
async function revisarVenta(){
  if(!ctx||_venta||!ctx.puede())return null;
  const POS=ctx.POS();if(!POS)return null;
  _venta=true;
  try{
    const suc=ctx.suc(),filas=await leer('aramo_precio_venta?select=*&tienda=eq.'+encodeURIComponent(suc));
    if(!Array.isArray(filas)||!filas.length)return{puestos:0};
    const notas=leerNotas(),r=aplicarVenta(POS,filas,notas);
    if(r.puestos){guardarNotas(notas);if(ctx.marcar)ctx.marcar();if(ctx.recargar)ctx.recargar();pintarFranja();
      if(ctx.aviso)ctx.aviso('💲 '+(r.puestos===1?'Un precio llegó':r.puestos+' precios llegaron')+' desde Inventario');}
    const ahora=new Date().toISOString();
    for(const id of r.marcar){
      try{await fetch(ctx.url+'/rest/v1/aramo_precio_venta?tienda=eq.'+encodeURIComponent(suc)+'&id=eq.'+encodeURIComponent(id),{method:'PATCH',
        headers:{apikey:ctx.key,Authorization:'Bearer '+ctx.key,'Content-Type':'application/json',Prefer:'return=minimal'},body:JSON.stringify({aplicado_at:ahora})});}catch(e){}
    }
    return r;
  }catch(e){return null;}   // sin la tabla todavía (falta el SQL) o sin internet: se intenta en la próxima vuelta
  finally{_venta=false;}
}
function iniciar(o){
  ctx=o;
  window.addEventListener('online',()=>setTimeout(()=>revisar(),1500));
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')revisar();});
  clearInterval(timer);timer=setInterval(()=>revisar(),CADA);
  setInterval(()=>revisarVenta(),60000);                      // lo de Inventario llega en un minuto
  document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')revisarVenta();});
  pasarNotasViejas();
  window.addEventListener('pos-base-nueva',()=>pintarFranja());   // la copia nueva trae las notas (y lo que respondió el otro aparato)
  pintarFranja();
  return revisar(true).then(r=>{revisarVenta();return r;});
}
return{iniciar,revisar,revisarVenta,aplicarVenta,unir,costoPara,decidir,aplicar,aplicarFilas,aplicarRespuesta,listaDe,vigentes,pintarFranja,abrirLista,cuantos:()=>ctx?vigentes().length:0,dinero,unidadInv,get diag(){return diag;}};
})();
