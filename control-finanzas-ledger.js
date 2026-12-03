// control-finanzas-ledger.js — motor financiero central de ARAMO.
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
  function persist(next){
    state=next||state;
    try{localStorage.setItem(NS,JSON.stringify(state));}catch(e){console.error('Finanzas: no se pudo guardar',e);}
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
  function upsert(input,source,opts){
    const m=normalize(input,source),i=state.movements.findIndex(x=>x&&x.id===m.id),old=i>=0?state.movements[i]:null;
    if(old&&igual(old,m))return old;                       // sin cambios: nada que anotar ni guardar
    if(old&&old.locked&&!opts?.force){
      if(!igual(old,m)){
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
      if(!m||m.estado==='anulado'||m.estado==='suprimido_por_manual')return false;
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
  function addManual(date,field,amount,tipo,cuenta,opts){
    if(!number(amount))return null;
    const source='manual|'+date+'|'+field;
    return upsertAuto({fecha:date,tipo,cuenta,monto:amount,metodo:opts?.metodo||'',origen:'Control · dato manual',origenId:source,justificacion:opts?.justificacion||'Dato conservado de la hoja de Control',affectsResult:opts?.affectsResult!==false,affectsCash:opts?.affectsCash===true,metadata:{campo:field}},source,false);
  }
  function syncDay(date){
    const d=dayData(date),raw=rawFor(date),pu=window.AramoPuente||null;
    const pos=pu&&pu.pos?pu.pos(date,tiendaActual):null;
    const lines=pu&&pu.lineas?pu.lineas(date,tiendaActual)||[]:[];
    const posResponsables=pu&&pu.tiquetes?[...new Set((pu.tiquetes(date,tiendaActual)||[]).map(t=>String(t&&t.c||'').trim()).filter(Boolean))].join(', '):'';
    const now=new Date().toISOString();
    // El POS usa los nombres de pago completos; la hoja histórica usa
    // `cash`/`card`. Mantener ambos nombres explícitos evita que efectivo y
    // tarjeta se pierdan al sincronizar el resumen diario.
    const methods=[['efectivo','efectivo','cash'],['sinpe','sinpe','sinpe'],['tarjeta','tarjeta','card'],['fiado','fiado','fiado'],['otros','otros','otros']];
    if(pos&&pos.ventas){
      methods.forEach(([method,posKey,rawKey])=>{
        const amount=number(pos.ventas[posKey]);if(!amount)return;
        const manual=number(raw[rawKey]);
        upsertAuto({fecha:date,tipo:'venta',cuenta:'ventas',monto:amount,metodo:method,origen:'POS',origenId:'pos|'+date+'|venta|'+method,responsable:posResponsables||'POS',justificacion:'Resumen diario publicado por POS',affectsResult:true,affectsCash:method!=='fiado',metadata:{tiquetes:pos.n||0,at:pos.at||''}},'pos|'+date+'|venta|'+method,manual>0);
      });
      if(number(pos.descuentos))upsertAuto({fecha:date,tipo:'descuento',cuenta:'descuentos',monto:-number(pos.descuentos),origen:'POS',origenId:'pos|'+date+'|descuentos',justificacion:'Descuentos informados por POS (ya rebajados de las ventas)',affectsResult:false,affectsCash:false},'pos|'+date+'|descuentos');
      if(number(pos.desechos))upsertAuto({fecha:date,tipo:'merma',cuenta:'mermas',monto:-number(pos.desechos),origen:'POS',origenId:'pos|'+date+'|desechos',justificacion:'Desechos informados por POS (ya están en las compras)',affectsResult:false,affectsCash:false},'pos|'+date+'|desechos');
    }
    lines.forEach(l=>{
      // Las líneas p:* son el detalle de las ventas del POS. Se muestran en
      // Control, pero el ingreso positivo se registra arriba desde pos.ventas;
      // nunca deben entrar aquí como un gasto de transporte.
      if(/^p:/.test(String(l&&l.id||''))){
        const stale='puente|'+l.id;
        if(find(idFor(stale)))upsertAuto({fecha:date,tipo:'venta',cuenta:'ventas',monto:0,metodo:l.campo||'',origen:'POS',origenId:l.id,justificacion:'Corrección: la venta POS se registra como ingreso',affectsResult:false,affectsCash:false},stale,true);
        return;
      }
      const amount=number(l.monto);if(!amount)return;
      const purchase=/^c:/.test(l.id),travel=/^g:/.test(l.id),manualField=l.campo&&number(raw[l.campo]);
      const manualPurchaseOverride=number(raw.compras)>0||number(raw.grupoInversion)>0||number(raw.comprasCredito)>0;
      const source='puente|'+l.id;
      upsertAuto({fecha:date,tipo:purchase?'compra':'gasto',cuenta:purchase?'inventario':'transporte',monto:-amount,metodo:l.campo||'',origen:l.origen||'Cierre de compras',origenId:l.id,responsable:l.firma||'',justificacion:(l.titulo||'Compra')+' · datos del cierre',affectsResult:true,affectsCash:!/(credito|cuenta)/i.test(String(l.pago||l.campo||'')),metadata:{proveedor:l.titulo||'',items:l.items||[],firma:l.firma||'',viaje:travel}},source,manualField>0||manualPurchaseOverride);
    });
    // Lo escrito a mano tiene prioridad en la hoja actual. Se conserva como
    // movimiento separado; las fuentes automáticas que chocan quedan visibles
    // como suprimidas, nunca se eliminan.
    [['cash','venta','ventas','efectivo',true],['sinpe','venta','ventas','sinpe',true],['card','venta','ventas','tarjeta',true],['otros','venta','ventas','otros',true],['bodega','ingreso_interno','bodega','',true],['compras','compra','inventario','',false],['grupoInversion','aporte_inventario','inventario','',false],['comprasCredito','compra_credito','inventario','credito',false],['desechos','merma','mermas','',false]].forEach(x=>addManual(date,x[0],number(raw[x[0]]),x[1],x[2],{metodo:x[3],affectsCash:x[4],affectsResult:true}));
    if(d){
      const fee=Math.max(0,number(d.manual?.card)-number(d.datafonoNeto));
      const reserve=(d.gastosDet&&Array.isArray(d.gastosDet.items)?d.gastosDet.items.filter(x=>x&&x.id==='savings').reduce((t,x)=>t+number(x.monto),0):(!d.gastosDet&&typeof data!=='undefined'&&data.settings?number(data.settings.savings)/7:0));
      const fixedOperational=Math.max(0,number(d.fixedTotal)-reserve);
      [['comision_datáfono',fee,'comision_bancaria'],['gastos_fijos',fixedOperational,'gastos_operativos'],['salarios',d.salarioTotal,'salarios'],['gastos_variables',d.gastosVarios,'gastos_operativos'],['rebajos',d.rebajoTotal,'responsabilidades'],['cuentas_por_pagar',d.cuentaXpagarTotal,'obligaciones'],['retiros',d.retirosGasto,'retiros']].forEach(x=>{
        if(number(x[1]))upsertAuto({fecha:date,tipo:x[0]==='cuentas_por_pagar'?'obligacion':'gasto',cuenta:x[2],monto:-number(x[1]),origen:'Motor de Control',origenId:'motor|'+date+'|'+x[0],justificacion:'Cálculo derivado del cierre diario; revisar pago y soporte',affectsResult:true,affectsCash:x[0]==='retiros'},'motor|'+date+'|'+x[0]);
      });
      if(reserve)upsertAuto({fecha:date,tipo:'reserva',cuenta:'reservas',monto:-reserve,origen:'Motor de Control',origenId:'motor|'+date+'|reserva',justificacion:'Ahorro/reserva separado de la utilidad operativa',affectsResult:false,affectsCash:true},'motor|'+date+'|reserva');
    }
    // Aportes, reembolsos y transferencias entre socios no son ventas ni
    // gastos operativos. Se conservan en el mismo libro para que la deuda
    // patrimonial nunca se confunda con la utilidad.
    if(typeof data!=='undefined'&&Array.isArray(data.plata))data.plata.filter(m=>m&&m.f===date).forEach(m=>{
      const v=number(m.monto);if(!v)return;
      const esAporte=m.t==='pone',esDev=m.t==='devuelve',esPaso=m.t==='paso';
      const amount=esDev?-v:esAporte?v:0;if(!amount&&!esPaso)return;
      const source='socio|'+m.id;
      upsertAuto({fecha:date,tipo:esAporte?'aporte_socio':esDev?'reembolso_socio':'transferencia_socio',cuenta:esAporte?'capital_socios':esDev?'obligaciones_socios':'movimientos_patrimoniales',monto:amount,metodo:m.metodo||'',origen:'Plata de socios',origenId:m.id,responsable:m.de||m.a||'',justificacion:m.nota||'Movimiento patrimonial documentado',affectsResult:false,affectsCash:esAporte||esDev,metadata:{de:m.de||'',a:m.a||'',para:m.para||''}},source);
    });
    reconcileDay(date,d);
    return {date,at:now,movimientos:state.movements.filter(m=>m.fecha===date).length};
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
    const diff=counted==null?null:counted-expected;
    const issues=[];
    if(!movs.length)issues.push('No hay movimientos sincronizados');
    if(d&&d.cajaPendingConfirm)issues.push('Hay una caja pendiente de confirmar');
    if(segs.some(s=>!s.turno||s.turno.cierre==null))issues.push('Falta contar uno o más turnos');
    const status=diff==null?'sin_contar':diff===0?'cuadra':diff<0?'faltante':'sobrante';
    state.reconciliations[date]={fecha:date,updatedAt:isoNow(),cashInCents:cashIn,cashOutCents:cashOut,expectedCents:expected,countedCents:counted,differenceCents:diff,status,responsables:[...new Set(responsables)],issues};
    return state.reconciliations[date];
  }
  function sync(opts){
    const h=isoDate(new Date()),from=opts?.desde||dayAdd(h,-90),to=opts?.hasta||h;
    let n=0;for(let f=from;f<=to;f=dayAdd(f,1)){syncDay(f);n++;}
    state.sync={lastAt:isoNow(),days:n,desde:from,hasta:to};audit('sincronizar',opts?.actor||'sistema','Reconstrucción idempotente desde las fuentes actuales',{desde:from,hasta:to,dias:n});persist(state);return {days:n,from,to};
  }
  function daySummary(date){
    const r=state.reconciliations[date]||reconcileDay(date,dayData(date));
    const movs=list({fecha:date});
    const revenue=movs.filter(m=>m.affectsResult&&m.amountCents>0).reduce((t,m)=>t+m.amountCents,0);
    const expenses=-movs.filter(m=>m.affectsResult&&m.amountCents<0).reduce((t,m)=>t+m.amountCents,0);
    const result=revenue-expenses;
    const cash=movs.filter(m=>m.affectsCash).reduce((t,m)=>t+m.amountCents,0);
    return {fecha:date,revenueCents:revenue,expensesCents:expenses,resultCents:result,cashCents:cash,reconciliation:r,movimientos:movs};
  }
  function periodSummary(from,to){
    const movs=list({desde:from,hasta:to}),revenue=movs.filter(m=>m.affectsResult&&m.amountCents>0).reduce((t,m)=>t+m.amountCents,0),expenses=-movs.filter(m=>m.affectsResult&&m.amountCents<0).reduce((t,m)=>t+m.amountCents,0);
    const cash=movs.filter(m=>m.affectsCash).reduce((t,m)=>t+m.amountCents,0);
    const days=weekDays(monday(from)).filter(f=>f>=from&&f<=to).map(f=>state.reconciliations[f]||reconcileDay(f,dayData(f)));
    return {from,to,revenueCents:revenue,expensesCents:expenses,resultCents:revenue-expenses,cashCents:cash,movimientos:movs,days};
  }
  function validationDay(date){
    const s=daySummary(date),issues=[...(s.reconciliation.issues||[])];
    const cierre=state.closes.days[date];
    if(cierre&&cierre.status==='reabierto_revision')issues.push('El cierre fue modificado después de bloquearse; requiere revisión y nuevo bloqueo');
    if(!s.movimientos.length)issues.push('No hay movimientos para cerrar');
    if(s.reconciliation.status==='faltante'||s.reconciliation.status==='sobrante')issues.push(`Diferencia de caja: ${crc(s.reconciliation.differenceCents)} colones`);
    return {ok:issues.length===0,issues,summary:s};
  }
  function closeDay(date,opts){
    date=isoDate(date);const v=validationDay(date);if(!v.ok){const e=new Error('El día no está listo para bloquearse');e.issues=v.issues;throw e;}
    const actor=opts?.actor||'usuario',old=state.closes.days[date];
    state.closes.days[date]={status:'bloqueado',fecha:date,lockedAt:isoNow(),actor,snapshot:{revenueCents:v.summary.revenueCents,expensesCents:v.summary.expensesCents,resultCents:v.summary.resultCents,cashCents:v.summary.cashCents,reconciliation:clone(v.summary.reconciliation)},version:VERSION};
    state.movements.filter(m=>m.fecha===date&&m.estado==='confirmado').forEach(m=>{m.locked=true;});
    audit(old?'reabrir_y_bloquear_dia':'bloquear_dia',actor,opts?.motivo||'Cierre diario aprobado',{fecha:date,antes:old||null,despues:state.closes.days[date]});persist(state);return clone(state.closes.days[date]);
  }
  function validationWeek(start){
    start=monday(start);const days=weekDays(start),issues=[];days.forEach(f=>{const v=validationDay(f);if(!state.closes.days[f]||state.closes.days[f].status!=='bloqueado')issues.push(`${f}: día no bloqueado`);v.issues.forEach(x=>issues.push(`${f}: ${x}`));});
    const p=periodSummary(start,dayAdd(start,6));if(p.resultCents<0)issues.push('La semana tiene pérdida; no se puede distribuir');
    return {ok:issues.length===0,issues,summary:p};
  }
  function closeWeek(start,opts){
    start=monday(start);const v=validationWeek(start);if(!v.ok){const e=new Error('La semana no está lista para bloquearse');e.issues=v.issues;throw e;}
    const actor=opts?.actor||'usuario',key=start,old=state.closes.weeks[key];
    state.closes.weeks[key]={status:'bloqueada',inicio:key,fin:dayAdd(key,6),lockedAt:isoNow(),actor,snapshot:{revenueCents:v.summary.revenueCents,expensesCents:v.summary.expensesCents,resultCents:v.summary.resultCents,cashCents:v.summary.cashCents,partners:clone(state.settings.partners)},version:VERSION};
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
  window.Finanzas={version:VERSION,namespace:NS,cents,crc,money,estado:()=>clone(state),lista:list,sum,append,reverse,sincronizar:sync,syncDay,daySummary,periodSummary,reconcileDay,validationDay,validationWeek,closeDay,closeWeek,setSettings,bankTransaction,importBankCsv,bankSummary,matchBank,partnerSummary,exportData,weekDays,monday,dayAdd,fuente:sourcePresent};
})();
