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
  var GRANDES = ['caja', 'ingresos', 'compras', 'inversiones', 'gastos'];   // los cuadros que más se usan (Inversiones: punto 105 del dueño)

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
  }   // «¿Quién?» ya no está arriba: vive en «Más» (lo pone control-cuadros.js)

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
    sobre.after(grande);
    var dos = q(h, '.cx-heroe-2');
    if (dos) h.insertBefore(linea, dos); else h.appendChild(linea);
  }

  /* ---------- Inicio: 4 cuadros y «Más del Control» ---------- */
  function inicio(pag) {
    var cont = q(pag, '.cx-cuadros:not(.uno)');
    if (!cont) return;
    var todos = qa(cont, '.cx-cuadro');
    var resto = todos.filter(function (c) { return GRANDES.indexOf(c.getAttribute('data-v')) < 0; });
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
    return { n: clWeekNumber(ini), rango: rango, terminada: terminada, lb: lb, deudas: Cierres.conDeudas ? Cierres.conDeudas(ini, dias) : null, tienda: typeof TIENDA_NOMBRE === 'string' ? TIENDA_NOMBRE : 'Los Ángeles' };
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
    if (lb.partes && r.deudas) { L.push('Con lo que se deben entre ellos, a cada uno le toca:'); var F = r.deudas.final; L.push('• Jefes ' + mon(F.jefes)); L.push('• Roger ' + mon(F.roger)); L.push('• Joseph ' + mon(F.joseph)); }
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
      (lb.partes && r.deudas ? '<h3 class="ca-cx-rs-h">Con lo que se deben, a cada uno le toca</h3><div class="ca-cx-rs">' + fila('Jefes', mon(r.deudas.final.jefes)) + fila('Roger', mon(r.deudas.final.roger)) + fila('Joseph', mon(r.deudas.final.joseph)) + '</div>' : '') +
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
    var t = q(pag, '.cx-cab .cx-sobre'); if (t) t.classList.add('ca-cx-rep');   // la tienda ya está arriba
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

  /* ---------- Finanzas: a la vista lo de hoy; los cierres y el resto, en renglones ---------- */
  var finAbierto = false;
  function finanzas(pag) {
    var kb = q(pag, '.fin-kpi.bad'), ff = diaElegido();
    if (kb && ff && !cerrado(ff)) kb.classList.add('ca-parcial');
    // las palabras (Entró, Se fue, Ganancia) ya vienen iguales a las del Cierre desde control-finanzas.js
    qa(pag, ':scope > .fin-kpis .fin-kpi').forEach(function (k) {
      var sm = q(k, 'small'); if (sm) sm.classList.add('ca-cx-rep');
    });
    var cab = q(pag, ':scope > .fin-head');
    if (cab) { var ey = q(cab, '.fin-eyebrow'), p = q(cab, 'p'); if (ey) ey.classList.add('ca-cx-rep'); if (p) p.classList.add('ca-cx-rep'); }
    var FRASE = [[/^Bloquear conserva la foto/, 'Bloquear lo deja fijo; para cambiarlo después hay que anotar por qué.'],
      [/^Ventas reconocidas no son/, 'Lo vendido no siempre está ya en el banco.'], [/^Los importes están en céntimos/, 'Con céntimos, sin redondear.']];
    qa(pag, '.fin-panel p, .fin-actions .fin-muted').forEach(function (el) { FRASE.forEach(function (f) { if (f[0].test(el.textContent)) el.textContent = f[1]; }); });
    // los céntimos, chiquitos
    qa(pag, '.fin-amount').forEach(centimos);
    var paneles = qa(pag, ':scope > .fin-panel'), k2 = -1;
    paneles.forEach(function (p, i) { if (k2 < 0 && /LIQUIDEZ Y BANCOS/.test((q(p, '.fin-eyebrow') || {}).textContent || '')) k2 = i; });
    if (k2 >= 0) {
      var det = d.createElement('details'); det.className = 'ca-cx-vermas'; if (finAbierto) det.open = true;
      det.innerHTML = '<summary><span>Ver más de Finanzas</span><small>Bancos, socios, movimientos, inventario y auditoría</small></summary><div class="ca-cx-vermas-c"></div>';
      var c = q(det, '.ca-cx-vermas-c');
      var desde = paneles[k2], sig = desde, fin = [];
      while (sig) { fin.push(sig); sig = sig.nextElementSibling; }
      pag.insertBefore(det, desde);
      fin.forEach(function (n) { c.appendChild(n); });
      det.addEventListener('toggle', function () { finAbierto = det.open; });
    }
    qa(pag, ':scope > .fin-panel').forEach(function (p) {
      var ey = (q(p, '.fin-eyebrow') || {}).textContent || '', est = (q(p, '.fin-panel-title .fin-status') || {}).textContent || '';
      if (ey === 'CIERRE DIARIO') pliegue(pag, p, [p], 'Cierre del día', est, 'dia', 'ca-cx-pl-fin');
      else if (ey === 'CIERRE SEMANAL') pliegue(pag, p, [p], 'Cierre de la semana', est, 'semana', 'ca-cx-pl-fin');
    });
  }
  function centimos(el) {
    var m = /^(.*),(\d{2})$/.exec(el.textContent.trim());
    if (!m || el.children.length) return;
    el.textContent = m[1];
    var s = d.createElement('small'); s.className = 'ca-cent'; s.textContent = ',' + m[2]; el.appendChild(s);
  }

  /* =========================================================
     Sencillo (v156): lo de uso raro queda en un renglón cerrado. Nada se quita: sigue en la pantalla.
     ========================================================= */
  var abiertos = {};
  // mete «nodos» en un renglón que se abre; «antes» dice dónde va (null = al final de «padre»)
  function pliegue(padre, antes, nodos, titulo, resumen, clave, clase) {
    nodos = nodos.filter(Boolean); if (!nodos.length || !padre) return null;
    var det = d.createElement('details'); det.className = 'ca-cx-pl' + (clase ? ' ' + clase : '');
    det.innerHTML = '<summary><span></span><b></b></summary><div class="ca-cx-pl-c"></div>';
    q(det, 'summary span').textContent = titulo; q(det, 'summary b').textContent = resumen || '';
    padre.insertBefore(det, antes || null);
    var c = q(det, '.ca-cx-pl-c'); nodos.forEach(function (n) { c.appendChild(n); });
    var k = (d.getElementById('cx').dataset.vista || '') + ':' + clave;
    if (abiertos[k]) det.open = true;
    det.addEventListener('toggle', function () { abiertos[k] = det.open; });
    // se apunta desde el toque: «toggle» llega un instante después y un repintado en medio lo cerraría
    det.firstChild.addEventListener('click', function () { abiertos[k] = !det.open; });
    return det;
  }
  // un título (h2) y todo lo que le sigue hasta el próximo título
  function seccion(pag, re) {
    var h = qa(pag, ':scope > .cx-h2').filter(function (x) { return re.test(x.textContent); })[0];
    if (!h) return null;
    var L = [h], n = h.nextElementSibling;
    while (n && !n.matches('.cx-h2,.cx-pie,.cx-pie-2,.cg-acciones,.cg-quitados,.ca-cx-pl')) { L.push(n); n = n.nextElementSibling; }
    return { h: h, nodos: L, monto: (q(h, 'span') || {}).textContent || '' };
  }
  function plegarSeccion(pag, re, titulo, clave, antes) {
    var s = seccion(pag, re); if (!s) return null;
    s.h.classList.add('ca-cx-pl-h');
    return pliegue(pag, antes === undefined ? s.h : antes, s.nodos, titulo, s.monto.trim(), clave);
  }

  /* ---------- la fecha ya está en la tira de la semana: no se repite en la cabeza ---------- */
  function cabecera(pag) {
    if (!q(pag, '.cx-semana')) return;
    var s = q(pag, '.cx-cab .cx-sobre'); if (!s) return;
    var t = s.textContent.trim();
    var tit = q(pag, '.cx-cab .cx-tit'), m = /^Semana \d+\s*·\s*(hasta hoy.*)$/.exec(t);
    if (m && tit) { var h = d.createElement('small'); h.textContent = ' · ' + m[1]; tit.appendChild(h); s.classList.add('ca-cx-rep'); }
    else if (/^Semana \d+$/.test(t) || /^(lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo),? \d+ de \S+$/i.test(t)) s.classList.add('ca-cx-rep');
  }

  /* ---------- Inicio: lo de hoy de un vistazo ---------- */
  function inicioArriba(pag) {
    var h = q(pag, '.cx-heroe'), g = q(pag, '.cx-sem-gan');
    if (h && g) {                                   // la ganancia de la semana pasa debajo del cuadro grande
      var sb = g.parentNode; h.parentNode.insertBefore(g, h.nextSibling);
      if (sb && !sb.children.length) sb.remove();
      g.classList.add('ca-cx-gan-f');
    }
    var u = q(pag, '.cx-urgente');
    if (u) {
      var m = q(u, '.cx-urgente-mas'), s = q(u, '.cx-sobre'), n = m && /y (\d+) cosa/.exec(m.textContent);
      if (n && s) { var c = d.createElement('span'); c.className = 'ca-cx-cuantas'; c.textContent = '1 de ' + (Number(n[1]) + 1); s.appendChild(c); m.remove(); }
    }
    // lo vendido y la ganancia de la semana ya están arriba: los cuadros no los repiten
    if (h && h.classList.contains('ca-cx-parcial')) {
      var v = q(pag, '.cx-cuadro[data-v="ingresos"]'), sm = q(v, '.cx-num small');
      if (sm) { v.classList.add('ca-cx-repite'); sm.textContent = sm.textContent.replace(/^vendido [^·]*?(?=\s*·|$)/, 'Ver el detalle'); }
    }
    var ci = q(pag, '.cx-cuadro[data-v="admin"]'); if (ci && g) ci.classList.add('ca-cx-repite');
    var fi = q(pag, '.cx-cuadro[data-v="finanzas"] .cx-num b');
    if (fi) {
      centimos(fi);
      // si Finanzas dice la misma ganancia que el cuadro grande, no se repite la cifra
      var gh = q(pag, '.cx-heroe .cx-heroe-cifra');
      var num = function (e) { return parseFloat(e.textContent.replace(/−/g, '-').replace(/[^\d,-]/g, '').replace(',', '.')); };
      if (gh && Math.abs(num(fi) - num(gh)) < 1) fi.closest('.cx-cuadro').classList.add('ca-cx-repite');
    }
  }

  /* ---------- Caja: la cuenta se abre si se quiere; lo que hay que hacer queda a la vista ---------- */
  function caja(pag) {
    var pie = q(pag, '.cx-cab-pie');
    if (pie && pie.firstChild && pie.firstChild.nodeType === 3 && /^(Solo entran ventas|Lo que debe haber en el cajón)/.test(pie.firstChild.textContent)) pie.firstChild.textContent = '';
    var cj = q(pag, '.cj-dia');
    if (cj) {
      var tot = qa(cj, '.cb-sem-f.total').filter(function (f) { return /Debe haber/.test(f.textContent); })[0];
      var v = tot ? q(tot, 'b').textContent.trim() : '';
      var det = pliegue(pag, cj, [cj], 'La cuenta del cajón', v && v !== '—' ? 'Debe haber ' + v : '', 'dia', 'ca-cx-a');
      // los fiados cobrados en efectivo se ven sin abrir: no son venta de hoy
      var fia = qa(cj, '.cb-sem-f').filter(function (f) { return /Fiados que pagaron/.test(f.textContent); })[0];
      if (det && fia) { var x = d.createElement('div'); x.className = 'ca-cx-extra ca-cx-a'; x.innerHTML = '<span></span><b></b>'; x.firstChild.textContent = q(fia, 'span').textContent; x.lastChild.textContent = q(fia, 'b').textContent; pag.insertBefore(x, det.nextSibling); }
    }
    qa(pag, '.cx-turno').forEach(function (t, i) {
      var cu = q(t, ':scope > .cx-cuenta'); if (!cu) return;
      var debe = q(cu, '.cx-cuenta-f.total b'), conto = q(cu, '.cx-cuenta-f.contado b');
      var par = [];
      if (debe && debe.textContent.trim() !== '—') par.push(['Debe haber', debe.textContent]);
      if (conto) par.push(['Contó', conto.textContent]);
      if (par.length) {
        var l = d.createElement('div'); l.className = 'ca-cx-tl';
        par.forEach(function (p) { var s = d.createElement('span'); s.innerHTML = '<small></small><b></b>'; s.firstChild.textContent = p[0]; s.lastChild.textContent = p[1]; l.appendChild(s); });
        t.insertBefore(l, cu);
      }
      // «Al recibir contó…» es plata que alguien debe: se queda a la vista
      var notas = qa(t, ':scope > .cx-nota').filter(function (n) { return !/^Al recibir/.test(n.textContent.trim()); });
      pliegue(t, cu, [cu].concat(notas, qa(t, '.cx-turno-acc > .cx-enlace')), 'Ver la cuenta y corregir', '', 'turno' + i, 'ca-cx-pl-dentro');
    });
    plegarSeccion(pag, /^Sobres de la semana/, 'Sobres de la semana', 'sobres');
    var expl = qa(pag, ':scope > .cx-nota,:scope > .cx-regla,:scope > .ca-cx-pl .ca-cx-pl-c > .cx-nota');
    var regla = expl.some(function (n) { return n.matches('.cx-regla') && /La caja no se toca/.test(n.textContent); });
    pliegue(pag, null, expl, regla ? 'La caja no se toca' : 'Cómo funciona la caja', regla ? 'Por qué' : '', 'como', 'ca-cx-pl-como');
  }

  /* ---------- Ventas: primero cómo se vendió; lo demás debajo ---------- */
  function ventas(pag) {
    var tq = q(pag, ':scope > .cv-tq'), ch = q(pag, ':scope > .cv-pos');
    if (tq && ch && /tiquetes?/.test(ch.textContent)) tq.textContent = tq.textContent.replace(/^\d+ tiquetes? · /, '');
    var hr = q(pag, '.cv-traer small'); if (hr) hr.textContent = hr.textContent.replace(/^Actualizado a las /, 'Actualizado ');
    var tr = q(pag, '.cv-traer .cx-enlace span'); if (tr && /^Traer lo último del POS$/.test(tr.textContent)) tr.textContent = 'Traer lo último';
    qa(pag, '.cv-m .cv-n small').forEach(function (s) { if (/^(Del POS|Nada este día|Tocá para anotar)$/.test(s.textContent.trim())) s.classList.add('ca-cx-rep'); });
    var deps = q(pag, ':scope > .cv-deps'), lista = q(pag, ':scope > .cm-qs');
    if (deps && lista) {
      var res = qa(deps, '.cv-dep-m span').map(function (s) { return s.textContent.trim(); }).join(' · ');
      pliegue(pag, lista.nextSibling, [deps], 'Verdurería · Bodega', res, 'deps');
    }
    var sem = q(pag, ':scope > .cm-sem');
    var tras = q(pag, ':scope > .cv-quien');
    var antes = tras ? tras.previousElementSibling : q(pag, ':scope > .cm-ir');
    if (sem && lista && antes) pag.insertBefore(sem, antes);
    var resp = q(pag, ':scope > .cv-resp'); if (resp) resp.classList.add('ca-cx-rep');
    var juntas = q(pag, ':scope > .cv-juntas'); if (juntas) juntas.classList.add('ca-cx-rep');
    var pag2 = seccion(pag, /^Pagaron fiados/);
    if (pag2) { var nota = pag2.nodos.filter(function (n) { return n.matches('.cx-nota'); })[0]; if (nota) nota.textContent = 'Fiados de otros días: no es venta nueva.'; }
  }

  /* ---------- Compras: primero a quién se le compró ---------- */
  function compras(pag) {
    var sem = q(pag, ':scope > .cm-sem'), lista = q(pag, ':scope > .cm-qs');
    if (sem && lista) pag.insertBefore(sem, lista.nextSibling);
    var pg = q(pag, ':scope > .cm-pg');
    if (pg) {
      var res = qa(pg, '.cm-pg-l li').map(function (li) { var s = q(li, 'span'), t = s && s.firstChild ? s.firstChild.textContent.trim() : ''; return t + ' ' + q(li, 'b').textContent.trim(); }).join(' · ');
      plegarSeccion(pag, /Quién lo pagó/, '¿Quién lo pagó?', 'pago');
      var det = pg.closest('details'); if (det) q(det, 'summary b').textContent = res;
    }
  }

  /* ---------- Gastos: lo de esta semana arriba; lo fijo, en un renglón ---------- */
  function gastos(pag) {
    var semana = seccion(pag, /^Lo de esta semana/);
    var rep = q(pag, ':scope > .cg-reparto');
    var antesDe = rep ? rep.nextSibling : (q(pag, ':scope > .cx-cab') || {}).nextSibling;
    if (semana) {
      var bloque = semana.nodos.slice(), n = bloque[bloque.length - 1].nextElementSibling;
      while (n && !n.matches('.cx-h2,.cx-pie,.cg-quitados')) { bloque.push(n); n = n.nextElementSibling; }   // las listas abiertas, los botones y su aviso
      bloque.forEach(function (x) { pag.insertBefore(x, antesDe); });
    }
    var pie = q(pag, ':scope > .cx-pie');
    var irProd = q(pag, ':scope > .cm-ir'), nota = qa(pag, ':scope > .cg-nota').filter(function (p) { return /se cobran solos/.test(p.textContent); })[0];
    var fij = plegarSeccion(pag, /^Gastos fijos/, 'Gastos fijos', 'fijos');
    var sal = plegarSeccion(pag, /^Salarios y datáfono/, 'Salarios y datáfono', 'salarios');
    var fal = plegarSeccion(pag, /Te falta alguno/, '¿Te falta alguno?', 'faltan');
    if (fal) q(fal, 'summary b').textContent += ' sin agregar';
    var como = pliegue(pag, pie, [nota, irProd], 'Cómo se cuentan los gastos', '', 'como', 'ca-cx-pl-como');
    var quit = q(pag, ':scope > .cg-quitados');
    if (quit) { var sig = quit.nextElementSibling; pag.insertBefore(quit, como || pie); if (sig && sig.matches('.cg-abierta')) pag.insertBefore(sig, como || pie); }
  }

  /* ---------- las explicaciones se abren con un botón: los números quedan a la vista ---------- */
  function explicar(pag, nodos, texto) {
    nodos = nodos.filter(Boolean); if (!nodos.length) return;
    nodos.forEach(function (n) { n.classList.add('ca-cx-ex'); });
    var k = d.getElementById('cx').dataset.vista + ':explica';
    var b = d.createElement('button'); b.type = 'button'; b.className = 'ca-cx-ex-b';
    var poner = function () {
      var si = !!abiertos[k]; pag.classList.toggle('ca-cx-explica', si); b.setAttribute('aria-pressed', String(si));
      b.textContent = si ? 'Ocultar las explicaciones' : (texto || 'Ver cómo se calcula');
    };
    b.addEventListener('click', function () { abiertos[k] = !abiertos[k]; poner(); });
    var pie = q(pag, ':scope > .cx-pie,:scope > .cx-pie-2');
    pag.insertBefore(b, pie || null); poner();
  }
  function notas(pag, re) { return qa(pag, ':scope > .cx-nota').filter(function (p) { return re.test(p.textContent); }); }

  /* ---------- Cada colón del día ---------- */
  function resultado(pag) {
    var lug = qa(pag, '.cz-lugar-t small').filter(function (s) { return /^(Es lo que debe haber|El banco deposita)/.test(s.textContent.trim()); });
    explicar(pag, qa(pag, '.cx-res-f small').concat(qa(pag, '.cz-fin-sub'), lug, notas(pag, /suman|No es la ganancia/)));
  }
  /* ---------- Ganancia de la semana ---------- */
  function ganancia(pag) {
    explicar(pag, qa(pag, '.cx-res-f.sub').concat(notas(pag, /^Faltan? \d+ d[ií]a/)), 'Ver cada gasto por separado');
  }
  /* ---------- Cierre y reparto ---------- */
  function cierre(pag) {
    // los pasos con montos se quedan a la vista; las frases que solo explican, no
    var L = qa(pag, '.cx-paso small').filter(function (s) { return !/₡/.test(s.textContent); }).concat(qa(pag, '.cx-socio-det'),
      qa(pag, '.cz-estado small').filter(function (s) { return /^Cada día se cierra solo/.test(s.textContent.trim()); }), notas(pag, /suman|Nada cambió|Es un texto corto/));
    qa(pag, '.cx-ahorro small').forEach(function (s) { L.push(s); });
    qa(pag, ':scope > .cx-h2').forEach(function (h) {
      var s = q(h, 'span');
      if (/^Cambios después de cerrar/.test(h.textContent) && s && s.textContent.trim() === '0') L.push(h);
    });
    qa(pag, '.cz-cambios > .cx-h2').forEach(function (h) { var s = q(h, 'span'); if (s && s.textContent.trim() === '0') L.push(h); });
    qa(pag, '.cz-cambios > .cx-nota,.cz-pend > .cx-nota,.cz-semana > .cx-nota').forEach(function (p) { if (/Nada cambió|Es un texto corto/.test(p.textContent)) L.push(p); });
    qa(pag, '.cx-nota').forEach(function (p) { if (/Nada cambió|Es un texto corto|suman/.test(p.textContent) && L.indexOf(p) < 0) L.push(p); });
    var r = q(pag, '.ca-cx-resumen small'); if (r) r.classList.add('ca-cx-rep');
    explicar(pag, L);
  }
  /* ---------- Bolsa: la cuenta de la semana, en un renglón ---------- */
  function bolsa(pag) {
    var sem = q(pag, ':scope > .cb-sem');
    if (!sem) return;
    var f = qa(sem, '.cb-sem-f'), res = f.filter(function (x) { return /Entró|Salió/.test(x.textContent); })
      .map(function (x) { var b = q(x, 'b'); return (/Entró/.test(x.textContent) ? '+' : '−') + (b ? b.textContent.trim().replace(/^[+−-]/, '') : ''); }).join(' · ');
    pliegue(pag, sem, [sem], 'La semana en la bolsa', res, 'semana');
  }
  /* ---------- Fiados: quién debe y cuánto a la vista; los fiados uno por uno, a un toque ---------- */
  function fiados(pag) {
    qa(pag, '.cf-cli').forEach(function (c) {
      var l = q(c, ':scope > .cf-fiados'), n = l ? l.children.length : 0;
      if (n < 4) return;
      pliegue(c, q(c, ':scope > .cf-acc'), [l], 'Ver los ' + n + ' fiados', '', 'c-' + ((q(c, '.cf-q b') || {}).textContent || ''), 'ca-cx-pl-dentro');
    });
  }
  /* ---------- Productos: la lista manda; lo demás en renglones ---------- */
  function productos(pag) {
    var pie = q(pag, ':scope > .cx-pie');
    var mas = seccion(pag, /^Lo que más se botó/);
    if (mas) {
      mas.h.classList.add('ca-cx-pl-h');
      var fin = mas.nodos.filter(function (n) { return !n.matches('.cp2-puente'); });
      pliegue(pag, mas.h, fin, 'Lo que más se botó', mas.monto.trim(), 'botado');
    }
    var pu = q(pag, ':scope > .cp2-puente');
    if (pu) pliegue(pag, pu, [pu], 'Lo que se compró: a dónde fue', (q(pu, '.cp2-puente-h b') || {}).textContent || '', 'puente');
    var con = seccion(pag, /^Cómo se conecta/);
    if (con) { con.h.classList.add('ca-cx-pl-h'); pliegue(pag, con.h, con.nodos, 'Ver estas cifras en otras pantallas', '', 'conecta'); }
    qa(pag, '.cp2-colon .cp2-ley small').forEach(function (s) { s.classList.add('ca-cx-rep'); });
    void pie;
  }
  /* ---------- Desechos ---------- */
  function desechos(pag) {
    var imp = q(pag, ':scope > .cp2-impacto');
    if (imp) {
      var bs = qa(imp, 'p b'), t = q(imp, '.cp2-impacto-t'); if (t) t.classList.add('ca-cx-rep');
      pliegue(pag, imp, [imp], 'Cuánto cuesta lo botado', bs[1] ? 'Reponerlo: vender ' + bs[1].textContent : '', 'impacto');
    }
    var k = q(pag, ':scope > .cp2-kpis'), regla = q(pag, ':scope > .cp2-regla'), pie = q(pag, ':scope > .cx-pie');
    if (k) pliegue(pag, k, [k], 'Por sección y de dónde llegó', '', 'secciones');
    var dia = seccion(pag, /^Día por día/);
    if (dia) { dia.h.classList.add('ca-cx-pl-h'); pliegue(pag, dia.h, dia.nodos.filter(function (n) { return n !== regla; }), 'Día por día', '', 'dias'); }
    if (regla) pliegue(pag, pie, [regla], 'Cómo se cuentan los desechos', '', 'como', 'ca-cx-pl-como');
  }

  /* =========================================================
     Computadora (v162): la pantalla se acomoda en dos columnas parejas. Nada se quita: solo cambia de lugar.
     En el teléfono no se toca nada de esto.
     ========================================================= */
  var ancha = window.matchMedia ? window.matchMedia('(min-width:1024px)') : null;
  // por vista: lo que va en la columna de la izquierda (lo principal); lo demás va a la derecha
  var IZQ = {
    caja: '.cx-cab,.ca-cx-a,.cx-turno',
    ingresos: '.cx-cab,.cv-pos,.cv-traer,.cm-sem',
    compras: '.cx-cab,.cm-sem,[data-cx="cm-otra"]',
    inversiones: '.cx-cab,.iv-per,.iv-dos,.cm-sem,.cm-pg,.iv-pr',
    gastos: '.cx-cab,.cg-reparto,.ca-cx-pl-como',
    fijos: '.cx-cab,.cg-reparto,.ca-cx-pl-como',
    bolsa: '.cx-cab,.ca-cx-pl,.cb-socios',
    admin: '.cx-cab,.ca-cx-resumen,.cx-socio,.cx-pasos',
    ganancia: '.cx-cab,.cx-cajitas,.cx-tarjeta,.cx-reparto-mini',
    resultado: '.cx-cab,.cz-banner,.cz-nota-dia,.cx-res-fin,.cz-cuadra,.cz-partes,.cx-segundo,.ca-cx-ex-b',
    productos: '.cx-cab,.cp2-colon,.cp2-kpis,.ca-cx-pl',
    desechos: '.cx-cab,.cm-sem,.ca-cx-pl',
    fiados: '.cx-cab,.cf-cli',
    'compras-pagar': '.cx-cab'
  };
  var SOLOS = '.ca-cx-pl,.ca-cx-ex-b,.cx-res,.ca-cx-resumen,.cx-tarjeta,.cx-pasos,.cx-segundo,.cf-regla';   // bloques que van por su cuenta
  function tiene(n, s) { return n.matches(s) || !!n.querySelector(s); }
  function caja2(clase, padre) { var x = d.createElement('div'); x.className = clase; if (padre) padre.appendChild(x); return x; }

  function columnasInicio(pag) {
    var cuadros = q(pag, ':scope > .cx-cuadros'); if (!cuadros) return;
    var top = caja2('ca-cx-top'), a = caja2('ca-cx-ta', top), b = caja2('ca-cx-tb', top);
    var h = q(pag, ':scope > .cx-heroe'), g = q(pag, ':scope > .cx-sem-gan'), aviso = q(pag, ':scope > .cx-urgente') || q(pag, ':scope > .cx-calma');
    pag.insertBefore(top, h || aviso || cuadros);
    if (h) { a.appendChild(h); if (g) a.appendChild(g); if (aviso) b.appendChild(aviso); }
    else { if (aviso) a.appendChild(aviso); b.appendChild(cuadros); }   // quien no es socio: el aviso y su caja
    if (!b.firstChild || !a.firstChild) top.classList.add('ca-cx-top-1');
    // «Más» llena lo que le falte a la última fila de «Más del Control»
    var mas = q(pag, '.ca-cx-mas'), fila = q(mas, '.cx-fila.cx-mas');
    if (fila) { var n = qa(mas, '.cx-cuadro').length % 4; fila.style.gridColumn = 'span ' + (n ? 4 - n : 4); }
  }

  function columnas(pag, v) {
    if (!ancha || !ancha.matches || v === 'mas' || v === 'finanzas') return;
    if (v === 'inicio') { columnasInicio(pag); return; }
    var sel = IZQ[v]; if (!sel) return;
    var pie = q(pag, ':scope > .cx-pie'), cambiar = q(pag, ':scope > .cx-quien-fila');
    var items = Array.prototype.slice.call(pag.children).filter(function (n) { return n !== pie && n !== cambiar && !n.matches('.cx-barra,.cx-semana'); });
    // un título y lo que le sigue van juntos
    var grupos = [], abierto = null;
    items.forEach(function (n) {
      if (n.matches('.cx-h2:not(.ca-cx-pl-h)')) { abierto = [n]; abierto.titulo = true; grupos.push(abierto); }
      else if (n.matches(SOLOS)) { grupos.push([n]); abierto = null; }
      else if (abierto) abierto.push(n);
      else grupos.push([n]);
    });
    var A = [], B = [];
    grupos.forEach(function (g) { (g.some(function (n) { return tiene(n, sel); }) ? A : B).push(g); });
    // Caja: si a la derecha no hay ningún título, los turnos se ponen allá para que la columna no quede coja
    if (v === 'caja' && !B.some(function (g) { return g.titulo; })) {
      for (var i = A.length - 1; i >= 0; i--) if (A[i].some(function (n) { return tiene(n, '.cx-turno'); })) B.unshift(A.splice(i, 1)[0]);
    }
    var soloCabeza = function (L) { return !L.some(function (g) { return g.some(function (n) { return !n.matches('.cx-cab'); }); }); };
    if (!items.length) return;
    var cols = caja2('ca-cx-cols'), dos = B.length > 0 && !soloCabeza(B) && A.length > 0;
    pag.insertBefore(cols, items[0]);
    var a = caja2('ca-cx-col ca-cx-col-a', cols);
    A.forEach(function (g) { g.forEach(function (n) { a.appendChild(n); }); });
    var destino = dos ? caja2('ca-cx-col ca-cx-col-b', cols) : a;
    B.forEach(function (g) { g.forEach(function (n) { destino.appendChild(n); }); });
    if (!dos) cols.classList.add('ca-cx-uno');
    // los botones de anotar quedan debajo de la cifra, no flotando encima de la lista
    if (pie) { var cab = q(a, ':scope > .cx-cab'); a.insertBefore(pie, cab ? cab.nextSibling : a.firstChild); }
  }
  if (ancha) {
    var cambio = function () { try { if (window.CX && CX.pintar) CX.pintar(); } catch (e) {} };
    if (ancha.addEventListener) ancha.addEventListener('change', cambio); else if (ancha.addListener) ancha.addListener(cambio);
  }

  function decorar() {
    var raiz = d.getElementById('cx'); if (!raiz) return;
    var pag = q(raiz, '.cx-pagina'); if (!pag || pag.getAttribute('data-ca-hecho')) return;
    pag.setAttribute('data-ca-hecho', '1');
    var v = raiz.dataset.vista;
    try { barra(pag); semana(pag); cabecera(pag); } catch (e) { console.error(e); }
    try {
      if (v === 'inicio') { heroe(pag); inicioArriba(pag); inicio(pag); }
      else if (v === 'admin') { resumenEnCierre(pag); cierre(pag); }
      else if (v === 'mas') enMas(pag);
      else if (v === 'finanzas') finanzas(pag);
      else if (v === 'caja') { sinCifra(pag); caja(pag); }
      else if (v === 'ingresos') { diaAbierto(pag); ventas(pag); }
      else if (v === 'compras') { diaAbierto(pag); compras(pag); }
      else if (v === 'inversiones') diaAbierto(pag);
      else if (v === 'gastos' || v === 'fijos') gastos(pag);
      else if (v === 'productos') productos(pag);
      else if (v === 'desechos') desechos(pag);
      else if (v === 'bolsa') bolsa(pag);
      else if (v === 'fiados') { fiados(pag); explicar(pag, qa(pag, ':scope > .cf-regla'), 'Cómo funcionan los fiados'); }
      else if (v === 'ganancia') { var kc = q(pag, '.cx-cifra.cx-t-mal'), fg = diaElegido(); if (kc && fg && clDateAdd(clMonday(fg), 6) >= hoyISO()) kc.classList.add('ca-parcial'); ganancia(pag); }
      else if (v === 'resultado') { var fin = q(pag, '.cx-res-fin.neg'), f = diaElegido(); if (fin && f && !cerrado(f)) fin.classList.add('ca-parcial'); resultadoAbierto(pag); resultado(pag); }
    } catch (e) { console.error(e); }
    try { columnas(pag, v); } catch (e) { console.error(e); }
  }

  /* ---------- Las hojas de siempre (Ajustes, Personal): lo largo queda en renglones ---------- */
  function plegarViejo(el, titulo) {
    if (!el || el.closest('.ca-cx-vp')) return;
    var det = d.createElement('details'); det.className = 'ca-cx-vp';
    det.innerHTML = '<summary></summary>'; det.firstChild.textContent = titulo;
    el.parentNode.insertBefore(det, el); det.appendChild(el);
  }
  function viejas() {
    qa(d, '#settings .panel').forEach(function (p) { var h = q(p, 'h2'); plegarViejo(p, h ? h.textContent.trim() : 'Cómo abrirlo'); });
    plegarViejo(d.querySelector('#staff .rubrica-panel'), 'Desempeño y salario por rúbricas');
    plegarViejo(d.getElementById('rubricaCatalogPanel'), 'Trabajos de cada rúbrica');
    plegarViejo(d.querySelector('#staff .callout'), 'Cómo corregir al personal');
  }

  Calma.listo(function () {
    try { viejas(); } catch (e) { console.error(e); }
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
