// control-finanzas.js — tablero y asistentes del motor financiero central.
(function(){
  'use strict';
  if(!window.Finanzas)return;
  const money=c=>`₡${window.Finanzas.money(c||0)}`;
  const pct=c=>`${Number(c||0).toLocaleString('es-CR',{maximumFractionDigits:2})}%`;
  const esc0=s=>typeof esc==='function'?esc(s):String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const actor=()=>{try{return window.CX&&CX.quien?CX.quien().n||'socio':'socio';}catch(e){return'socio';}};
  const dateLabel=f=>{try{return new Date(f+'T12:00:00').toLocaleDateString('es-CR',{weekday:'long',day:'numeric',month:'long',year:'numeric'});}catch(e){return f;}};
  const day=()=>window.CX&&CX.api&&CX.api.dia?CX.api.dia():null;
  const week=()=>window.CX&&CX.api&&CX.api.semana?CX.api.semana():null;
  const notify=(t,o)=>window.AramoUI&&AramoUI.aviso?AramoUI.aviso(t,o):alert(t);
  const renderMoney=(c,cl='')=>`<strong class="fin-amount ${cl}">${money(c)}</strong>`;
  function card(label,value,sub,cl){return `<div class="fin-kpi ${cl||''}"><span>${esc0(label)}</span>${renderMoney(value)}<small>${esc0(sub||'')}</small></div>`;}
  function status(r){
    const map={cuadra:['Cuadra','bien'],sin_contar:['Sin contar','pend'],faltante:['Faltante','mal'],sobrante:['Sobrante','ojo']};
    const x=map[r?.status]||['Pendiente','pend'];return `<span class="fin-status ${x[1]}">${x[0]}</span>`;
  }
  function rows(movs){
    if(!movs.length)return '<p class="fin-empty">Todavía no hay movimientos sincronizados.</p>';
    return `<div class="fin-mov-list">${movs.slice().sort((a,b)=>String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0,120).map(m=>`<div class="fin-mov ${m.amountCents<0?'salida':'entrada'}"><div><b>${esc0(m.cuenta.replaceAll('_',' '))}</b><small>${esc0(m.origen)}${m.metodo?' · '+esc0(m.metodo):''}${m.responsable?' · '+esc0(m.responsable):''}</small></div><strong>${m.amountCents<0?'−':''}${money(Math.abs(m.amountCents))}</strong></div>`).join('')}</div>`;
  }
  function checks(v){return v.issues.length?`<div class="fin-alert fin-alert-warn"><b>Antes de bloquear:</b><ul>${v.issues.slice(0,8).map(x=>`<li>${esc0(x)}</li>`).join('')}</ul>${v.issues.length>8?`<small>y ${v.issues.length-8} observaciones más</small>`:''}</div>`:'<div class="fin-alert fin-alert-ok">✓ Todos los controles necesarios están listos.</div>';}
  function dashboard(){
    const d=day()||{date:new Date().toISOString().slice(0,10)},w=week()||{inicio:Finanzas.monday(d.date)};
    const ds=Finanzas.daySummary(d.date),ps=Finanzas.periodSummary(w.inicio,Finanzas.dayAdd(w.inicio,6)),vd=Finanzas.validationDay(d.date),vw=Finanzas.validationWeek(w.inicio),st=Finanzas.estado();
    const closes=st.closes||{days:{},weeks:{}};const dayClosed=closes.days[d.date]?.status==='bloqueado',weekClosed=closes.weeks[w.inicio]?.status==='bloqueada';
    const ventasMetodo=k=>ps.movimientos.filter(m=>m.tipo==='venta'&&m.metodo===k&&m.amountCents>0).reduce((t,m)=>t+m.amountCents,0);
    const comision=ps.movimientos.filter(m=>m.cuenta==='comision_bancaria').reduce((t,m)=>t-m.amountCents,0);
    const obligaciones=ps.movimientos.filter(m=>m.cuenta==='obligaciones').reduce((t,m)=>t-m.amountCents,0);
    const bancos=Finanzas.bankSummary(w.inicio,Finanzas.dayAdd(w.inicio,6));
    return `${CX.api.barra()}${CX.api.tiraDias(true)}
      <section class="fin-head"><div><span class="fin-eyebrow">MOTOR FINANCIERO · ${esc0(TIENDA_NOMBRE)}</span><h1>Finanzas</h1><p>${esc0(dateLabel(d.date))} · todo movimiento tiene origen y trazabilidad.</p></div><div class="fin-actions"><button type="button" class="ui-btn ui-btn--secundario" data-cx="finanzas-sync">Sincronizar</button><button type="button" class="ui-btn ui-btn--secundario" data-cx="finanzas-export">Exportar libro</button></div></section>
      <div class="fin-kpis">${card('Ventas / ingresos',ds.revenueCents,'día','ing')}${card('Salidas reconocidas',ds.expensesCents,'día','out')}${card('Resultado central',ds.resultCents,'día',ds.resultCents>=0?'good':'bad')}${card('Efectivo neto',ds.cashCents,'movimiento','cash')}</div>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">CIERRE DIARIO</span><h2>${esc0(dateLabel(d.date))}</h2></div>${status(ds.reconciliation)}</div><div class="fin-grid-3"><div><span>Efectivo esperado</span>${renderMoney(ds.reconciliation.expectedCents)}</div><div><span>Efectivo contado</span>${renderMoney(ds.reconciliation.countedCents)}</div><div><span>Diferencia</span>${renderMoney(ds.reconciliation.differenceCents,'fin-diff')}</div></div>${checks(vd)}<div class="fin-actions"><button type="button" class="ui-btn ui-btn--primario" data-cx="finanzas-close-day" ${dayClosed?'disabled':''}>${dayClosed?'Día bloqueado':'Bloquear día'}</button><span class="fin-muted">Bloquear conserva la foto y exige un reverso documentado para corregir.</span></div></section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">CIERRE SEMANAL</span><h2>Semana ${esc0(typeof clWeekNumber==='function'?clWeekNumber(w.inicio):w.inicio)}</h2><p>${esc0(w.inicio)} al ${esc0(Finanzas.dayAdd(w.inicio,6))}</p></div>${weekClosed?'<span class="fin-status bien">Bloqueada</span>':`<span class="fin-status ${vw.ok?'bien':'pend'}">${vw.ok?'Lista':'Revisión pendiente'}</span>`}</div><div class="fin-kpis fin-kpis-small">${card('Ingresos',ps.revenueCents,'semana','ing')}${card('Salidas',ps.expensesCents,'semana','out')}${card('Resultado',ps.resultCents,'semana',ps.resultCents>=0?'good':'bad')}${card('Liquidez neta',ps.cashCents,'semana','cash')}</div>${checks(vw)}<div class="fin-actions"><button type="button" class="ui-btn ui-btn--primario" data-cx="finanzas-close-week" ${weekClosed||!vw.ok?'disabled':''}>${weekClosed?'Semana bloqueada':'Bloquear semana'}</button><span class="fin-muted">Participación configurada: Jefes ${pct(st.settings?.partners?.jefes||20)} · Roger ${pct(st.settings?.partners?.roger||40)} · Joseph ${pct(st.settings?.partners?.joseph||40)}.</span></div></section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">LIQUIDEZ Y BANCOS</span><h2>Dónde está cada colón</h2><p>Ventas reconocidas no son lo mismo que dinero ya depositado.</p></div></div><div class="fin-grid-3 fin-grid-4"><div><span>Efectivo</span>${renderMoney(ventasMetodo('efectivo'))}</div><div><span>SINPE recibido</span>${renderMoney(ventasMetodo('sinpe'))}</div><div><span>Tarjeta bruta</span>${renderMoney(ventasMetodo('tarjeta'))}</div><div><span>Comisión estimada</span>${renderMoney(comision)}</div></div><div class="fin-actions"><button type="button" class="ui-btn ui-btn--secundario" data-cx="finanzas-bank-import">Importar estado CSV</button><span class="fin-muted">La comisión inicial configurable es ${Number(st.settings?.cardFeePct??5).toLocaleString('es-CR')}%. Las liquidaciones bancarias y contracargos quedan pendientes hasta conciliarlas.</span><span class="fin-status ${obligaciones?'pend':'bien'}">Obligaciones ${money(obligaciones)}</span><span class="fin-status ${bancos.pending.length?'pend':'bien'}">Banco: ${bancos.pending.length} pendientes</span></div></section>
      <section class="fin-panel"><div class="fin-panel-title"><div><span class="fin-eyebrow">MOVIMIENTOS DEL DÍA</span><h2>Origen y clasificación</h2><p>Los importes están en céntimos internamente; no se redondean para conciliar.</p></div><span class="fin-count">${ds.movimientos.length} movimientos</span></div>${rows(ds.movimientos)}</section>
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
    u.cuadro({id:'finanzas',orden:10,tono:'fin',icono:'grafico',nombre:'Finanzas',dato:d=>{const s=Finanzas.daySummary(d.date);return{num:money(s.resultCents),sub:s.reconciliation.status==='cuadra'?'cierre diario exacto':'requiere revisión',clase:s.resultCents<0?'alerta':''};}});
    u.acciones({'finanzas-sync':sync,'finanzas-close-day':closeDay,'finanzas-close-week':closeWeek,'finanzas-bank-import':importBank,'finanzas-export':exportBook});
    window.addEventListener('aramo-finanzas',()=>{try{if(window.CX&&CX.pintar)CX.pintar();}catch(e){}});
  });
})();
