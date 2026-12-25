// control-finanzas.js — tablero y asistentes del motor financiero central.
(function(){
  'use strict';
  if(!window.Finanzas)return;
  const money=c=>`${c<0?'−':''}₡${window.Finanzas.money(Math.abs(c||0))}`;
  const pct=c=>`${Number(c||0).toLocaleString('es-CR',{maximumFractionDigits:2})}%`;
  const esc0=s=>typeof esc==='function'?esc(s):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const actor=()=>{try{return window.CX&&CX.quien?CX.quien().n||'socio':'socio';}catch(e){return'socio';}};
  const dateLabel=f=>{try{return new Date(f+'T12:00:00').toLocaleDateString('es-CR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}catch(e){return f;}};
  const day=()=>window.CX&&CX.api&&CX.api.dia?CX.api.dia():null;
  const week=()=>window.CX&&CX.api&&CX.api.semana?CX.api.semana():null;
  const notify=(t,o)=>window.AramoUI&&AramoUI.aviso?AramoUI.aviso(t,o):alert(t);
  const renderMoney=(c,cl='')=>`<strong class="fin-amount ${cl}">${money(c)}</strong>`;
  function card(label,value,sub,cl){return `<div class="fin-kpi ${cl||''}"><span>${esc0(label)}</span>${value==null?'<strong class="fin-amount">—</strong>':renderMoney(value)}<small>${esc0(sub||'')}</small></div>`;}
  function status(r){
    const map={cuadra:['Cuadra','bien'],sin_contar:['Sin contar','pend'],faltante:['Faltante','mal'],sobrante:['Sobrante','ojo']};
    const x=map[r?.status]||['Pendiente','pend'];return `<span class="fin-status ${x[1]}">${x[0]}</span>`;
  }
  const NOM={reservas:'Ahorro',caja_de_mas:'Efectivo de más en la caja',comision_bancaria:'Comisión del datáfono',fiado_sin_cliente:'Fiado sin cliente'};   // los mismos nombres del Cierre
  const PAGO={sinpe:'SINPE',comprasEfectivo:'efectivo',comprasSinpe:'SINPE',comprasTarjeta:'tarjeta',comprasUber:'Uber',comprasCredito:'se debe',credito:'se debe',uber:'Uber'};
  function rows(movs){
    if(!movs.length)return '<p class="fin-empty">Todavía no hay movimientos sincronizados.</p>';
    return `<div class="fin-mov-list">${movs.slice().sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,120).map(m=>`<div class="fin-mov ${m.amountCents<0?'salida':'entrada'}"><div><b>${esc0(NOM[m.cuenta]||m.cuenta.replaceAll('_',' '))}</b><small>${esc0(m.origen)}${m.metodo?' · '+esc0(PAGO[m.metodo]||m.metodo):''}${m.responsable?' · '+esc0(m.responsable):''}${m.affectsResult===false?' · solo para saber, no suma':''}</small></div><strong>${m.amountCents<0?'−':''}${money(Math.abs(m.amountCents))}</strong></div>`).join('')}</div>`;
  }
  function checks(v){return v.issues.length?`<div class="fin-alert fin-alert-warn"><b>Antes de bloquear:</b><ul>${v.issues.slice(0,8).map(x=>`<li>${esc0(x)}</li>`).join('')}</ul>${v.issues.length>8?`<small>y ${v.issues.length-8} observaciones más</small>`:''}</div>`:'<div class="fin-alert fin-alert-ok">✓ Todos los controles necesarios están listos.</div>';}
  // «Es la misma del Cierre»: lo que antes hacía que Finanzas diera otro número (el ahorro y lo de más en la caja) queda dicho.
  function cuentaNota(s,ver){
    const p=[];
    if(s.ahorroCents)p.push(`ya resta el ahorro (${money(s.ahorroCents)})`);
    if(s.sobranteCents)p.push(`ya suma lo de más en la caja (${money(s.sobranteCents)})`);
    const mal=s.sinExplicarCents?`<div class="fin-alert fin-alert-warn fin-sin"><b>Hay ${money(Math.abs(s.sinExplicarCents))} sin explicar</b><small>Lo que entró menos lo que se fue no da la ganancia. Mirá «Cada colón».</small></div>`:'';
    return `<div class="fin-cuenta"><p>Es la misma del Cierre${p.length?': '+p.join(' y '):''}.</p><button type="button" class="cx-enlace" data-cx="ir" data-v="${ver}">${ver==='resultado'?'Ver cada colón':'Ver la semana completa'}</button></div>${mal}${bloqueado(s.bloqueo,s.resultCents)}`;
  }
  // Un día o una semana que ya se había bloqueado: lo que decía entonces se conserva y se explica, no se cambia callado.
  function bloqueado(b,ahora){
    if(!b||!b.cambio)return '';
    return `<div class="fin-alert fin-alert-warn"><b>Cuando se bloqueó decía ${money(b.antesCents)}</b><small>${b.otraCuenta?'Esa cuenta no restaba el ahorro ni veía todo lo anotado en el Control.':'Después cambió algo de esos días.'} La del Cierre es ${money(ahora)}.</small></div>`;
  }
  // Los movimientos son el detalle de esa misma cuenta: o la suman exacto, o se dice qué falta.
  function cotejoHTML(s){
    const c=s.cotejo;if(!c||!s.movimientos.length)return '';
    if(c.calza)return '<div class="fin-alert fin-alert-ok fin-cotejo">✓ Suman exacto la ganancia del día.</div>';
    const reabierto=s.bloqueo&&s.bloqueo.status!=='bloqueado';
    return `<div class="fin-alert fin-alert-warn fin-cotejo"><b>${money(Math.abs(c.cents))} sin explicar entre estos movimientos y el Cierre</b><ul>${c.renglones.map(x=>`<li>${esc0(x.t)}: ${money(x.cents)}</li>`).join('')}</ul>${reabierto?'<small>Este día se bloqueó y después cambió: los movimientos quedaron como estaban.</small>':''}</div>`;
  }
  function inventorySnapshot(from,to,semana){
    const empty={available:false,cost:0,waste:0,margin:0,profit:0,pending:0,missing:[],losses:[],suggestions:[]};
    try{
      const P=window.Productos;if(!P||typeof P.rango!=='function')return empty;
      const r=P.rango(from,to,semana),tot=r&&r.tot||{},rows=Array.isArray(r&&r.filas)?r.filas:[],best=new Map();
      const consider=(name,item,fallbackProvider)=>{
        const product=String(name||item&&item.t||'').trim(),provider=String(item&&item.prov||fallbackProvider||'').trim(),price=Number(item&&item.precio),unit=String(item&&item.u||'').trim();
        if(!product||!provider||!(price>0))return;
        const key=(product.toLowerCase()+'|'+unit.toLowerCase()),old=best.get(key);
        if(!old||price<old.price)best.set(key,{product,unit,provider,price});
      };
      rows.forEach(row=>{
        const name=String(row.n||row.id||'').trim();
        const items=row.compra&&Array.isArray(row.compra.items)?row.compra.items:[];
        items.forEach(item=>consider(name||item.t,{...item,u:item.u||row.u},item.prov));
      });
      if(window.Compras&&typeof window.Compras.costos==='function')window.Compras.costos(from,to).forEach(item=>consider(item.t,item,item.prov));
      return {available:true,cost:Number(tot.costo)||0,waste:Number(tot.desecho)||0,margin:Number(tot.margen)||0,profit:Number(tot.ganancia)||0,pending:Number(tot.pend)||0,
        missing:((r&&r.faltaCosto)||[]).slice(0,8).map(x=>x.n||x.id),losses:((r&&r.pierden)||[]).slice(0,5).map(x=>({n:x.n||x.id,amount:Number(x.margen)||0})),suggestions:[...best.values()].sort((a,b)=>a.product.localeCompare(b.product)||a.price-b.price).slice(0,8)};
    }catch(e){console.warn('Finanzas: resumen de inventario',e);return empty;}
  }
  function inventoryBlock(inv){
    if(!inv.available)return '<section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">INVENTARIO Y COMPRAS</span><h2>Datos pendientes</h2></div></div><div class="fin-alert fin-alert-warn">El módulo de Productos todavía no está disponible en este dispositivo. Las ventas y cierres financieros sí siguen guardándose.</div></section>';
    const missing=inv.missing.length?`<div class="fin-alert fin-alert-warn"><b>Falta costo:</b> ${inv.missing.map(esc0).join(', ')}${inv.missing.length>=8?' y más':''}. No se inventa la utilidad de esos productos.</div>`:'<div class="fin-alert fin-alert-ok">✓ Todos los productos vendidos tienen costo registrado.</div>';
    const losing=inv.losses.length?`<div class="fin-subpanel"><b>Productos vendidos bajo costo</b>${inv.losses.map(x=>`<div class="fin-price-row"><span>${esc0(x.n)}</span><strong class="fin-negative">${money(Finanzas.cents(x.amount))}</strong></div>`).join('')}</div>`:'';
    const suggestions=inv.suggestions.length?`<div class="fin-subpanel"><b>Proveedor más barato registrado</b><small class="fin-muted">Se calcula con precios de compras/facturas guardados; cada precio queda asociado a su proveedor.</small>${inv.suggestions.map(x=>`<div class="fin-price-row"><span><b>${esc0(x.product)}</b><small>${esc0(x.unit||'unidad')} · ${esc0(x.provider)}</small></span><strong>${money(Finanzas.cents(x.price))}</strong></div>`).join('')}</div>`:'<div class="fin-subpanel"><b>Proveedor más barato</b><p class="fin-muted">Todavía no hay compras detalladas con proveedor y precio.</p></div>';
    return `<section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">INVENTARIO Y COMPRAS</span><h2>Costo real de la mercadería</h2><p>Semana actual · no se mezclan ventas, compras ni mermas.</p></div><span class="fin-status ${inv.pending?'pend':'bien'}">${inv.pending?`${money(Finanzas.cents(inv.pending))} pendientes de costear`:'Costos completos'}</span></div><div class="fin-kpis fin-kpis-small">${card('Costo vendido',Finanzas.cents(inv.cost),'facturas','out')}${card('Mermas',Finanzas.cents(inv.waste),'al costo','out')}${card('Margen bruto',Finanzas.cents(inv.margin),'antes de gastos','good')}${card('Ganancia de los productos',Finanzas.cents(inv.profit),'la misma de Productos','good')}</div><p class="fin-muted fin-prod">No es la ganancia de la semana: aquí se resta lo que costó lo vendido, no todo lo que se compró.</p>${missing}<div class="fin-grid-2">${suggestions}${losing}</div></section>`;
  }
  function auditBlock(st){
    const log=(Array.isArray(st&&st.audit)?st.audit:[]).slice().reverse().slice(0,10);
    if(!log.length)return '<section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">AUDITORÍA</span><h2>Sin eventos todavía</h2></div></div><p class="fin-muted">El libro empezará a registrar cada sincronización, cierre, importación y ajuste.</p></section>';
    return `<section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">AUDITORÍA</span><h2>Últimas acciones verificables</h2><p>Nada se borra: los cambios posteriores quedan como reversos o ajustes.</p></div><span class="fin-count">${st.audit.length} eventos</span></div><div class="fin-audit">${log.map(a=>{let at='';try{at=new Date(a.at).toLocaleString('es-CR',{dateStyle:'short',timeStyle:'short'});}catch(e){at=a.at||'';}return `<div class="fin-audit-row"><div><b>${esc0(String(a.accion||'evento').replaceAll('_',' '))}</b><small>${esc0(a.actor||'sistema')} · ${esc0(at)}</small></div><span>${esc0(a.motivo||'Sin motivo')}</span></div>`;}).join('')}</div></section>`;
  }
  function dashboard(){
    const d=day()||{date:new Date().toISOString().slice(0,10)},w=week()||{inicio:Finanzas.monday(d.date)};
    const motor=d.manual?d:undefined,sem=w.perDay?w:undefined;   // el día y la semana ya calculados: los mismos que pintan el Inicio y el Cierre
    if(motor&&d.date<=(typeof clDateISO==='function'?clDateISO(new Date()):d.date))Finanzas.alDia(d.date,motor);
    const ds=Finanzas.daySummary(d.date,motor),ps=Finanzas.periodSummary(w.inicio,Finanzas.dayAdd(w.inicio,6),sem),vd=Finanzas.validationDay(d.date,motor),vw=Finanzas.validationWeek(w.inicio,sem),st=Finanzas.estado();
    const closes=st.closes||{days:{},weeks:{}};const dayClosed=closes.days[d.date]?.status==='bloqueado',weekClosed=closes.weeks[w.inicio]?.status==='bloqueada';
    // lo que se les debe a los proveedores: el mismo «Por pagar» de Compras
    let porPagar=0;try{porPagar=window.Compras&&Compras.debeTotal?Finanzas.cents(Compras.debeTotal()):0;}catch(e){}
    const bancos=Finanzas.bankSummary(w.inicio,Finanzas.dayAdd(w.inicio,6));
    const socios=Finanzas.partnerSummary(d.date);
    const inventario=inventorySnapshot(w.inicio,Finanzas.dayAdd(w.inicio,6),sem),comisionPct=w.cardFeePct!=null?w.cardFeePct:(st.settings?.cardFeePct??5);
    return `${CX.api.barra()}${CX.api.tiraDias(true)}
      <section class="fin-head"><div><span class="fin-eyebrow">MOTOR FINANCIERO · ${esc0(TIENDA_NOMBRE)}</span><h1>Finanzas</h1><p>${esc0(dateLabel(d.date))} · todo movimiento tiene origen y trazabilidad.</p></div><div class="fin-actions"><button type="button" class="ui-btn ui-btn--secundario" data-cx="finanzas-sync">Sincronizar</button><button type="button" class="ui-btn ui-btn--secundario" data-cx="finanzas-export">Exportar libro</button></div></section>
      <div class="fin-kpis">${card('Entró',ds.revenueCents,'día','ing')}${card('Se fue',ds.expensesCents,'día','out')}${card('Ganancia',ds.resultCents,'día',ds.resultCents>=0?'good':'bad')}${card('En el cajón',ds.cajonCents,'lo mismo que en Caja','cash')}</div>
      ${cuentaNota(ds,'resultado')}
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">CIERRE DIARIO</span><h2>${esc0(dateLabel(d.date))}</h2></div>${status(ds.reconciliation)}</div><div class="fin-grid-3"><div><span>Efectivo esperado</span>${renderMoney(ds.reconciliation.expectedCents)}</div><div><span>Efectivo contado</span>${renderMoney(ds.reconciliation.countedCents)}</div><div><span>Diferencia</span>${renderMoney(ds.reconciliation.differenceCents,ds.reconciliation.differenceCents?'fin-diff':'')}${ds.reconciliation.faltanteCents&&ds.reconciliation.sobranteCents?`<small>faltan ${money(ds.reconciliation.faltanteCents)} y hay ${money(ds.reconciliation.sobranteCents)} de más</small>`:''}</div></div>${checks(vd)}<div class="fin-actions"><button type="button" class="ui-btn ui-btn--primario" data-cx="finanzas-close-day" ${dayClosed?'disabled':''}>${dayClosed?'Día bloqueado':'Bloquear día'}</button><span class="fin-muted">Bloquear conserva la foto y exige un reverso documentado para corregir.</span></div></section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">CIERRE SEMANAL</span><h2>Semana ${esc0(typeof clWeekNumber==='function'?clWeekNumber(w.inicio):w.inicio)}</h2><p>${esc0(w.inicio)} al ${esc0(Finanzas.dayAdd(w.inicio,6))}</p></div>${weekClosed?'<span class="fin-status bien">Bloqueada</span>':`<span class="fin-status ${vw.ok?'bien':'pend'}">${vw.ok?'Lista':'Revisión pendiente'}</span>`}</div><div class="fin-kpis fin-kpis-small">${card('Entró',ps.revenueCents,'semana','ing')}${card('Se fue',ps.expensesCents,'semana','out')}${card('Ganancia de la semana',ps.resultCents,'semana',ps.resultCents>=0?'good':'bad')}${card('De eso, ya es plata',ps.enPlataCents,ps.fiadoCents||ps.creditoCents?[ps.fiadoCents?`sin ${money(ps.fiadoCents)} de fiado`:'',ps.creditoCents?`con ${money(ps.creditoCents)} que se deben`:''].filter(Boolean).join(' y '):'nada fiado ni debido','cash')}</div>${cuentaNota(ps,'ganancia')}${checks(vw)}<div class="fin-actions"><button type="button" class="ui-btn ui-btn--primario" data-cx="finanzas-close-week" ${weekClosed||!vw.ok?'disabled':''}>${weekClosed?'Semana bloqueada':'Bloquear semana'}</button><span class="fin-muted">Participación configurada: Jefes ${pct(st.settings?.partners?.jefes||20)} · Roger ${pct(st.settings?.partners?.roger||40)} · Joseph ${pct(st.settings?.partners?.joseph||40)}.</span></div></section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">LIQUIDEZ Y BANCOS</span><h2>Dónde está cada colón</h2><p>Ventas reconocidas no son lo mismo que dinero ya depositado.</p></div></div><div class="fin-grid-3 fin-grid-4"><div><span>Efectivo</span>${renderMoney(ps.metodos.efectivo)}</div><div><span>SINPE</span>${renderMoney(ps.metodos.sinpe)}</div><div><span>Tarjeta</span>${renderMoney(ps.metodos.tarjeta)}</div><div><span>Comisión del datáfono</span>${renderMoney(ps.comisionCents)}</div></div><div class="fin-actions"><button type="button" class="ui-btn ui-btn--secundario" data-cx="finanzas-bank-import">Importar estado CSV</button><span class="fin-muted">La comisión del datáfono es ${Number(comisionPct).toLocaleString('es-CR')}%. Las liquidaciones bancarias y contracargos quedan pendientes hasta conciliarlas.</span><span class="fin-status ${porPagar?'pend':'bien'}">Por pagar ${money(porPagar)}</span><span class="fin-status ${bancos.pending.length?'pend':'bien'}">Banco: ${bancos.pending.length} pendientes</span></div></section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">SOCIOS Y OBLIGACIONES</span><h2>Capital y reembolsos</h2><p>Roger 40% · Joseph 40% · Jefes 20%. Los aportes no alteran la utilidad.</p></div></div>${socios.available?`<div class="fin-grid-3 fin-grid-4">${socios.partners.map(p=>`<div><span>${esc0(p.n)}</span>${renderMoney(Math.round(p.pendiente*100))}<small>pendiente de reembolso · adelantó ${money(Math.round(p.adelantado*100))}</small></div>`).join('')}</div>`:'<div class="fin-alert fin-alert-warn">La cuenta patrimonial todavía no está configurada; los movimientos del POS y las compras sí siguen conciliándose.</div>'}</section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">MOVIMIENTOS DEL DÍA</span><h2>Origen y clasificación</h2><p>Los importes están en céntimos internamente; no se redondean para conciliar.</p></div><span class="fin-count">${ds.movimientos.length} movimientos</span></div>${cotejoHTML(ds)}${rows(ds.movimientos)}</section>
      ${inventoryBlock(inventario)}
      ${auditBlock(st)}
      <section class="fin-panel fin-history"><div><span class="fin-eyebrow">MIGRACIÓN HISTÓRICA</span><h2>ARAMO LASR.xlsx</h2><p>Referencia conservada: 40 hojas. Semana 42: ventas ${money(st.migration?.week42?.salesCents||172824200)} · resultado histórico ${money(st.migration?.week42?.resultCents||12906370)}.</p></div><span class="fin-status pend">Revisar antes de recalcular</span></section>`;
  }
  function openReason(title,sub,action){
    const h=AramoUI.hoja({titulo:title,sub,clase:'ui-hoja--dialogo cx-hoja',alCerrar:()=>{}});
    h.cuerpo.innerHTML=`<p class="cx-hoja-texto">${esc0('Este paso queda en la auditoría. Si después aparece un dato, se agrega un ajuste o reverso; no se borra el movimiento original.')}</p><label class="cx-campo"><span class="cx-et">Motivo / responsable</span><textarea id="finMotivo" rows="3" placeholder="Escribí quién revisó y qué se verificó" data-ui-foco></textarea><span class="cx-error"></span></label>`;
    const no=CX.api.boton('Cancelar','ui-btn--secundario ui-btn--l');no.onclick=()=>h.cerrar();const si=CX.api.boton('Confirmar','ui-btn--primario ui-btn--l ui-crece');si.onclick=()=>{const t=h.cuerpo.querySelector('#finMotivo').value.trim();if(!t){h.cuerpo.querySelector('.cx-error').textContent='Escribí el motivo.';return;}h.cerrar();action(t);};h.pie.append(no,si);h.cuerpo.querySelector('textarea').focus();
  }
  function sync(){
    try{const r=Finanzas.sincronizar({actor:actor()});notify(`Finanzas sincronizadas: ${r.days} días revisados.`);CX.pintar();}catch(e){console.error(e);notify('No se pudo sincronizar el motor financiero.',{tipo:'error'});}
  }
  function closeDay(){const d=day();openReason('Bloquear cierre diario',dateLabel(d.date),motivo=>{try{Finanzas.closeDay(d.date,{actor:actor(),motivo});notify('Cierre diario bloqueado.');CX.pintar();}catch(e){notify((e.issues||[e.message]).join(' · '),{tipo:'error',ms:10000});CX.pintar();}});}
  function closeWeek(){const w=week();openReason('Bloquear cierre semanal',`${w.inicio} al ${Finanzas.dayAdd(w.inicio,6)}`,motivo=>{try{Finanzas.closeWeek(w.inicio,{actor:actor(),motivo});notify('Cierre semanal bloqueado.');CX.pintar();}catch(e){notify((e.issues||[e.message]).join(' · '),{tipo:'error',ms:12000});CX.pintar();}});}
  function importBank(){
    const input=document.createElement('input');input.type='file';input.accept='.csv,text/csv';input.addEventListener('change',()=>{const file=input.files&&input.files[0];if(!file)return;const reader=new FileReader();reader.onload=()=>{try{const r=Finanzas.importBankCsv(String(reader.result||''),{actor:actor(),cuenta:'sinpe'});notify(`Estado bancario: ${r.importados} movimientos importados.`);CX.pintar();}catch(e){notify('No se pudo importar el CSV.',{tipo:'error'});}};reader.readAsText(file,'utf-8');});input.click();
  }
  function exportBook(){
    try{
      const text=JSON.stringify(Finanzas.exportData(),null,2),name='ARAMO_libro_financiero_'+(typeof TIENDA!=='undefined'?TIENDA:'angeles')+'_'+new Date().toISOString().slice(0,10)+'.json';
      if(typeof download==='function')download(name,text,'application/json;charset=utf-8');
      else{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
      notify('Respaldo financiero descargado.');
    }catch(e){notify('No se pudo exportar el libro.',{tipo:'error'});}
  }
  window.CX_MODULOS=window.CX_MODULOS||[];
  window.CX_MODULOS.push(function(u){
    // Primera apertura: importa el rango reciente disponible sin bloquear la
    // pantalla. Las aperturas siguientes son idempotentes y solo actualizan
    // fuentes que realmente cambiaron.
    try{if(!Finanzas.estado().sync.lastAt){const h=typeof clDateISO==='function'?clDateISO(new Date()):new Date().toISOString().slice(0,10);Finanzas.sincronizar({desde:Finanzas.dayAdd(h,-30),hasta:h,actor:'sistema'});}}catch(e){console.error('Finanzas: sincronización inicial',e);}
    u.vista('finanzas',dashboard);
    u.cuadro({id:'finanzas',orden:93,tono:'fin',icono:'grafico',nombre:'Finanzas',dato:d=>{const s=Finanzas.daySummary(d.date,d);return{num:money(s.resultCents),sub:'ganancia '+(u.cuando?u.cuando(d.date):'del día')+(s.reconciliation.status==='cuadra'?'':' · falta revisar la caja'),clase:s.resultCents<0?'alerta':''};}});
    u.acciones({'finanzas-sync':sync,'finanzas-close-day':closeDay,'finanzas-close-week':closeWeek,'finanzas-bank-import':importBank,'finanzas-export':exportBook});
    window.addEventListener('aramo-finanzas',()=>{try{if(window.CX&&CX.pintar)CX.pintar();}catch(e){}});
    // El puente recibe el resumen del POS por Realtime o por su sondeo de respaldo.
    // Finanzas vuelve a leerlo en cuanto llega, sin esperar a cambiar de pantalla.
    let puenteTimer=0;
    window.addEventListener('aramo-puente',()=>{
      clearTimeout(puenteTimer);
      puenteTimer=setTimeout(()=>{
        try{
          const h=typeof clDateISO==='function'?clDateISO(new Date()):new Date().toISOString().slice(0,10);
          Finanzas.sincronizar({desde:Finanzas.dayAdd(h,-2),hasta:h,actor:'sistema'});
        }catch(e){console.warn('Finanzas: actualizacion del POS',e);}
      },60);
    });
  });
})();
