// control-finanzas-ledger.js — motor financiero central de ARAMO.
//
// (dueño, 24 dic 2026: «todo debe de calzar bien y exacto entre sí») Finanzas NO tiene otra cuenta: lo que entró, lo que se
// fue y la ganancia salen de la cuenta del Cierre (clComputeWeek + Cierres.libro), que es con la que se reparte 20/40/40.
// Los movimientos de abajo son el detalle de esa misma cuenta; si no suman lo mismo, se dice cuánto y en qué.
//
// Este módulo no reemplaza todavía la hoja histórica: construye una capa
// append-only, con importes en céntimos, que lee las fuentes existentes (POS,
// cierres de compras y Control) y permite conciliar/cerrar períodos sin
// duplicar movimientos.  Cada movimiento conserva origen, responsable y
// justificación; las correcciones se registran como auditoría.
(function(){
  'use strict';
  if(typeof window==='undefined')return;
  // TIENDA vive en el script inline de control.html. Si el navegador aísla
  // ese global léxico, mantenemos la regla fija de Control: Los Ángeles.
  const tiendaActual=(typeof TIENDA!=='undefined'?TIENDA:'angeles');
  const NS='aramo_finanzas_v1_'+tiendaActual;
  const VERSION=1;
  const isoNow=()=>new Date().toISOString();
  const isoDate=d=>{
    if(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d))return d;
    const x=d instanceof Date?d:new Date(d||Date.now());
    if(isNaN(x))return '';
    return x.getFullYear()+'-'+String(x.getMonth()+1).padStart(2,'0')+'-'+String(x.getDate()).padStart(2,'0');
  };
  const number=v=>Number.isFinite(Number(v))?Number(v):0;
  const cents=v=>Math.round(number(v)*100);
  const crc=v=>cents(v)/100;
  const clone=v=>JSON.parse(JSON.stringify(v));
  const slug=s=>String(s||'').trim().toLowerCase().replace(/[^a-z0-9áéíóúüñ]+/gi,'-').replace(/^-+|-+$/g,'').slice(0,90)||'sin-id';
  // FNV-1a corto: suficiente para IDs locales deterministas y legibles.
  const hash=s=>{let h=2166136261;for(let i=0;i<String(s).length;i++){h^=String(s).charCodeAt(i);h=Math.imul(h,16777619);}return (h>>>0).toString(36);};
  const idFor=source=>'fm:'+hash(source)+'-'+slug(source).slice(0,42);
  const dayAdd=(f,n)=>{const d=new Date(f+'T12:00:00');d.setDate(d.getDate()+n);return isoDate(d);};
  const monday=f=>{
    if(typeof clMonday==='function')return clMonday(f);
    const d=new Date(f+'T12:00:00'),n=(d.getDay()+6)%7;d.setDate(d.getDate()-n);return isoDate(d);
  };
  const weekDays=start=>Array.from({length:7},(_,i)=>dayAdd(start,i));

  const DEFAULT={
    schema:VERSION,
    currency:'CRC',
    settings:{cardFeePct:5,reservePct:0,operatingCapitalCents:0,partners:{jefes:20,roger:40,joseph:40}},
    movements:[],
    reconciliations:{},
    banks:{accounts:[{id:'caja',nombre:'Caja física',moneda:'CRC',activa:true},{id:'sinpe',nombre:'SINPE / banco',moneda:'CRC',activa:true},{id:'datafono',nombre:'Liquidación datáfono',moneda:'CRC',activa:true}],transactions:[],matches:{}},
    closes:{days:{},weeks:{}},
    audit:[],
    sync:{lastAt:null,days:0},
    migration:{source:'ARAMO LASR.xlsx',sheets:40,week42:{salesCents:172824200,resultCents:12906370},status:'referencia_historica'},
  };
  function read(){
    try{const x=JSON.parse(localStorage.getItem(NS)||'null');return x&&typeof x==='object'?x:null;}catch(e){return null;}
  }
  function ensure(){
    const current=read()||{};
    const out=Object.assign(clone(DEFAULT),current);
    out.settings=Object.assign({},DEFAULT.settings,current.settings||{});
    out.settings.partners=Object.assign({},DEFAULT.settings.partners,(current.settings||{}).partners||{});
    try{if(typeof data!=='undefined'&&data.settings&&Number.isFinite(Number(data.settings.cardFee))&&current.settings?.cardFeePct==null)out.settings.cardFeePct=Number(data.settings.cardFee);}catch(e){}
    ['movements','audit'].forEach(k=>{if(!Array.isArray(out[k]))out[k]=[];});
    ['reconciliations','closes','sync'].forEach(k=>{if(!out[k]||typeof out[k]!=='object')out[k]=clone(DEFAULT[k]);});
    if(!out.banks||typeof out.banks!=='object')out.banks=clone(DEFAULT.banks);
    if(!Array.isArray(out.banks.accounts))out.banks.accounts=clone(DEFAULT.banks.accounts);
    if(!Array.isArray(out.banks.transactions))out.banks.transactions=[];
    if(!out.banks.matches||typeof out.banks.matches!=='object')out.banks.matches={};
    if(!out.closes.days||typeof out.closes.days!=='object')out.closes.days={};
    if(!out.closes.weeks||typeof out.closes.weeks!=='object')out.closes.weeks={};
    if(!out.migration)out.migration=clone(DEFAULT.migration);
    if(out.audit.length>AUDIT_MAX)out.audit=out.audit.slice(-AUDIT_MAX);   // la bitácora que ya creció de más se recorta (llenaba la memoria del navegador)
    if(!read()){
      out.audit.push({id:'audit-inicio-'+hash(NS),at:isoNow(),accion:'crear_libro',actor:'sistema',motivo:'Inicialización del motor financiero',detalle:{source:out.migration.source}});
      try{localStorage.setItem(NS,JSON.stringify(out));}catch(e){console.error('Finanzas: no se pudo inicializar',e);}
    }
    return out;
  }
  const AUDIT_MAX=1500;   // antes 5000 entradas de varios KB cada una: unos 5 MB, toda la memoria del navegador
  let state=ensure();
  let diaIgual=false;            // el día bloqueado que se está sincronizando no ha cambiado en el Cierre: cualquier diferencia es solo de cuenta
  let callado=false,cambios=0;   // «callado»: mientras se pinta la pantalla se guarda sin avisar (el aviso vuelve a pintar)
  function persist(next){
    state=next||state;
    try{localStorage.setItem(NS,JSON.stringify(state));}catch(e){console.error('Finanzas: no se pudo guardar',e);}
    if(callado)return state;
    try{window.dispatchEvent(new CustomEvent('aramo-finanzas',{detail:{tienda:TIENDA}}));}catch(e){}
    return state;
  }
  function audit(action,actor,motivo,detail){
    state.audit.push({id:'audit-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),at:isoNow(),accion:action,actor:actor||'sistema',motivo:motivo||'',detalle:detail||{}});
    if(state.audit.length>AUDIT_MAX)state.audit=state.audit.slice(-AUDIT_MAX);
  }
  function normalize(input,source){
    const x=Object.assign({},input||{});
    const amount=x.amountCents!=null?Math.round(number(x.amountCents)):cents(x.monto!=null?x.monto:x.amount);
    const fecha=isoDate(x.fecha||x.date||new Date());
    const signed=amount*(x.direccion==='salida'||x.sign==='-'?-1:1);
    return {
      id:x.id||idFor(source||([fecha,x.tipo,x.cuenta,x.origenId].join('|'))),
      sourceId:String(source||x.sourceId||''),
      fecha,tienda:String(x.tienda||tiendaActual),
      tipo:String(x.tipo||'ajuste'),cuenta:String(x.cuenta||'sin_clasificar'),
      amountCents:signed,metodo:String(x.metodo||''),
      origen:String(x.origen||'Control'),origenId:String(x.origenId||''),
      responsable:String(x.responsable||''),justificacion:String(x.justificacion||x.nota||''),
      estado:String(x.estado||'confirmado'),
      affectsResult:x.affectsResult!==false,
      affectsCash:x.affectsCash===true,
      locked:!!x.locked,
      metadata:x.metadata&&typeof x.metadata==='object'?clone(x.metadata):{},
      createdAt:x.createdAt||isoNow(),updatedAt:isoNow(),
    };
  }
  function find(id){return state.movements.find(m=>m&&m.id===id)||null;}
  // ¿Cambió algo de verdad? normalize() siempre pone updatedAt=ahora, así que comparar el JSON entero daba «cambió» en cada
  // sincronización: se anotaba en la bitácora cada vez (llenaba la memoria del navegador y el Control dejaba de guardar) y los
  // días cerrados se volvían a abrir para revisión sin que nada hubiera cambiado.
  const sinHoras=x=>JSON.stringify(Object.assign({},x,{createdAt:0,updatedAt:0,locked:0}));
  const igual=(a,b)=>sinHoras(a)===sinHoras(b);
  // Mismo monto y mismo estado: solo cambió cómo se clasifica (un cobro que estaba como gasto, el ahorro que no restaba…).
  // Eso no es un cambio del día: se corrige sin volver a abrir un día bloqueado.
  const soloClasifica=(a,b)=>Math.abs(a.amountCents)===Math.abs(b.amountCents)&&a.estado===b.estado&&a.fecha===b.fecha;
  function upsert(input,source,opts){
    const m=normalize(input,source),i=state.movements.findIndex(x=>x&&x.id===m.id),old=i>=0?state.movements[i]:null;
    if(old&&igual(old,m))return old;                       // sin cambios: nada que anotar ni guardar
    if(old&&old.locked&&!opts?.force&&(diaIgual||soloClasifica(old,m))){
      m.createdAt=old.createdAt;m.locked=true;state.movements[i]=m;cambios++;
      audit('reclasificar',opts?.actor,'La cuenta de Finanzas es la misma del Cierre',{id:m.id,antes:{amountCents:old.amountCents,tipo:old.tipo,cuenta:old.cuenta,affectsResult:old.affectsResult},despues:{amountCents:m.amountCents,tipo:m.tipo,cuenta:m.cuenta,affectsResult:m.affectsResult}});
      return m;
    }
    if(old&&old.locked&&!opts?.force){
      if(!igual(old,m)){
        const ya=state.closes.days[old.fecha],firma=hash(sinHoras(m));
        if(ya){ya.avisados=ya.avisados||{};if(ya.avisados[m.id]===firma)return old;ya.avisados[m.id]=firma;}   // ese mismo cambio ya quedó anotado
        cambios++;
        audit('cambio_bloqueado',opts?.actor,'Movimiento confirmado; se requiere reverso o ajuste',{id:m.id,antes:old,solicitud:m});
        const cierre=state.closes.days[old.fecha];
        if(cierre&&cierre.status==='bloqueado'){
          cierre.status='reabierto_revision';
          cierre.updatedAt=isoNow();
          cierre.postCloseChanges=(cierre.postCloseChanges||0)+1;
        }
        persist(state);
      }
      return old;
    }
    cambios++;
    if(old){m.createdAt=old.createdAt;m.locked=old.locked;state.movements[i]=m;audit('actualizar_movimiento',opts?.actor,opts?.motivo||'Sincronización de fuente',{id:m.id,antes:old,despues:m});}
    else{state.movements.push(m);audit('crear_movimiento',opts?.actor,opts?.motivo||'Sincronización de fuente',{id:m.id,movimiento:m});}
    return m;
  }
  function append(input,opts){
    const x=Object.assign({},input);const source=x.sourceId||('manual|'+Date.now()+'|'+Math.random());
    const m=upsert(x,source,{actor:opts?.actor||'usuario',motivo:opts?.motivo||'Registro manual',force:true});
    persist(state);return clone(m);
  }
  function list(filter){
    const f=filter||{};return state.movements.filter(m=>{
      if(!m||m.estado==='anulado'||m.estado==='suprimido_por_manual'||m.estado==='sin_fuente')return false;
      if(f.fecha&&m.fecha!==f.fecha)return false;
      if(f.desde&&m.fecha<f.desde)return false;
      if(f.hasta&&m.fecha>f.hasta)return false;
      if(f.tipo&&m.tipo!==f.tipo)return false;
      if(f.cuenta&&m.cuenta!==f.cuenta)return false;
      if(f.metodo&&m.metodo!==f.metodo)return false;
      return true;
    }).map(clone);
  }
  function sum(filter,pred){return list(filter).reduce((t,m)=>t+(pred&&!pred(m)?0:m.amountCents),0);}
  function sourcePresent(movements,sourceId){return movements.some(m=>m.sourceId===sourceId||m.origenId===sourceId);}
  function upsertAuto(input,source,rawOverride){
    const id=idFor(source),existing=find(id);
    const x=Object.assign({},input,{id,sourceId:source});
    if(rawOverride){x.estado='suprimido_por_manual';x.affectsResult=false;x.affectsCash=false;}
    return upsert(x,source,{actor:'sistema',motivo:'Sincronización automática'});
  }
  function rawFor(date){try{return typeof clDailyRaw==='function'?clDailyRaw(date):{};}catch(e){return{};}}
  function dayData(date){
    try{const w=typeof clComputeWeek==='function'?clComputeWeek(monday(date)):null;return w&&w.perDay.find(d=>d.date===date)||null;}catch(e){return null;}
  }
  // ── De dónde sale cada renglón: de las MISMAS fuentes que suma el motor (clDailyEntry), con sus mismas reglas ──
  // casilla del día → [tipo, cuenta, forma de pago, +1 entra / −1 sale]
  const CASILLA={
    cash:['venta','ventas','efectivo',1],sinpe:['venta','ventas','sinpe',1],card:['venta','ventas','tarjeta',1],otros:['venta','ventas','otros',1],
    bodega:['ingreso_interno','bodega','',1],
    compras:['compra','inventario','',-1],grupoInversion:['aporte_inventario','inventario','',-1],
    comprasEfectivo:['compra','inventario','efectivo',-1],comprasSinpe:['compra','inventario','sinpe',-1],comprasTarjeta:['compra','inventario','tarjeta',-1],
    comprasUber:['compra','inventario','uber',-1],comprasCredito:['compra_credito','inventario','credito',-1],
    desechos:['merma','mermas','',-1]};
  // El ahorro de un día: es un gasto fijo más (va dentro de «Gastos fijos»), pero la plata queda a nombre de los tres.
  function ahorroDe(d){
    if(!d)return 0;
    let v;const C=window.Cierres,cz=C&&typeof C.dia==='function'?C.dia(d.date):null;
    if(cz&&cz.fij&&Object.keys(cz.fij).length)v=number(cz.fij.savings);       // un día cerrado: el de cuando se cerró
    else if(d.gastosDet&&Array.isArray(d.gastosDet.items))v=d.gastosDet.items.filter(x=>x&&x.id==='savings').reduce((t,x)=>t+number(x.monto),0);
    else v=typeof data!=='undefined'&&data.settings?number(data.settings.savings)/7:0;
    return Math.min(Math.max(0,v),Math.max(0,number(d.fixedTotal)));
  }
  function semanaMotor(L){try{return typeof clComputeWeek==='function'?clComputeWeek(L).perDay:[];}catch(e){console.error('Finanzas: motor',e);return[];}}
  // Un día que se bloqueó en Finanzas con la cuenta de antes: ¿la foto que le tomó el Cierre al cerrarlo sigue igual?
  function sinCambiosEnCierre(d){
    const c=d&&state.closes.days[d.date];if(!c||c.status!=='bloqueado'||c.snapshot&&c.snapshot.cuenta==='cierre')return false;
    try{const C=window.Cierres,z=C&&C.dia(d.date);return !!(z&&z.n&&C.foto&&JSON.stringify(C.foto(d))===JSON.stringify(z.n));}catch(e){return false;}
  }
  function syncDay(date,dia){
    const d=dia||dayData(date);
    diaIgual=sinCambiosEnCierre(d);
    try{return anotarDia(date,d);}finally{diaIgual=false;}
  }
  function anotarDia(date,d){
    const raw=rawFor(date),pu=window.AramoPuente||null,datos=typeof data!=='undefined'?data:{},fuera=datos.autoFuera||{};
    const nuevo=d?!!d.nuevo:true,vistos=new Set();
    const pon=(input,source,suprimido)=>{vistos.add(idFor(source));return upsertAuto(Object.assign({fecha:date},input),source,!!suprimido);};
    const pos=pu&&pu.pos?pu.pos(date,tiendaActual):null;
    let lines=[];try{lines=(typeof clAutoLineas==='function'?clAutoLineas(date):(pu&&pu.lineas?pu.lineas(date,tiendaActual):[]))||[];}catch(e){console.error(e);}
    const posResponsables=pu&&pu.tiquetes?[...new Set((pu.tiquetes(date,tiendaActual)||[]).map(t=>String(t&&t.c||'').trim()).filter(Boolean))].join(', '):'';
    const now=new Date().toISOString();
    // 1) Las ventas del POS, por forma de pago (ya sin devoluciones, anuladas, desechos ni descuentos). No cuentan si alguien
    //    escribió ese número en la hoja o marcó el renglón «no contar»: igual que en el Cierre.
    const methods=[['efectivo','cash'],['sinpe','sinpe'],['tarjeta','card'],['fiado',''],['otros','otros']];
    if(pos&&pos.ventas){
      const suma=L=>(L||[]).reduce((t,x)=>t+number(x&&x.amount),0);
      const cuentan=typeof clAutoFiados==='function'?clAutoFiados(date):(pu.fiados?pu.fiados(date,tiendaActual):[]);
      methods.forEach(([method,rawKey])=>{
        const amount=method==='fiado'?suma(cuentan):number(pos.ventas[method]);if(!amount)return;
        pon({tipo:'venta',cuenta:'ventas',monto:amount,metodo:method,origen:'POS',origenId:'pos|'+date+'|venta|'+method,responsable:posResponsables||'POS',justificacion:'Resumen diario publicado por POS',affectsResult:true,affectsCash:method!=='fiado',metadata:{tiquetes:pos.n||0,at:pos.at||''}},'pos|'+date+'|venta|'+method,rawKey?number(raw[rawKey])!==0||!!fuera['p:'+date+':'+method]:false);
      });
      // un fiado que el POS sumó pero del que no mandó a quién: el Cierre no lo puede contar. Se ve, no se tapa.
      const sinQuien=number(pos.ventas.fiado)-suma(pu.fiados?pu.fiados(date,tiendaActual):[]);
      if(Math.abs(sinQuien)>=1)pon({tipo:'aviso',cuenta:'fiado_sin_cliente',monto:sinQuien,metodo:'fiado',origen:'POS',origenId:'pos|'+date+'|fiado-sin-cliente',justificacion:'El POS lo sumó como fiado sin decir a quién: el Cierre no lo cuenta',affectsResult:false,affectsCash:false},'pos|'+date+'|fiado-sin-cliente');
      if(number(pos.descuentos))pon({tipo:'descuento',cuenta:'descuentos',monto:-number(pos.descuentos),origen:'POS',origenId:'pos|'+date+'|descuentos',justificacion:'Descuentos informados por POS (ya rebajados de las ventas)',affectsResult:false,affectsCash:false},'pos|'+date+'|descuentos');
      if(number(pos.desechos))pon({tipo:'merma',cuenta:'mermas',monto:-number(pos.desechos),origen:'POS',origenId:'pos|'+date+'|desechos',justificacion:'Desechos informados por POS (ya están en las compras)',affectsResult:false,affectsCash:false},'pos|'+date+'|desechos');
    }
    // 2) Lo que llega solo, renglón por renglón: cobros de Pedidos, compras del Cierre de compras, gastos del viaje y entregas.
    lines.forEach(l=>{
      const id=String(l&&l.id||'');
      // Las líneas p:* son el detalle de las ventas del POS: el ingreso ya se registró arriba.
      if(/^p:/.test(id)){
        const stale='puente|'+id;
        if(find(idFor(stale)))upsertAuto({fecha:date,tipo:'venta',cuenta:'ventas',monto:0,metodo:l.campo||'',origen:'POS',origenId:l.id,justificacion:'Corrección: la venta POS se registra como ingreso',affectsResult:false,affectsCash:false},stale,true);
        return;
      }
      const amount=number(l.monto),c=CASILLA[l.campo];if(!amount||!c)return;
      const source='puente|'+id,suprimido=number(raw[l.campo])!==0||!!fuera[id];
      if(c[3]>0){   // un cobro de Pedidos que el POS todavía no registró: es una VENTA (antes entraba como gasto)
        pon({tipo:c[0],cuenta:c[1],monto:amount,metodo:c[2],origen:l.origen||'Cobro de Pedidos',origenId:l.id,responsable:l.firma||'',justificacion:(l.titulo||'Pedido')+' · cobro de un pedido',affectsResult:true,affectsCash:true},source,suprimido);
        return;
      }
      const travel=/^g:/.test(id);
      pon({tipo:travel?'gasto':'compra',cuenta:travel?'transporte':'inventario',monto:-amount,metodo:l.campo||'',origen:l.origen||'Cierre de compras',origenId:l.id,responsable:l.firma||'',justificacion:(l.titulo||'Compra')+' · datos del cierre',affectsResult:true,affectsCash:!/(credito|cuenta)/i.test(String(l.pago||l.campo||'')),metadata:{proveedor:l.titulo||'',items:l.items||[],firma:l.firma||'',viaje:travel}},source,suprimido);
    });
    // 3) Lo escrito a mano en la hoja (manda sobre lo que llega solo) y 4) lo anotado uno por uno en el Control.
    Object.keys(CASILLA).forEach(k=>{
      const v=number(raw[k]);if(!v)return;const c=CASILLA[k];
      pon({tipo:c[0],cuenta:c[1],monto:c[3]*v,metodo:c[2],origen:'Control · dato manual',origenId:'manual|'+date+'|'+k,justificacion:'Dato conservado de la hoja de Control',affectsResult:k!=='desechos'||!nuevo,affectsCash:c[3]>0,metadata:{campo:k}},'manual|'+date+'|'+k);
    });
    const cuentaMov=typeof CL_MOV!=='undefined'?CL_MOV:Object.keys(CASILLA);
    (datos.movs||[]).forEach(m=>{
      if(!m||m.date!==date)return;const v=number(m.monto),c=CASILLA[m.campo];if(!v||!c)return;
      pon({tipo:c[0],cuenta:c[1],monto:c[3]*v,metodo:c[2],origen:'Anotado en el Control',origenId:String(m.id),justificacion:m.nota||'Anotado a mano',affectsResult:cuentaMov.includes(m.campo)&&(m.campo!=='desechos'||!nuevo),affectsCash:c[3]>0,metadata:{campo:m.campo}},'mov|'+m.id);
    });
    // 5) Los fiados anotados a mano (los del POS van arriba). Lo que un cliente paga después no es venta nueva.
    if(typeof clReceivablesFor==='function')clReceivablesFor(date).forEach(r=>{
      const v=number(r&&r.amount);if(!v)return;
      pon({tipo:'venta',cuenta:'ventas',monto:v,metodo:'fiado',origen:'Fiado anotado en el Control',origenId:String(r.id),responsable:r.fiadoPor||'',justificacion:r.concept||'Cliente',affectsResult:true,affectsCash:false},'fiado|'+r.id);
    });
    // 6) Lo que calcula el motor
    if(d){
      const fee=Math.max(0,number(d.manual?.card)-number(d.datafonoNeto)),reserve=ahorroDe(d);
      const fixedOperational=Math.max(0,number(d.fixedTotal)-reserve);
      [['comision_datáfono',fee,'comision_bancaria'],['gastos_fijos',fixedOperational,'gastos_operativos'],['salarios',d.salarioTotal,'salarios'],['gastos_variables',d.gastosVarios,'gastos_operativos'],['rebajos',d.rebajoTotal,'responsabilidades'],['cuentas_por_pagar',d.cuentaXpagarTotal,'obligaciones'],['retiros',d.retirosGasto,'retiros']].forEach(x=>{
        if(number(x[1]))pon({tipo:x[0]==='cuentas_por_pagar'?'obligacion':'gasto',cuenta:x[2],monto:-number(x[1]),origen:'Motor de Control',origenId:'motor|'+date+'|'+x[0],justificacion:'Cálculo derivado del cierre diario; revisar pago y soporte',affectsResult:true,affectsCash:x[0]==='retiros'},'motor|'+date+'|'+x[0]);
      });
      if(reserve)pon({tipo:'reserva',cuenta:'reservas',monto:-reserve,origen:'Motor de Control',origenId:'motor|'+date+'|reserva',justificacion:'Ahorro de los tres: es un gasto fijo más y sale antes de la ganancia, igual que en el Cierre',affectsResult:true,affectsCash:true},'motor|'+date+'|reserva');
      if(number(d.cajaSobrante))pon({tipo:'sobrante_caja',cuenta:'caja_de_mas',monto:number(d.cajaSobrante),metodo:'efectivo',origen:'Caja',origenId:'motor|'+date+'|sobrante',justificacion:'Efectivo de más en la caja: es venta que no se anotó, igual que en el Cierre',affectsResult:true,affectsCash:true},'motor|'+date+'|sobrante');
    }
    // Aportes, reembolsos y transferencias entre socios no son ventas ni
    // gastos operativos. Se conservan en el mismo libro para que la deuda
    // patrimonial nunca se confunda con la utilidad.
    if(Array.isArray(datos.plata))datos.plata.filter(m=>m&&m.f===date).forEach(m=>{
      const v=number(m.monto);if(!v)return;
      const esAporte=m.t==='pone',esDev=m.t==='devuelve',esPaso=m.t==='paso';
      const amount=esDev?-v:esAporte?v:0;if(!amount&&!esPaso)return;
      const source='socio|'+m.id;
      upsertAuto({fecha:date,tipo:esAporte?'aporte_socio':esDev?'reembolso_socio':'transferencia_socio',cuenta:esAporte?'capital_socios':esDev?'obligaciones_socios':'movimientos_patrimoniales',monto:amount,metodo:m.metodo||'',origen:'Plata de socios',origenId:m.id,responsable:m.de||m.a||'',justificacion:m.nota||'Movimiento patrimonial documentado',affectsResult:false,affectsCash:esAporte||esDev,metadata:{de:m.de||'',a:m.a||'',para:m.para||''}},source);
    });
    quitarSinFuente(date,vistos,pos,pu);
    reconcileDay(date,d);
    return {date,at:now,movimientos:state.movements.filter(m=>m.fecha===date).length};
  }
  // Un movimiento cuya fuente ya no existe (se borró la compra, se anuló la única venta en SINPE…) deja de contar: queda
  // guardado con su historia. Si no se puede saber (el dato no ha bajado de la nube o es muy viejo), no se toca.
  function quitarSinFuente(date,vistos,pos,pu){
    const viejo=date<dayAdd(isoDate(new Date()),-60);let hayCierres=false;
    try{hayCierres=!!(pu&&pu.cierres&&pu.cierres().length);}catch(e){}
    const puede=s=>/^(manual\|\d{4}-\d\d-\d\d|mov|fiado|motor)\|/.test(s)||/^puente\|e:/.test(s)?true:viejo?false:/^(pos\||puente\|v:)/.test(s)?!!pos:/^puente\|/.test(s)?hayCierres:false;
    state.movements.filter(m=>m&&m.fecha===date&&m.estado==='confirmado'&&m.sourceId&&!vistos.has(m.id)&&puede(m.sourceId))
      .forEach(m=>upsert(Object.assign({},m,{estado:'sin_fuente',affectsResult:false,affectsCash:false}),m.sourceId,{actor:'sistema',motivo:'Ya no está en su fuente'}));
  }
  // Pone al día los movimientos de un día mientras se pinta la pantalla: guarda si algo cambió, sin volver a pintar.
  function alDia(date,dia){
    const antes=cambios;callado=true;
    try{syncDay(date,dia);if(cambios!==antes)persist(state);}
    catch(e){console.error('Finanzas: poner al día',e);}
    finally{callado=false;}
    return cambios-antes;
  }
  function reconcileDay(date,d){
    d=d||dayData(date);
    const movs=list({fecha:date});
    const cashIn=movs.filter(m=>m.affectsCash&&m.amountCents>0).reduce((t,m)=>t+m.amountCents,0);
    const cashOut=movs.filter(m=>m.affectsCash&&m.amountCents<0).reduce((t,m)=>t+m.amountCents,0);
    let counted=null,responsables=[];
    const segs=(d&&d.cajaSegments)||[];
    segs.forEach(s=>{const t=s&&s.turno||{};if(t.cierre!=null){counted=cents(t.cierre);if(s.personName)responsables.push(s.personName);}});
    const expected=d&&d.cajaEsperada!=null?cents(d.cajaEsperada):cashIn+cashOut;
    // Faltante y sobrante son los de Caja (turno por turno): el sobrante suma en la ganancia y el faltante lo debe quien cerró.
    const falt=d?Math.max(0,cents(d.cajaFaltante)):0,sobr=d?Math.max(0,cents(d.cajaSobrante)):0;
    const diff=d?(counted==null&&!falt&&!sobr?null:sobr-falt):(counted==null?null:counted-expected);
    const issues=[];
    if(!movs.length)issues.push('No hay movimientos sincronizados');
    if(d&&d.cajaPendingConfirm)issues.push('Hay una caja pendiente de confirmar');
    if(segs.some(s=>!s.turno||s.turno.cierre==null))issues.push('Falta contar uno o más turnos');
    const status=diff==null?'sin_contar':falt?'faltante':sobr?'sobrante':diff===0?'cuadra':diff<0?'faltante':'sobrante';
    state.reconciliations[date]={fecha:date,updatedAt:isoNow(),cashInCents:cashIn,cashOutCents:cashOut,expectedCents:expected,countedCents:counted,differenceCents:diff,faltanteCents:falt,sobranteCents:sobr,status,responsables:[...new Set(responsables)],issues};
    return state.reconciliations[date];
  }
  function sync(opts){
    const h=isoDate(new Date()),from=opts?.desde||dayAdd(h,-90),to=opts?.hasta||h;
    let n=0,sem=null;
    for(let f=from;f<=to;f=dayAdd(f,1)){
      const L=monday(f);if(!sem||sem.L!==L)sem={L,dias:semanaMotor(L)};
      syncDay(f,sem.dias.find(d=>d.date===f));n++;
    }
    state.sync={lastAt:isoNow(),days:n,desde:from,hasta:to};audit('sincronizar',opts?.actor||'sistema','Reconstrucción idempotente desde las fuentes actuales',{desde:from,hasta:to,dias:n});persist(state);return {days:n,from,to};
  }
  // ── Los números: los del Cierre ──
  // Los días del motor de un rango. Como en el Cierre, un día que todavía no llega no cuenta (sus gastos fijos tampoco).
  function diasDelCierre(from,to,semana){
    const h=isoDate(new Date()),fin=to>h?h:to,out=[];
    for(let L=monday(from);L<=fin;L=dayAdd(L,7)){
      const dias=semana&&semana.perDay&&semana.perDay[0]&&semana.perDay[0].date===L?semana.perDay:semanaMotor(L);
      dias.forEach(d=>{if(d.date>=from&&d.date<=fin)out.push(d);});
    }
    return out;
  }
  const renglon=(lb,k)=>number(((lb.entro||[]).concat(lb.seFue||[]).find(x=>x.k===k)||{}).monto);
  // Lo que entró, lo que se fue y la ganancia de esos días: la misma cuenta del Cierre, en colones enteros.
  function cuentaCierre(dias){
    dias=(dias||[]).filter(Boolean);
    const C=window.Cierres;let lb;
    if(C&&typeof C.libro==='function')lb=C.libro(dias);
    else{
      const E=Math.round(dias.reduce((t,d)=>t+number(d.ventas)+number(d.manual?.bodega)+number(d.cajaSobrante),0)),G=Math.round(dias.reduce((t,d)=>t+number(d.ganancia),0));
      lb={entro:[],seFue:[],entroTotal:E,seFueTotal:E-G,quedo:G,cuadra:true,sinExplicar:0,partes:null};
    }
    const credito=Math.round(dias.reduce((t,d)=>t+number(d.manual?.comprasCredito),0)),fiado=renglon(lb,'fiado');
    return {libro:lb,revenueCents:lb.entroTotal*100,expensesCents:lb.seFueTotal*100,resultCents:lb.quedo*100,sinExplicarCents:lb.sinExplicar*100,
      ventasCents:Math.round(dias.reduce((t,d)=>t+number(d.ventas),0))*100,
      ahorroCents:Math.round(dias.reduce((t,d)=>t+ahorroDe(d),0))*100,sobranteCents:renglon(lb,'sobrante')*100,
      fiadoCents:fiado*100,creditoCents:credito*100,enPlataCents:(lb.quedo-fiado+credito)*100,
      metodos:{efectivo:renglon(lb,'efectivo')*100,sinpe:renglon(lb,'sinpe')*100,tarjeta:renglon(lb,'tarjeta')*100},comisionCents:renglon(lb,'comision')*100};
  }
  // ¿A qué renglón del Cierre pertenece un movimiento?
  const DEL_MOTOR={'comision_datáfono':'comision',gastos_fijos:'fijos',reserva:'fijos',salarios:'salarios',gastos_variables:'varios',retiros:'retiros',rebajos:'rebajos',cuentas_por_pagar:'abonos',sobrante:'sobrante'};
  function renglonDe(m){
    const x=/^motor\|[^|]+\|(.+)$/.exec(m.sourceId||'');if(x)return DEL_MOTOR[x[1]]||'otro';
    if(m.tipo==='venta')return m.metodo||'otros';
    if(m.cuenta==='bodega')return 'bodega';
    if(m.cuenta==='inventario'||m.cuenta==='transporte')return 'compras';
    if(m.cuenta==='mermas')return 'desechos';
    return 'otro';
  }
  // Los movimientos contra el Cierre, renglón por renglón. Lo que no calza sale con su nombre y su monto: nunca se tapa.
  function cotejar(movs,dias){
    const C=window.Cierres,R=C&&typeof C.renglones==='function'?C.renglones((dias||[]).filter(Boolean)):[];
    const suma={},n={};
    movs.forEach(m=>{if(!m.affectsResult)return;const k=renglonDe(m);suma[k]=(suma[k]||0)+m.amountCents;n[k]=(n[k]||0)+1;});
    const out=[];
    R.forEach(r=>{
      const dif=r.s*r.v*100-(suma[r.k]||0);delete suma[r.k];
      if(Math.abs(dif)>(n[r.k]||0)/2+1)out.push({k:r.k,t:r.t,cents:Math.round(dif)});   // medio céntimo por movimiento es redondeo
    });
    Object.keys(suma).forEach(k=>{if(suma[k])out.push({k,t:'Anotado solo en Finanzas',cents:-suma[k]});});
    return {calza:!out.length,renglones:out,cents:out.reduce((t,x)=>t+x.cents,0)};
  }
  // Un día o una semana que se bloqueó: lo que decía ese día contra lo que dice la cuenta ahora.
  function bloqueo(c,ahora){
    if(!c||!c.snapshot)return null;
    const antes=number(c.snapshot.resultCents);
    return {status:c.status,antesCents:antes,cambio:antes!==ahora,otraCuenta:c.snapshot.cuenta!=='cierre'};
  }
  function daySummary(date,dia){
    const d=dia||dayData(date),r=reconcileDay(date,d),movs=list({fecha:date}),c=cuentaCierre(d?[d]:[]);
    const cajon=d&&number(d.cajaEsperada)&&typeof clEnCajon==='function'?cents(clEnCajon(d)):null;
    return Object.assign({fecha:date},c,{cashCents:cajon||0,cajonCents:cajon,reconciliation:r,movimientos:movs,cotejo:cotejar(movs,d?[d]:[]),bloqueo:bloqueo(state.closes.days[date],c.resultCents)});
  }
  function periodSummary(from,to,semana){
    const dias=diasDelCierre(from,to,semana),movs=list({desde:from,hasta:to}),c=cuentaCierre(dias);
    return Object.assign({from,to},c,{cashCents:c.enPlataCents,movimientos:movs,days:dias.map(d=>reconcileDay(d.date,d)),bloqueo:to===dayAdd(from,6)?bloqueo(state.closes.weeks[from],c.resultCents):null});
  }
  function validationDay(date,dia){
    const s=daySummary(date,dia),issues=[...(s.reconciliation.issues||[])];
    const cierre=state.closes.days[date],colones=c=>'₡'+money(Math.abs(c));
    if(cierre&&cierre.status==='reabierto_revision')issues.push('El cierre fue modificado después de bloquearse; requiere revisión y nuevo bloqueo');
    if(!s.movimientos.length)issues.push('No hay movimientos para cerrar');
    if(s.reconciliation.faltanteCents)issues.push(`Diferencia de caja: faltan ${colones(s.reconciliation.faltanteCents)}`);
    if(s.reconciliation.sobranteCents)issues.push(`Diferencia de caja: hay ${colones(s.reconciliation.sobranteCents)} de más`);
    if(s.sinExplicarCents)issues.push(`Hay ${colones(s.sinExplicarCents)} sin explicar`);
    return {ok:issues.length===0,issues,summary:s};
  }
  function closeDay(date,opts){
    date=isoDate(date);const dia=dayData(date);syncDay(date,dia);const v=validationDay(date,dia);if(!v.ok){const e=new Error('El día no está listo para bloquearse');e.issues=v.issues;throw e;}
    const actor=opts?.actor||'usuario',old=state.closes.days[date];
    state.closes.days[date]={status:'bloqueado',fecha:date,lockedAt:isoNow(),actor,snapshot:{revenueCents:v.summary.revenueCents,expensesCents:v.summary.expensesCents,resultCents:v.summary.resultCents,cashCents:v.summary.cashCents,reconciliation:clone(v.summary.reconciliation),cuenta:'cierre'},version:VERSION};
    state.movements.filter(m=>m.fecha===date&&m.estado==='confirmado').forEach(m=>{m.locked=true;});
    audit(old?'reabrir_y_bloquear_dia':'bloquear_dia',actor,opts?.motivo||'Cierre diario aprobado',{fecha:date,antes:old||null,despues:state.closes.days[date]});persist(state);return clone(state.closes.days[date]);
  }
  function validationWeek(start,semana){
    start=monday(start);const days=weekDays(start),issues=[],motor=semana&&semana.perDay?semana.perDay:semanaMotor(start);
    days.forEach(f=>{const v=validationDay(f,motor.find(d=>d.date===f));if(!state.closes.days[f]||state.closes.days[f].status!=='bloqueado')issues.push(`${f}: día no bloqueado`);v.issues.forEach(x=>issues.push(`${f}: ${x}`));});
    const p=periodSummary(start,dayAdd(start,6),semana);if(p.resultCents<0)issues.push('La semana tiene pérdida; no se puede distribuir');
    return {ok:issues.length===0,issues,summary:p};
  }
  function closeWeek(start,opts){
    start=monday(start);const v=validationWeek(start);if(!v.ok){const e=new Error('La semana no está lista para bloquearse');e.issues=v.issues;throw e;}
    const actor=opts?.actor||'usuario',key=start,old=state.closes.weeks[key];
    state.closes.weeks[key]={status:'bloqueada',inicio:key,fin:dayAdd(key,6),lockedAt:isoNow(),actor,snapshot:{revenueCents:v.summary.revenueCents,expensesCents:v.summary.expensesCents,resultCents:v.summary.resultCents,cashCents:v.summary.cashCents,partners:clone(state.settings.partners),cuenta:'cierre'},version:VERSION};
    audit(old?'reabrir_y_bloquear_semana':'bloquear_semana',actor,opts?.motivo||'Cierre semanal aprobado',{inicio:key,antes:old||null,despues:state.closes.weeks[key]});persist(state);return clone(state.closes.weeks[key]);
  }
  function reverse(id,opts){
    const old=find(id);if(!old)throw new Error('Movimiento no encontrado');
    if(old.estado==='anulado')return clone(old);
    const rev=append({fecha:isoDate(new Date()),tipo:'reverso',cuenta:old.cuenta,monto:-crc(old.amountCents),metodo:old.metodo,origen:'Ajuste autorizado',origenId:id,responsable:opts?.actor||'',justificacion:opts?.motivo||'Reverso del movimiento '+id,affectsResult:old.affectsResult,affectsCash:old.affectsCash,metadata:{reversalOf:id}},{actor:opts?.actor,motivo:opts?.motivo||'Reverso'});
    old.estado='anulado';old.reversedBy=rev.id;old.updatedAt=isoNow();audit('anular_movimiento',opts?.actor,'Reverso documentado',{original:id,reverso:rev.id});persist(state);return rev;
  }
  function setSettings(patch,opts){
    const before=clone(state.settings);state.settings=Object.assign({},state.settings,patch||{});if(patch&&patch.partners)state.settings.partners=Object.assign({},before.partners,patch.partners);audit('cambiar_parametros',opts?.actor,'Parámetros financieros editables',{antes:before,despues:state.settings});persist(state);return clone(state.settings);
  }
  function bankTransaction(input,opts){
    const x=input||{},source='bank|'+(x.id||x.referencia||x.reference||[x.fecha,x.cuenta,x.monto,x.descripcion].join('|'));
    const id=x.id||idFor(source),amount=x.amountCents!=null?Math.round(number(x.amountCents)):cents(x.monto||x.amount);
    const t={id,sourceId:source,fecha:isoDate(x.fecha||x.date||new Date()),cuenta:String(x.cuenta||'sinpe'),amountCents:amount,descripcion:String(x.descripcion||x.description||''),referencia:String(x.referencia||x.reference||''),estado:String(x.estado||'pendiente'),origen:String(x.origen||'Importación bancaria'),createdAt:x.createdAt||isoNow(),updatedAt:isoNow()};
    const i=state.banks.transactions.findIndex(y=>y&&y.id===id),old=i>=0?state.banks.transactions[i]:null;
    if(old){t.createdAt=old.createdAt;state.banks.transactions[i]=t;audit('actualizar_movimiento_bancario',opts?.actor,'Importación idempotente',{id,antes:old,despues:t});}
    else{state.banks.transactions.push(t);audit('crear_movimiento_bancario',opts?.actor,'Movimiento de banco importado',{movimiento:t});}
    persist(state);return clone(t);
  }
  function importBankCsv(text,opts){
    const rows=String(text||'').split(/\r?\n/).map(x=>x.trim()).filter(Boolean),out=[];
    if(!rows.length)return{importados:0,errores:['Archivo vacío']};
    const sep=rows[0].includes(';')?';':',';
    const parse=line=>line.split(sep).map(x=>x.trim().replace(/^"|"$/g,''));
    const head=parse(rows[0]).map(x=>x.toLowerCase());
    const at=(names,def)=>{const i=head.findIndex(x=>names.some(n=>x.includes(n)));return i>=0?i:def;};
    const fi=at(['fecha','date'],0),mi=at(['monto','importe','amount','credit','debit'],1),di=at(['descrip','concept','detalle'],2),ri=at(['refer','document','id'],3);
    rows.slice(1).forEach((line,n)=>{const v=parse(line),raw=String(v[mi]||'').replace(/[^0-9,.-]/g,'').replace(/\.(?=\d{3}(?:\D|$))/g,'').replace(',','.');const amount=Number(raw);if(!v[fi]||!Number.isFinite(amount)){return;}try{out.push(bankTransaction({id:v[ri]||undefined,fecha:v[fi],monto:amount,descripcion:v[di]||'',referencia:v[ri]||'',cuenta:opts?.cuenta||'sinpe'},{actor:opts?.actor||'usuario'}));}catch(e){}});
    return{importados:out.length,errores:[]};
  }
  function bankSummary(from,to){
    const tx=state.banks.transactions.filter(t=>(!from||t.fecha>=from)&&(!to||t.fecha<=to));
    const matched=tx.filter(t=>state.banks.matches[t.id]);
    return {transactions:clone(tx),pending:clone(tx.filter(t=>!state.banks.matches[t.id])),matched:clone(matched),importedCents:tx.reduce((s,t)=>s+t.amountCents,0),pendingCents:tx.filter(t=>!state.banks.matches[t.id]).reduce((s,t)=>s+t.amountCents,0)};
  }
  function partnerSummary(until){
    try{
      const p=window.Plata&&window.Plata.estado?window.Plata.estado(until):null;
      if(!p)return{available:false,partners:[]};
      const ids=['jefes','roger','joseph'];
      return{available:true,partners:ids.map(id=>({id,n:(window.Plata.NOMBRE||{})[id]||id,adelantado:number(p.bolsillo&&p.bolsillo[id]),devuelto:number(p.devuelto&&p.devuelto[id]),pendiente:Math.max(0,number(p.bolsillo&&p.bolsillo[id])-number(p.devuelto&&p.devuelto[id])),parte:number(p.cuentas&&p.cuentas[id])}))};
    }catch(e){return{available:false,partners:[]};}
  }
  function matchBank(bankId,sourceId,opts){
    const tx=state.banks.transactions.find(t=>t.id===bankId);if(!tx)throw new Error('Movimiento bancario no encontrado');
    const mov=find(sourceId);if(!mov)throw new Error('Movimiento ARAMO no encontrado');
    state.banks.matches[bankId]={sourceId,at:isoNow(),actor:opts?.actor||'usuario'};tx.estado='conciliado';tx.updatedAt=isoNow();audit('conciliar_banco',opts?.actor,'Asociación manual verificada',{bankId,sourceId});persist(state);return clone(tx);
  }
  // Recibe céntimos internos y los convierte únicamente para mostrar; no
  // vuelve a pasar por cents(), porque eso inflaría cada importe 100×.
  function money(c){const n=number(c)/100;return n.toLocaleString('es-CR',{minimumFractionDigits:(Math.abs(number(c))%100?2:0),maximumFractionDigits:2});}
  function exportData(){return clone(state);}
  window.Finanzas={version:VERSION,namespace:NS,cents,crc,money,estado:()=>clone(state),lista:list,sum,append,reverse,sincronizar:sync,syncDay,alDia,daySummary,periodSummary,diasDelCierre,cotejar,bloqueo,reconcileDay,validationDay,validationWeek,closeDay,closeWeek,setSettings,bankTransaction,importBankCsv,bankSummary,matchBank,partnerSummary,exportData,weekDays,monday,dayAdd,fuente:sourcePresent};
})();
