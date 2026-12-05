// calma-control.js — «Calma» · Control (control.html).
// Solo se carga con el interruptor prendido, en: control.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// El Control se repinta ENTERO (#cx.innerHTML) cada vez que cambia algo. Para no tocar su JS, este archivo mira cuándo
// se repinta (MutationObserver sobre #cx) y le da los retoques de estructura a la pantalla recién pintada:
//   · barra de arriba: «Inicio» y un redondo con la inicial de la persona
//   · héroe del Inicio: lo vendido hoy manda; la ganancia del día va aparte hasta que el día se cierra
//   · Inicio: 4 cuadros a la vista y el resto en «Más del Control» (siguen siendo los mismos botones)
//   · «Resumen para socios» (Cierre y Más) y la entrada a la hoja «Pantalla» (Más)
// Nada de esto toca cálculos, datos ni la nube: solo lee lo que la pantalla ya muestra y lo que el Control ya calcula.
(function () {
  'use strict';
  if (!window.Calma) return;
  var d = document;
  var GRANDES = ['caja', 'ingresos', 'compras', 'gastos'];   // los 4 cuadros que más se usan

  function q(el, s) { return el ? el.querySelector(s) : null; }
  function qa(el, s) { return el ? Array.prototype.slice.call(el.querySelectorAll(s)) : []; }
  function hoyISO() { try { return clDateISO(new Date()); } catch (e) { return ''; } }
  function diaElegido() { try { return window.CX && CX.estado && CX.estado.dia; } catch (e) { return null; } }
  function cerrado(f) { try { return !!(window.Cierres && Cierres.cerrado && Cierres.cerrado(f)); } catch (e) { return false; } }
  function mon(n) { n = Math.round(Number(n) || 0); return (n < 0 ? '−' : '') + (typeof fmt === 'function' ? fmt(Math.abs(n)) : '₡' + Math.abs(n)); }

  /* ---------- barra de arriba ---------- */
  function barra(pag) {
    var inicio = q(pag, '.cx-volver-menu span');
    if (inicio) inicio.textContent = 'Inicio';
    var vol = q(pag, '.cx-volver-control span');
    if (vol && /^Volver (al Control|a Compras)$/.test(vol.textContent)) vol.textContent = 'Volver';   // el nombre completo sigue en el aria-label
    var b = q(pag, '.cx-quien-b');
    if (b) {
      var s = q(b, 'span'), n = s ? s.textContent.trim() : '';
      var tiene = n && n !== 'Entrar';
      b.title = tiene ? 'Está usando el Control: ' + n + '. Tocá para cambiar de persona.' : 'Tocá para elegir quién usa el Control';
      if (s && !tiene) s.textContent = '¿Quién?';
      if (tiene) {
        var ini = d.createElement('i'); ini.className = 'ca-cx-ini'; ini.setAttribute('aria-hidden', 'true');
        ini.textContent = n.charAt(0).toUpperCase();
        b.insertBefore(ini, b.firstChild);
        b.classList.add('ca-cx-con-nombre');
      }
    }
  }

  /* ---------- semana en curso: la pastilla no se pone roja a media semana ---------- */
  function semana(pag) {
    var p = q(pag, '.cx-sem-gan.neg'), f = diaElegido();
    if (!p || !f) return;
    try { if (clDateAdd(clMonday(f), 6) >= hoyISO()) p.classList.add('ca-parcial'); } catch (e) {}
  }

  /* ---------- héroe del Inicio ---------- */
  function heroe(pag) {
    var h = q(pag, '.cx-heroe');
    if (!h) return;
    var f = diaElegido(), sobre = q(h, '.cx-sobre'), cifra = q(h, '.cx-heroe-cifra');
    if (!f || !sobre || !cifra) return;
    if (cerrado(f)) { h.classList.add('ca-cx-cerrado'); return; }   // día cerrado: la ganancia manda (y en rojo si es pérdida)
    var vent = q(pag, '.cx-cuadro[data-v="ingresos"] .cx-num b');
    if (!vent) return;
    var esHoy = f === hoyISO();
    var cuando = sobre.textContent.replace(/^Ganancia\s+/i, '');   // «de hoy» / «del miércoles 2 de diciembre»
    h.classList.add('ca-cx-parcial');
    sobre.textContent = 'Vendido ' + cuando;
    var grande = d.createElement('span'); grande.className = 'ca-cx-grande'; grande.textContent = vent.textContent;
    var linea = d.createElement('span'); linea.className = 'ca-cx-linea';
    var peq = d.createElement('small'); peq.textContent = 'Ganancia ' + (esHoy ? 'hasta ahora' : 'de ese día');
    linea.appendChild(peq); linea.appendChild(cifra);
    cifra.classList.add('ca-cx-gan');
    var nota = d.createElement('span'); nota.className = 'ca-cx-nota';
    nota.textContent = esHoy ? 'La ganancia se confirma cuando se cierra el día.' : 'Ese día todavía no se cerró.';
    sobre.after(grande);
    var dos = q(h, '.cx-heroe-2');
    if (dos) { h.insertBefore(linea, dos); h.insertBefore(nota, dos); }
    else { h.appendChild(linea); h.appendChild(nota); }
  }

  /* ---------- Inicio: 4 cuadros y «Más del Control» ---------- */
  function inicio(pag) {
    var cont = q(pag, '.cx-cuadros:not(.uno)');
    if (!cont) return;
    var todos = qa(cont, '.cx-cuadro');
    var resto = todos.filter(function (c) { return GRANDES.indexOf(c.getAttribute('data-v')) < 0; });
    // dos columnas en compu: a la izquierda el héroe y lo que falta, a la derecha los cuadros
    var kids = Array.prototype.slice.call(pag.children), iS = kids.indexOf(q(pag, '.cx-semana')), iC = kids.indexOf(cont);
    var izq = d.createElement('div'); izq.className = 'ca-cx-izq';
    var der = d.createElement('div'); der.className = 'ca-cx-der';
    if (iS >= 0 && iC > iS) {
      kids.forEach(function (k, i) { if (i > iS && i < iC) izq.appendChild(k); else if (i >= iC) der.appendChild(k); });
      pag.appendChild(izq); pag.appendChild(der);
    }
    if (!resto.length) return;
    var mas = d.createElement('section'); mas.className = 'ca-cx-mas'; mas.setAttribute('aria-label', 'Más del Control');
    mas.innerHTML = '<h2 class="ca-cx-mas-t">Más del Control</h2>';
    // agrupado: Dinero · Revisar · Socios (los mismos botones, solo cambian de lugar)
    var GRUPOS = [['Dinero', ['fiados', 'finanzas']], ['Revisar', ['productos', 'desechos']], ['Socios', ['admin', 'bolsa']]];
    var puestos = [];
    GRUPOS.forEach(function (g) {
      var items = g[1].map(function (v) { return resto.filter(function (c) { return c.getAttribute('data-v') === v; })[0]; }).filter(Boolean);
      if (!items.length) return;
      var h = d.createElement('h3'); h.className = 'ca-cx-mas-g'; h.textContent = g[0];
      var l = d.createElement('div'); l.className = 'ca-cx-mas-l';
      items.forEach(function (c) { l.appendChild(c); puestos.push(c); });
      mas.appendChild(h); mas.appendChild(l);
    });
    var otros = resto.filter(function (c) { return puestos.indexOf(c) < 0; });
    var fila = q(pag, '.cx-fila.cx-mas');
    if (otros.length || fila) {
      var l2 = d.createElement('div'); l2.className = 'ca-cx-mas-l';
      otros.forEach(function (c) { l2.appendChild(c); });
      if (fila) l2.appendChild(fila);
      mas.appendChild(l2);
    }
    cont.parentNode.insertBefore(mas, cont.nextSibling);
  }

  /* ---------- Resumen para socios ---------- */
  function datosResumen() {
    var f = diaElegido(); if (!f) return null;
    var ini = clMonday(f), Wk = clComputeWeek(ini), h = hoyISO(), fin = clDateAdd(ini, 6);
    var terminada = fin < h, dias = terminada ? Wk.perDay : Wk.perDay.filter(function (x) { return x.date <= h; });
    if (!dias.length) dias = Wk.perDay.slice(0, 1);
    var lb = window.Cierres && Cierres.libro ? Cierres.libro(dias) : null;
    if (!lb) return null;
    var a = new Date(ini + 'T12:00:00'), b = new Date(fin + 'T12:00:00');
    var rango = a.getDate() + ' al ' + b.getDate() + ' de ' + b.toLocaleDateString('es-CR', { month: 'long' });
    return { n: clWeekNumber(ini), rango: rango, terminada: terminada, lb: lb, tienda: typeof TIENDA_NOMBRE === 'string' ? TIENDA_NOMBRE : 'Los Ángeles' };
  }
  function textoResumen(r) {
    var lb = r.lb, L = [];
    L.push('*Resumen para socios · Semana ' + r.n + '* · ' + r.tienda);
    L.push('Del ' + r.rango + (r.terminada ? '' : ' (hasta hoy)')); L.push('');
    L.push('*Entró* ' + mon(lb.entroTotal)); lb.entro.forEach(function (x) { L.push('• ' + x.t + ' ' + mon(x.monto)); }); L.push('');
    L.push('*Salió* ' + mon(lb.seFueTotal)); lb.seFue.forEach(function (x) { L.push('• ' + x.t + ' ' + mon(x.monto)); }); L.push('');
    L.push('*Quedó* ' + mon(lb.quedo));
    if (!lb.cuadra) L.push('Ojo: hay ' + mon(Math.abs(lb.sinExplicar)).replace('−', '') + ' sin explicar.');
    if (lb.partes) { L.push(''); L.push('*Cómo se reparte*'); L.push('• Jefes ' + mon(lb.partes.jefes)); L.push('• Roger ' + mon(lb.partes.roger)); L.push('• Joseph ' + mon(lb.partes.joseph)); }
    return L.join('\n');
  }
  function abrirResumen() {
    var r; try { r = datosResumen(); } catch (e) { console.error(e); r = null; }
    if (!r) { Calma.hoja('Resumen para socios', '<p class="ca-hoja-pie">Todavía no hay números para armar el resumen.</p>'); return; }
    var lb = r.lb, E = Calma.esc;
    var fila = function (t, v, cl) { return '<div class="ca-cx-rs-f' + (cl ? ' ' + cl : '') + '"><span>' + E(t) + '</span><b>' + E(v) + '</b></div>'; };
    var html = '<p class="ca-cx-rs-sub">Semana ' + r.n + ' · del ' + E(r.rango) + (r.terminada ? '' : ' (hasta hoy)') + '</p>' +
      '<div class="ca-cx-rs">' + fila('Entró', mon(lb.entroTotal), 'mas') + fila('Salió', mon(lb.seFueTotal), 'menos') + fila('Quedó', mon(lb.quedo), 'fin') + '</div>' +
      (lb.cuadra ? '<p class="ca-cx-rs-ok">' + Calma.icono('ok', { t: 20 }) + '<span>Cuadra: no falta ni un colón</span></p>' : '<p class="ca-cx-rs-ok mal">' + Calma.icono('alerta', { t: 20 }) + '<span>Hay ' + E(mon(Math.abs(lb.sinExplicar)).replace('−', '')) + ' sin explicar</span></p>') +
      (lb.partes ? '<h3 class="ca-cx-rs-h">Cómo se reparte</h3><div class="ca-cx-rs">' + fila('Jefes', mon(lb.partes.jefes)) + fila('Roger', mon(lb.partes.roger)) + fila('Joseph', mon(lb.partes.joseph)) + '</div>' : '') +
      '<div class="ca-cx-rs-b"><button type="button" class="ui-btn ui-btn--primario ui-btn--l" data-ca-rs="wa">' + Calma.icono('mensaje', { t: 22 }) + ' Mandar por WhatsApp</button>' +
      '<button type="button" class="ui-btn ui-btn--secundario ui-btn--l" data-ca-rs="copiar">' + Calma.icono('copiar', { t: 22 }) + ' Copiar el texto</button></div>' +
      '<p class="ca-hoja-pie">Son los mismos números del Cierre. No lleva la plata del viaje.</p>';
    var el = Calma.hoja('Resumen para socios', html);
    el.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-ca-rs]'); if (!b) return;
      var texto = textoResumen(r);
      if (b.getAttribute('data-ca-rs') === 'wa') {
        var fin = function () { try { window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener'); } catch (x) {} };
        if (navigator.share) { navigator.share({ text: texto }).catch(function (x) { if (!x || x.name !== 'AbortError') fin(); }); } else fin();
      } else {
        var ok = function () { b.innerHTML = Calma.icono('ok', { t: 22 }) + ' Copiado'; };
        try { navigator.clipboard.writeText(texto).then(ok, ok); } catch (x) { ok(); }
      }
    });
  }
  function btnResumen() {
    return '<button type="button" class="cx-fila" data-ca="resumen"><span class="cx-ico" aria-hidden="true">' + Calma.icono('lista', { t: 20 }) +
      '</span><span class="cx-fila-t"><b>Resumen para socios</b><small>Lo que entró, salió, quedó y cómo se reparte</small></span>' + Calma.icono('siguiente', { t: 20 }) + '</button>';
  }
  function resumenEnCierre(pag) {
    var ref = q(pag, '.cx-cab'); if (!ref) return;
    var w = d.createElement('div'); w.className = 'ca-cx-resumen'; w.innerHTML = btnResumen();
    ref.parentNode.insertBefore(w, ref.nextSibling);
  }
  function enMas(pag) {
    var l = q(pag, '.cx-lista'); if (!l) return;
    l.insertAdjacentHTML('beforeend', '<button type="button" class="cx-fila" data-calma="pantalla"><span class="cx-ico" aria-hidden="true">' + Calma.icono('pantalla', { t: 20 }) +
      '</span><span class="cx-fila-t"><b>Pantalla</b><small>Letra grande y diseño de la app</small></span>' + Calma.icono('siguiente', { t: 20 }) + '</button>');
  }

  /* ---------- Cada colón del día: si el día no se cerró, manda lo que entró (la ganancia se confirma al cerrar) ---------- */
  function resultadoAbierto(pag) {
    var f = diaElegido(); if (!f || cerrado(f)) return;
    var cab = q(pag, '.cx-cab'), cifra = q(cab, '.cx-cifra'), pie = q(cab, '.cx-cab-pie');
    var sec = qa(pag, '.cx-res'), eT = q(sec[0], 'h2 b'), sT = q(sec[1], 'h2 b');
    if (!cifra || !eT) return;
    cab.classList.add('ca-cx-abierto');
    cifra.textContent = eT.textContent; cifra.classList.remove('cx-t-mal');
    var esHoy = f === hoyISO();
    if (pie) pie.textContent = (esHoy ? 'Lo que entró hoy' : 'Lo que entró ese día') + ' · la ganancia se confirma al cerrar el día';
    var fin = q(pag, '.cx-res-fin'); if (!fin) return;
    var h2 = q(fin, 'h2');
    if (h2) Array.prototype.slice.call(h2.childNodes).forEach(function (n) { if (n.nodeType === 3 && /Qued/.test(n.textContent)) n.textContent = 'Ganancia hasta ahora'; });
    var sub = q(fin, '.cz-fin-sub');
    if (sub && sT) sub.textContent = 'Entró ' + eT.textContent + ' y se fue ' + sT.textContent + ' hasta ahora. Se confirma cuando se cierra el día.';
  }

  /* ---------- Ventas y Compras: un día a medias no se compara con un día normal; el POS en dos líneas ---------- */
  function diaAbierto(pag) {
    var f = diaElegido(); if (!f || cerrado(f)) return;
    var cab = q(pag, '.cx-cab'); if (cab && q(cab, '.cm-vs')) cab.classList.add('ca-cx-abierto');
    var sm = q(pag, '.cv-traer small');
    if (sm) sm.textContent = sm.textContent.replace(/\s*·\s*se revisa en menos de 1 segundo/i, '').replace(/^Revisado/, 'Actualizado');
  }

  /* ---------- Caja sin contar: la cabeza no tiene cifra, así que no es héroe ---------- */
  function sinCifra(pag) {
    var cab = q(pag, '.cx-cab'), c = q(cab, '.cx-cifra');
    if (c && /^[\s—–-]*$/.test(c.textContent)) cab.classList.add('ca-cx-sin');
  }

  /* ---------- Finanzas: a la vista el cierre del día y el de la semana; lo demás tras «Ver más» ---------- */
  var finAbierto = false;
  function finanzas(pag) {
    var kb = q(pag, '.fin-kpi.bad'), ff = diaElegido();
    if (kb && ff && !cerrado(ff)) kb.classList.add('ca-parcial');
    // el aviso decía «550000 colones» siendo céntimos: ₡5 500
    qa(pag, '.fin-alert li, .fin-alert span, .fin-alert p').forEach(function (el) {
      var m = /Diferencia de caja:\s*(-?\d+)\s*colones/.exec(el.textContent);
      if (m && el.children.length === 0) el.textContent = el.textContent.replace(m[0], 'Diferencia de caja: ' + mon(Number(m[1]) / 100));
    });
    var paneles = qa(pag, ':scope > .fin-panel'), k = -1;
    paneles.forEach(function (p, i) { if (k < 0 && /LIQUIDEZ Y BANCOS/.test((q(p, '.fin-eyebrow') || {}).textContent || '')) k = i; });
    if (k < 0) return;
    var det = d.createElement('details'); det.className = 'ca-cx-vermas'; if (finAbierto) det.open = true;
    det.innerHTML = '<summary><span>Ver más de Finanzas</span><small>Bancos, socios, movimientos, inventario y auditoría</small></summary><div class="ca-cx-vermas-c"></div>';
    var c = q(det, '.ca-cx-vermas-c');
    var desde = paneles[k], sig = desde, fin = [];
    while (sig) { fin.push(sig); sig = sig.nextElementSibling; }
    pag.insertBefore(det, desde);
    fin.forEach(function (n) { c.appendChild(n); });
    det.addEventListener('toggle', function () { finAbierto = det.open; });
  }

  function decorar() {
    var raiz = d.getElementById('cx'); if (!raiz) return;
    var pag = q(raiz, '.cx-pagina'); if (!pag || pag.getAttribute('data-ca-hecho')) return;
    pag.setAttribute('data-ca-hecho', '1');
    var v = raiz.dataset.vista;
    try { barra(pag); semana(pag); } catch (e) { console.error(e); }
    try {
      if (v === 'inicio') { heroe(pag); inicio(pag); }
      else if (v === 'admin') resumenEnCierre(pag);
      else if (v === 'mas') enMas(pag);
      else if (v === 'finanzas') finanzas(pag);
      else if (v === 'caja') sinCifra(pag);
      else if (v === 'ingresos' || v === 'compras') diaAbierto(pag);
      else if (v === 'ganancia') { var kc = q(pag, '.cx-cifra.cx-t-mal'), fg = diaElegido(); if (kc && fg && clDateAdd(clMonday(fg), 6) >= hoyISO()) kc.classList.add('ca-parcial'); }
      else if (v === 'resultado') { var fin = q(pag, '.cx-res-fin.neg'), f = diaElegido(); if (fin && f && !cerrado(f)) fin.classList.add('ca-parcial'); resultadoAbierto(pag); }
    } catch (e) { console.error(e); }
  }

  Calma.listo(function () {
    var raiz = d.getElementById('cx'); if (!raiz) return;
    var obs = new MutationObserver(function () { obs.disconnect(); try { decorar(); } finally { obs.observe(raiz, { childList: true }); } });
    decorar();
    obs.observe(raiz, { childList: true });
    d.addEventListener('click', function (e) {
      var b = e.target && e.target.closest && e.target.closest('[data-ca="resumen"]');
      if (b) { e.preventDefault(); abrirResumen(); }
    });
  });
})();
