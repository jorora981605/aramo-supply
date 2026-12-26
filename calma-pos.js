// calma-pos.js — «Calma» · ARAMO POS computadora (pos/index.html).
// Solo se carga con el interruptor prendido, en: pos/index.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (solo pone cosas NUEVAS: no toca nada del programa ni de pos-web.js):
//   1) pone en <html> data-ca-suc="moravia|angeles" para que el CSS pinte con el color de la tienda
//   2) crea el botón «Pantalla» (data-calma="pantalla") que abre la hoja de letra grande y diseño
//   3) marca con data-ca-e los textos que empiezan con un emoji de interfaz (recibo, lápiz, tuerca…) para que el CSS
//      cambie ese emoji por un ícono de trazo. Solo agrega atributos: nunca cambia el texto ni mueve nada del programa.
//   4) celular: carrito plegado/abierto (clase ca-po-carrito en <html>), botón «Más» al final de la barra de abajo (hoja con el resto
//      de los destinos y «Pantalla»), y etiquetas data-ca-l en las celdas de las tablas para verlas como tarjetas.
//   5) textos: números con basura de decimales (19.000000000000004) a 3 decimales y días/meses en inglés → español (solo lo que se ve).
//   6) pantallas simples (punto 50 del dueño): primero lo que se vino a ver, lo demás en renglones que se abren. Nada se mueve ni se borra
//      del programa: se agregan cuadros y botones propios (.ca-po-…) y atributos data-ca-… que el CSS usa para ordenar o esconder.
//   7) quien ya entró a ARAMO en esta tienda no vuelve a poner su clave para abrir el turno (punto 55), y una caja que quedó abierta de
//      otro día sale como urgente (punto 57). La persona la dice pos-web.js (POSWEB.persona); sin sesión se pide el PIN como siempre.
(function () {
  'use strict';
  var d = document, h = d.documentElement;

  function tienda() {
    var s = null;
    try { s = new URLSearchParams(location.search).get('suc'); } catch (e) {}
    if (!s) { try { s = sessionStorage.getItem('pos_suc'); } catch (e) {} }
    if (!s) { try { s = JSON.parse(localStorage.getItem('aramo_local')); } catch (e) {} }
    return s === 'moravia' || s === 'angeles' ? s : '';
  }
  function ponerTienda() { var s = tienda(); if (s) h.setAttribute('data-ca-suc', s); else h.removeAttribute('data-ca-suc'); }
  ponerTienda();

  function boton() {
    if (d.querySelector('.ca-po-pantalla')) return;
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'ca-po-pantalla'; b.setAttribute('data-calma', 'pantalla');
    b.setAttribute('aria-label', 'Pantalla: letra grande y diseño de la app');
    b.innerHTML = '<i>' + window.Calma.icono('pantalla', { t: 18 }) + '</i><span>Pantalla</span>';
    d.body.appendChild(b);
  }

  /* ---- emojis de interfaz → ícono ---- */
  var EMO = /^\s*((?:\p{Extended_Pictographic}|[✓✕✎⌂▶⬇])[️‍]*)+\s*/u;
  var ICONO = { '\u{1F4B0}': 'billetera', '\u{1F4B5}': 'efectivo', '\u{1F4B3}': 'tarjeta', '\u{1F4F1}': 'sinpe', '\u{1F500}': 'repetir',
    '\u{1F4D2}': 'libro', '\u{1F5D1}': 'borrar', '\u{1F50D}': 'buscar', '➕': 'mas', '\u{1F4CB}': 'lista', '\u{1F4CA}': 'grafico',
    '\u{1F4E6}': 'paquete', '\u{1F4E5}': 'bajar', '\u{1F4E4}': 'subir', '✏': 'editar', '✎': 'editar', '⚙': 'ajustes',
    '\u{1F9FE}': 'recibo', '\u{1F504}': 'actualizar', '\u{1F513}': 'candado', '\u{1F512}': 'candado', '\u{1F510}': 'candado',
    '\u{1F464}': 'persona', '\u{1F550}': 'reloj', '\u{1F4C5}': 'fecha', '\u{1F7E2}': 'ok', '⚖': 'balanza', '\u{1F9FA}': 'canasta',
    '☁': 'nube', '\u{1F440}': 'ojo', '\u{1F4BE}': 'descargar', '\u{1F3F7}': 'precio', '✅': 'ok', '✓': 'ok', '⚠': 'alerta',
    '\u{1F4B2}': 'precio', '\u{1F6F5}': 'moto', '\u{1F4F2}': 'telefono', '✕': 'cerrar', '❌': 'cerrar', '⭐': 'estrella',
    '\u{1F6D2}': 'carrito', '\u{1F465}': 'clientes', '\u{1F4C4}': 'hoja', 'ℹ': 'info', '\u{1F514}': 'aviso', '\u{1F4DD}': 'nota',
    '\u{1F3EA}': 'tienda', '\u{1F4CD}': 'ubicacion', '\u{1F5A5}': 'pantalla', '\u{1F534}': 'alerta', '⌂': 'inicio', '▶': 'siguiente',
    '⬇': 'bajar', '\u{1F4A1}': 'info', '\u{1F381}': 'regalo', '\u{1F517}': 'copiar', '\u{1F4F7}': 'qr' };
  // lugares donde el emoji es dato (foto del producto, categoría) o ya tiene su propio dibujo en el CSS
  var FUERA = '.product-card,.bm-tr,.sdrop-item,.ent-drop-item,.nav-icon,.logo-icon,.pm-modo-icon,.cart-empty-icon,.bm-search-icon,.search-icon,' +
    '.pw-logo,.pw-pill,.pp-boton,.cajero-card,.recharts-wrapper,.apertura-card > div:nth-child(1),.ca-po-pantalla,pre,textarea,select,option,input,script,style';

  function quitar(p) {
    p.removeAttribute('data-ca-e'); p.removeAttribute('data-ca-solo'); p.removeAttribute('data-ca-fx'); p.style.removeProperty('--ca-e-i');
  }
  // Primero se leen todos los estilos y después se escribe todo (así el navegador calcula el diseño una sola vez, no una por texto)
  function evaluar(t) {
    var p = t.parentNode;
    if (!p || p.nodeType !== 1 || t.previousSibling) return null;
    var txt = t.nodeValue, m = txt && EMO.exec(txt);
    if (!m) return p.hasAttribute('data-ca-e') ? { p: p, quitar: true } : null;
    if (p.closest(FUERA)) return null;
    var resto = txt.slice(m[0].length) + p.textContent.slice(txt.length);
    var solo = !resto.trim() && p.tagName === 'BUTTON';
    if (!resto.trim() && !solo) return null;                   // un emoji suelto que no es botón: es dato (foto), se deja
    var fx = false;
    if (/flex|grid/.test(getComputedStyle(p).display)) { if (p.children.length) return null; fx = true; }
    var clave = Array.from(m[0].replace(/[️‍\s]/g, ''))[0] || '';
    return { p: p, nombre: ICONO[clave] || '', solo: solo, fx: fx };
  }
  function aplicar(a) {
    var p = a.p;
    if (a.quitar) return quitar(p);
    if (a.fx) p.setAttribute('data-ca-fx', '');
    p.setAttribute('data-ca-e', a.nombre);
    if (a.nombre) p.style.setProperty('--ca-e-i', 'var(--ca-i-' + a.nombre + ')');
    if (a.solo) p.setAttribute('data-ca-solo', '');
  }
  function procesar(L) {
    var ts = [], vistos = window.Set ? new Set() : null, i, j;
    for (i = 0; i < L.length; i++) {
      var n = L[i];
      if (!n || (n.isConnected === false)) continue;
      if (n.nodeType === 3) { if (!vistos || !vistos.has(n)) { if (vistos) vistos.add(n); ts.push(n); } continue; }
      if (n.nodeType !== 1) continue;
      tablasEn(n); campos(n);
      var w = d.createTreeWalker(n, 4, null), t;
      while ((t = w.nextNode())) { if (vistos) { if (vistos.has(t)) continue; vistos.add(t); } ts.push(t); }
    }
    for (i = 0; i < ts.length; i++) texto(ts[i]);
    var acc = [];
    for (i = 0; i < ts.length; i++) { var a = evaluar(ts[i]); if (a) acc.push(a); }
    for (j = 0; j < acc.length; j++) aplicar(acc[j]);
  }

  /* ---- celular: carrito plegado / abierto ---- */
  var TEL = window.matchMedia ? window.matchMedia('(max-width:820px)') : { matches: false };
  d.addEventListener('click', function (e) {
    if (!TEL.matches || !e.target.closest) return;
    var cab = e.target.closest('.pos-cart-header');
    if (cab) { h.classList.toggle('ca-po-carrito'); cab.setAttribute('aria-expanded', h.classList.contains('ca-po-carrito') ? 'true' : 'false'); }
  });
  window.addEventListener('hashchange', function () { h.classList.remove('ca-po-carrito'); });
  function cabecera() {
    var q = TEL.matches && d.querySelector('.pos-search-bar input[placeholder^="Buscar producto o"]');
    if (q) q.setAttribute('placeholder', window.innerWidth < 380 ? 'Buscar' : 'Buscar o escanear');   // en el celular angosto no cabe
    var c = d.querySelector('.pos-cart-header');
    if (c && !c.hasAttribute('role')) { c.setAttribute('role', 'button'); c.setAttribute('tabindex', '0'); c.setAttribute('aria-expanded', 'false'); c.setAttribute('aria-label', 'Carrito: tocá para abrir o cerrar la lista'); }
  }
  d.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('pos-cart-header') && TEL.matches) { e.preventDefault(); e.target.click(); }
  });

  /* ---- celular: «Más» al final de la barra de abajo ---- */
  function mas() {
    var nav = d.querySelector('.sidebar-nav');
    if (!nav || nav.querySelector('.ca-po-mas')) return;
    var b = d.createElement('button');
    b.type = 'button'; b.className = 'nav-link ca-po-mas';
    b.innerHTML = '<span class="nav-icon"></span>Más';
    nav.appendChild(b);
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ca-po-mas');
    if (!b) return;
    var L = Array.prototype.slice.call(d.querySelectorAll('.sidebar-nav .nav-link:not(.ca-po-mas)')).slice(TEL.matches ? 4 : 99), html = '';
    for (var i = 0; i < L.length; i++) {
      var ref = L[i].getAttribute('href') || '';
      html += '<a class="ca-po-fila" href="' + window.Calma.esc(ref) + '" data-ca-d="' + window.Calma.esc(ref.replace('#/', '')) + '"><i></i><span>' + window.Calma.esc(Array.prototype.filter.call(L[i].childNodes, function (x) { return x.nodeType === 3; }).map(function (x) { return x.nodeValue; }).join('').trim()) + '</span></a>';
    }
    html += '<button type="button" class="ca-po-fila" data-calma="pantalla" data-ca-d="pantalla"><i></i><span>Pantalla</span><small>Letra grande y diseño de la app</small></button>';
    var hoja = window.Calma.hoja('Más', '<div class="ca-po-filas">' + html + '</div>');
    if (hoja) hoja.addEventListener('click', function (ev) { if (ev.target.closest && ev.target.closest('a.ca-po-fila')) window.Calma.cerrar(); });
  });

  /* ---- tablas como tarjetas en el celular: cada celda sabe su título ---- */
  function tabla(t) {
    var ths = Array.prototype.map.call(t.querySelectorAll('thead th'), function (x) { return x.textContent.trim(); });
    if (!ths.length) return;
    t.setAttribute('data-ca-t', ths[0].toLowerCase().replace(/[^a-z#áéíóúñ]+/g, '') + '-' + ths.length);
    var F = t.querySelectorAll('tbody tr');
    for (var i = 0; i < F.length; i++) fila(F[i], ths);
  }
  function fila(tr, ths) {
    if (tr.hasAttribute('data-ca-f')) return;
    var T = tr.children;
    for (var i = 0; i < T.length; i++) if (!(T[i].colSpan > 1) && ths[i]) T[i].setAttribute('data-ca-l', ths[i]);
    tr.setAttribute('data-ca-f', '');
  }
  function tablasEn(n) {
    if (n.nodeType !== 1) return;
    if (n.tagName === 'TR' || n.tagName === 'TBODY') { var t = n.closest('table'); if (t) tabla(t); return; }
    if (n.tagName === 'TABLE') return tabla(n);
    var L = n.querySelectorAll ? n.querySelectorAll('table') : [];
    for (var i = 0; i < L.length; i++) tabla(L[i]);
  }

  /* ---- textos: decimales de más y fechas en inglés ---- */
  var DIAS = { Monday: 'Lunes', Tuesday: 'Martes', Wednesday: 'Miércoles', Thursday: 'Jueves', Friday: 'Viernes', Saturday: 'Sábado', Sunday: 'Domingo' };
  var MESES = { January: 'enero', February: 'febrero', March: 'marzo', April: 'abril', May: 'mayo', June: 'junio', July: 'julio', August: 'agosto',
    September: 'septiembre', October: 'octubre', November: 'noviembre', December: 'diciembre' };
  var RUIDO = /(\d+)\.(\d{7,})/g, INGLES = /\b(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday|January|February|March|April|May|June|July|August|September|October|November|December)\b/g;
  function redondo(_, a, b) { var v = Number(a + '.' + b); return isFinite(v) ? String(Number(v.toFixed(3))) : _; }
  function texto(t) {
    var v = t.nodeValue; if (!v) return;
    var n = v;
    if (RUIDO.test(n)) n = n.replace(RUIDO, redondo);
    RUIDO.lastIndex = 0;
    if (INGLES.test(n)) n = n.replace(INGLES, function (w) { return DIAS[w] || MESES[w]; });
    INGLES.lastIndex = 0;
    if (/Tiquete — VTA-/.test(n) && t.parentNode && t.parentNode.classList && t.parentNode.classList.contains('modal-title')) n = n.replace(/Tiquete — VTA-\d+-(\d+)/, 'Tiquete $1');
    var p = t.parentNode;
    // título del tiquete: el programa lo arma en dos pedazos de texto («Tiquete — » y el número)
    if (p && p.classList && p.classList.contains('modal-title') && /Tiquete — $/.test(n) && t.nextSibling && t.nextSibling.nodeType === 3 && /^VTA-\d+-\d+$/.test(t.nextSibling.nodeValue)) {
      var sig = t.nextSibling; sig.nodeValue = sig.nodeValue.replace(/^VTA-\d+-/, ''); n = n.replace(/— $/, '');
    }
    var p = t.parentNode;
    if (p && p.nodeType === 1 && p.closest && /^\s*(\u{1F4CD}|\u{1F4E6}|⚖|\u{1F9F4}|\u{1F4A7}|\u{1F9EA}|\u{1F95B}|\u{1F4CF})/u.test(n) &&
        (p.closest('.pw-sucs') || (p.tagName === 'LABEL' && p.querySelector('input[name="unidad"]'))))
      n = n.replace(/^\s*\S[\uFE0F\u200D]*\s*/u, '');   // tiendas y unidades: el ícono lo pone el CSS, no el emoji
    if (TECNICAS.test(n)) n = llano(n);
    if (TEL.matches && p && p.nodeType === 1) n = cortito(n, p);
    if (n !== v) t.nodeValue = n;
  }
  /* palabras de todos los días (solo cambia lo que se ve) */
  var TECNICAS = /k[aá]rdex|arqueo|ítem|transacci|\b1 ventas\b/i;
  function llano(n) {
    return n.replace(/\b1 ventas\b/, '1 venta').replace('Historial / Kardex', 'Historial')
      .replace('Kardex — historial de movimientos de inventario', 'Lo que entró y salió del inventario')
      .replace('para llevar un Kardex completo', 'para llevar la cuenta')
      .replace('Resultado del Arqueo', 'Resultado')
      .replace('Total contado (arqueo)', 'Total contado')
      .replace('Arqueo — Dinero Físico Contado', 'Plata contada')
      .replace('Realiza el arqueo y cierra el turno', 'Contá la plata y cerrá el turno')
      .replace(/(\d+) transacci(ón|ones)\b/g, function (m, c) { return c + (c === '1' ? ' venta' : ' ventas'); })
      .replace(/(\d+) ítems?\b/g, function (m, c) { return c + (c === '1' ? ' producto' : ' productos'); });
  }

  /* celular: sin atajos de teclado, sin repetir el total y sin «ítems» (solo cambia lo que se ve) */
  function cortito(n, p) {
    var c = p.classList;
    if (c.contains('pos-cart-info')) return n.replace(/ · ₡[\d\s.,]+$/, '');
    if (c.contains('btn-cobrar')) return n.replace('F12 — ', '');
    if (c.contains('bm-btn-ok')) return n.replace('ENTER — ', '');
    if (c.contains('bm-btn-esc')) return n.replace('ESC — ', '');
    if (p.getAttribute('data-ca-l') === 'Stock') return n.replace(/^(-?\d+)\.0+$/, '$1').replace(/^(-?\d+\.\d*?)0+$/, '$1');
    return n;
  }
  function campos(n) {
    if (n.nodeType !== 1) return;
    var L = n.matches && n.matches('.adj-input') ? [n] : (n.querySelectorAll ? n.querySelectorAll('.adj-input') : []);
    for (var i = 0; i < L.length; i++) if (/\.\d{7,}/.test(L[i].value) && d.activeElement !== L[i]) L[i].value = String(Number(Number(L[i].value).toFixed(3)));
  }

  var cola = [], pendiente = false;
  function vaciar() {
    pendiente = false; var L = cola; cola = [];
    procesar(L);
    cabecera(); mas(); simplificar();
  }
  function mirar() {
    procesar([d.body]);
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') cola.push(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) cola.push(m.addedNodes[j]);
      }
      if (cola.length && !pendiente) { pendiente = true; (window.requestAnimationFrame || setTimeout)(vaciar, 30); }
    }).observe(d.body, { childList: true, subtree: true, characterData: true });
  }

  /* =========================================================
     6 · PANTALLAS SIMPLES. Se repasa después de cada cambio del programa; solo escribe cuando algo cambió.
     ========================================================= */
  function $(s, c) { return (c || d).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || d).querySelectorAll(s)); }
  function pon(el, k, v) {
    if (!el) return;
    if (v === false || v == null) { if (el.hasAttribute(k)) el.removeAttribute(k); }
    else if (el.getAttribute(k) !== String(v)) el.setAttribute(k, v);
  }
  function escribe(el, t) { if (el && el.textContent !== t) el.textContent = t; }
  function pinta(el, html) { if (el && el.__ca !== html) { el.__ca = html; el.innerHTML = html; } }
  function hacer(tag, cls) { var e = d.createElement(tag); if (tag === 'button') e.type = 'button'; e.className = cls; return e; }
  function limpio(s) { return String(s || '').replace(/^\s*(?:(?:\p{Extended_Pictographic}|[✓⬆⬇])[️‍]*)+\s*/u, '').trim(); }
  function cifra(s) { var m = String(s || '').replace(/[^\d-]/g, ''); return m ? parseInt(m, 10) || 0 : 0; }
  function esc(s) { return window.Calma.esc(s); }
  function de(el) { return el ? el.textContent.trim() : ''; }

  /* un renglón cerrado: título a la izquierda, resumen a la derecha; al tocarlo aparece lo que guarda */
  function pliegue(cont, k, titulo, resumen, els, antes) {
    if (!cont) return;
    var b = $(':scope > .ca-po-pl[data-k="' + k + '"]', cont);
    els = (els || []).filter(Boolean);
    if (!els.length) { if (b) b.remove(); return; }
    if (!b) {
      b = hacer('button', 'ca-po-pl'); b.innerHTML = '<span></span><small></small><i aria-hidden="true"></i>';
      b.setAttribute('data-k', k); b.setAttribute('aria-expanded', 'false');
      if (antes && antes.parentNode === cont) cont.insertBefore(b, antes); else cont.appendChild(b);
    }
    escribe(b.children[0], titulo); escribe(b.children[1], resumen || '');
    var ab = b.getAttribute('aria-expanded') === 'true';
    els.forEach(function (e) { pon(e, 'data-ca-pl', k); pon(e, 'data-ca-cerrado', ab ? false : ''); });
    return b;
  }
  /* cifras en renglones; lo que está en cero se junta en uno solo */
  function renglones(filas) {
    var hay = '', cero = [];
    filas.forEach(function (f) {
      if (f[2]) cero.push(f[0].toLowerCase().replace('sinpe', 'SINPE').replace('iva', 'IVA'));
      else hay += '<div' + (f[3] ? ' class="' + f[3] + '"' : '') + '><dt>' + esc(f[0]) + '</dt><dd>' + esc(f[1]) + '</dd></div>';
    });
    return '<dl class="ca-po-lista">' + hay + (cero.length ? '<div class="ca-po-cero">Sin movimiento: ' + esc(cero.join(', ')) + '</div>' : '') + '</dl>';
  }

  /* ---- Caja: cuánto debe haber, cuánto se vendió y lo demás en una lista corta ---- */
  function caja(p) {
    var T = {}, contenedores = [];
    $$('.stat-card', p).forEach(function (c) {
      var l = limpio(de($('.stat-label', c)));
      T[l] = { c: c, v: de($('.stat-value', c)), s: de($('.stat-sub', c)) };
      if (contenedores.indexOf(c.parentNode) < 0) contenedores.push(c.parentNode);
    });
    var m = $(':scope > .ca-po-caja', p), ef = T['Efectivo en Caja'], dist = $(':scope > .card:not(:has(table))', p);
    if (!ef) { if (m) m.remove(); pliegue(p, 'pago', '', '', []); return; }
    if (!m) { m = hacer('div', 'ca-po-caja'); p.insertBefore(m, contenedores[0]); }
    contenedores.forEach(function (c) { if (c !== p) pon(c, 'data-ca-orig', ''); });
    var tar = T['Tarjeta + 📱 SINPE'] || T['Tarjeta + SINPE'] || {}, m2 = /T:\s*(.+?)\s*·\s*S:\s*(.+)$/.exec(tar.s || '') || ['', '₡0', '₡0'];
    var tv = T['Total Ventas'] || {}, n = (T['Tiquetes'] || {}).v || '0', fondo = (T['Fondo inicial'] || {}).v || '';
    var fiado = /Fiado:\s*(₡[\d\s.,-]*\d)/.exec(tv.s || ''), des = /Desecho:\s*(₡[\d\s.,-]*\d)/.exec(tv.s || ''), dcto = (T['Descuentos dados'] || {}).v || '₡0';
    var efv = String(ef.s || '').replace(/^Ventas efectivo:\s*/, '');
    var filas = [['Abierto', ((T['Apertura'] || {}).v || '').replace(/\/\d{4}/, ''), false], ['Tarjeta', m2[1], !cifra(m2[1])], ['SINPE', m2[2], !cifra(m2[2])]];
    var sp = T['SINPE por destinatario'];
    if (sp) $$(':scope > div:not(.stat-label):not(.stat-sub)', sp.c).forEach(function (x) { filas.push(['SINPE a ' + de(x.firstElementChild), de(x.lastElementChild), false, 'ca-po-dentro']); });
    filas.push(['Fiado', fiado ? fiado[1] : '₡0', !fiado], ['Desechos', des ? des[1] : '₡0', !des], ['Descuentos dados', dcto, !cifra(dcto)]);
    var h = '<div class="ca-po-heroe"><small>Debe haber en la caja</small><b>' + esc(ef.v) + '</b><span>Fondo ' + esc(fondo) + ' + efectivo ' + esc(efv) + '</span></div>' +
      '<div class="ca-po-grande"><span>' + esc(n) + (n === '1' ? ' venta' : ' ventas') + '</span><b>' + esc(tv.v || '₡0') + '</b></div>' + renglones(filas);
    var caj = $(':scope > .ca-po-caja-l', m) || m.appendChild(hacer('div', 'ca-po-caja-l'));
    pinta(caj, h);
    if (dist) {
      var metodos = (cifra(efv) ? 1 : 0) + (cifra(m2[1]) ? 1 : 0) + (cifra(m2[2]) ? 1 : 0);
      if (metodos > 1) pliegue(p, 'pago', 'Cómo pagaron', 'gráfico', [dist], dist);
      else { pliegue(p, 'pago', '', '', []); pon(dist, 'data-ca-orig', ''); }
      if (metodos > 1) pon(dist, 'data-ca-orig', false);
    }
  }

  /* ---- Cierre del turno: primero se cuenta; falta o sobra aparece cuando ya hay algo contado ---- */
  function cierre() {
    var g = $('.modal > div[style*="grid-template-columns: 1fr 370px"]');
    if (!g) return;
    var md = g.parentNode, L = g.children[0], R = g.children[1];
    if (!L || !R) return;
    pon(md, 'data-ca-cierre', '');
    var K = $$(':scope > *:not(.ca-po-cab):not(.ca-po-pl)', L);
    if (K.length < 6) return;
    var info = K[1], ventas = K[3], res = K[5].children;
    var esperado = de(res[0] && res[0].lastElementChild), contado = de(res[1] && res[1].lastElementChild), dif = de(res[2] && res[2].lastElementChild);
    var I = info.children, quien = de(I[0] && I[0].lastElementChild), fondo = de(I[1] && I[1].lastElementChild);
    var efec = '', total = '';
    $$(':scope > div', ventas).forEach(function (f) {
      var t = limpio(de(f.firstElementChild));
      if (t === 'Efectivo') efec = de(f.lastElementChild);
      if (t === 'Total ventas') total = de(f.lastElementChild);
    });
    var cab = $(':scope > .ca-po-cab', L);
    if (!cab) { cab = hacer('div', 'ca-po-cab'); L.insertBefore(cab, L.firstChild); }
    pinta(cab, '<small>Debe haber en la caja</small><b>' + esc(esperado) + '</b><span>Fondo ' + esc(fondo) + ' + ventas en efectivo ' + esc(efec) + '</span>');
    pliegue(L, 'ventas', 'Ventas del turno', total, [ventas]);
    pliegue(L, 'turno', 'Datos del turno', quien, [info]);
    [K[0], K[2], K[4], K[5]].forEach(function (x) { pon(x, 'data-ca-orig', ''); });
    var R0 = R.children;
    if (R0.length > 2) {
      escribe(R0[0], 'Contá la plata');
      escribe(R0[1], 'Cuántos billetes y monedas hay');
      pon(R0[R0.length - 1], 'data-ca-orig', '');
    }
    $$('.den-sub', R).forEach(function (x) { pon(x, 'data-ca-cero', cifra(x.textContent) ? false : ''); });
    var pie = $('.modal-footer', md);
    if (!pie) return;
    var f = $(':scope > .ca-po-cf', pie);
    if (!f) { f = hacer('div', 'ca-po-cf'); f.setAttribute('role', 'status'); pie.insertBefore(f, pie.firstChild); }
    var d0 = cifra(dif), h, tono;
    if (!cifra(contado)) { tono = 'nada'; h = '<span>Todavía no contaste nada</span><small>Si cerrás así, queda como que falta todo.</small>'; }
    else {
      tono = !d0 ? 'ok' : d0 > 0 ? 'sobra' : 'falta';
      h = '<span>Contaste <b>' + esc(contado) + '</b></span><em>' + (!d0 ? 'Cuadra' : (d0 > 0 ? 'Sobran ' : 'Faltan ') + esc(dif.replace(/[+-]/g, ''))) + '</em>';
    }
    pon(f, 'data-t', tono); pinta(f, h);
  }

  /* ---- Reportes: cuánto se vendió arriba; lo que está en cero, en un renglón ---- */
  function reportes(p) {
    var g = $(':scope > .stats-grid', p), m = $(':scope > .ca-po-rep', p);
    if (!g) { if (m) m.remove(); return; }
    var T = {};
    $$('.stat-card', g).forEach(function (c) { T[limpio(de($('.stat-label', c)))] = { v: de($('.stat-value', c)), s: de($('.stat-sub', c)) }; });
    var tv = T['Total Ventas'];
    if (!tv) return;
    if (!m) { m = hacer('div', 'ca-po-rep'); p.insertBefore(m, g); }
    pon(g, 'data-ca-orig', '');
    var sinpe = null, pago = null;
    $$('.chart-container', p).forEach(function (c) {
      var t = de($('.chart-title', c));
      if (/SINPE/.test(t)) sinpe = c; else if (/Métodos de Pago/.test(t)) pago = c;
    });
    var n = cifra(tv.s), prom = (T['Ticket Promedio'] || {}).v || '', dc = (T['Descuentos dados'] || {}).v || '₡0', iva = (T['Impuestos'] || {}).v || '₡0';
    var filas = [['Descuentos dados', dc, !cifra(dc)], ['IVA cobrado', iva, !cifra(iva)]];
    var vacio = sinpe && $(':scope > p', sinpe);
    if (vacio) filas.push(['SINPE', '', true]);
    pon(sinpe, 'data-ca-orig', vacio ? '' : false);
    if (pago) {
      var ley = $$('.recharts-legend-item', pago);
      if (ley.length === 1) filas.unshift(['Cómo pagaron', 'solo ' + de(ley[0]).toLowerCase().replace('sinpe', 'SINPE'), false]);
      pon(pago, 'data-ca-orig', ley.length === 1 ? '' : false);
      pon(pago.parentNode, 'data-ca-una', ley.length === 1 ? '' : false);
    }
    pinta(m, '<div class="ca-po-heroe"><small>Vendido</small><b>' + esc(tv.v) + '</b><span>' + n + (n === 1 ? ' venta' : ' ventas') + (n > 1 ? ' · promedio ' + esc(prom) : '') + '</span></div>' + renglones(filas));
    var bajo = $(':scope > .card:not(.reportes-filtros)', p);
    if (bajo) {
      var tw = $('.table-wrapper', bajo), cuantos = de($('.card-header .badge', bajo));
      if (tw) pliegue(p, 'bajo', 'Poco o sin existencias', cuantos, [bajo], bajo);
    }
  }

  /* ---- Inventario: un solo renglón para buscar; categoría y orden, plegados ---- */
  function inventario(p) {
    var tb = $('.inventario-toolbar', p);
    if (!tb) return;
    var b = $(':scope > .ca-po-filtrar', tb);
    if (!b) { b = hacer('button', 'ca-po-filtrar'); b.innerHTML = '<i aria-hidden="true"></i><span>Filtros</span>'; b.setAttribute('aria-expanded', 'false'); tb.appendChild(b); }
    var sels = $$(':scope > select', tb), van = [];
    sels.forEach(function (s, i) {
      var o = s.options[s.selectedIndex];
      if (o && s.value && s.value !== 'nombre') van.push(i ? o.text.replace('Ordenar: ', 'por ').toLowerCase() : o.text);
    });
    var ab = b.getAttribute('aria-expanded') === 'true';
    escribe(b.lastElementChild, van.length ? van.join(' · ') : 'Filtros');
    pon(b, 'data-puesto', van.length ? '' : false);
    pon(p, 'data-ca-filtros', ab ? '' : false);
    /* cada producto en un renglón */
    $$('table[data-ca-t^="código-"] tbody tr', p).forEach(function (tr) {
      var c = {};
      for (var i = 0; i < tr.children.length; i++) c[tr.children[i].getAttribute('data-ca-l')] = tr.children[i];
      if (!c.Nombre) return;
      pon(c.Stock, 'data-ca-u', de(c.Unidad).replace('unidad', 'und'));
      var precio = c['Con IVA'];
      pon(precio, 'data-ca-cero', precio && !cifra(precio.textContent) ? '' : false);
      var est = limpio(de(c.Estado));
      pon(c.Estado, 'data-ca-ok', /^(Agotado|Bajo|Stock bajo|Crítico)/i.test(est) ? false : '');
      pon(tr, 'data-ca-agotado', /^Agotado/i.test(est) ? '' : false);
      pon(c['Código'], 'data-ca-nada', de(c['Código']) === '—' ? '' : false);
      pon(c['Mín.'], 'data-ca-nada', de(c['Mín.']) === '—' ? '' : false);
      pon(c.Costo, 'data-ca-nada', cifra(de(c.Costo)) ? false : '');
    });
  }

  /* ---- Cajeros: una línea por persona; Editar y Desactivar al tocarla ---- */
  function cajeros(pc) {
    pon(pc, 'data-ca-po', 'cajeros');
    $$('button', pc).forEach(function (b) {
      if (limpio(de(b)) !== 'Editar') return;
      var card = b.parentNode.parentNode, cab = card.firstElementChild;
      pon(card, 'data-ca-caj', '');
      pon(card.parentNode, 'data-ca-cajs', '');
      pon(cab, 'tabindex', '0'); pon(cab, 'role', 'button'); pon(cab, 'aria-expanded', card.hasAttribute('data-ca-ab') ? 'true' : 'false');
    });
  }

  /* ---- Ajustes del negocio ---- */
  function grupos(cont) {
    var R = {};
    $$('.form-group, .form-label', cont).forEach(function (g) {
      var l = g.classList.contains('form-label') ? g : $(':scope > .form-label', g);
      if (!l) return;
      R[limpio(l.childNodes[0] ? l.childNodes[0].textContent : '')] = l.parentNode;
    });
    return R;
  }
  function valor(g) { var i = g && $('input:not([type=checkbox]):not([type=radio]), select, textarea', g); if (!i) return ''; return i.tagName === 'SELECT' ? (i.selectedIndex >= 0 ? i.options[i.selectedIndex].text : '') : i.value; }
  function config(p) {
    $$('.card', p).forEach(function (card) {
      var cuerpo = $(':scope > .card-body', card), t = limpio(de($('.card-title', card)));
      if (!cuerpo) return;
      var G = grupos(cuerpo);
      if (/Datos de la Empresa/.test(t)) {
        var resto = ['Tipo de cédula', 'Número de cédula / Razón social', 'Código de actividad económica', 'Correo electrónico', 'Provincia', 'Cantón (código)', 'Distrito (código)'].map(function (k) { return G[k]; });
        var ced = valor(G['Número de cédula / Razón social']);
        $$(':scope > .form-row', cuerpo).forEach(function (r) { pon(r, 'data-ca-c', ''); });
        pon(cuerpo, 'data-ca-emp', '');
        pliegue(cuerpo, 'fiscal', 'Datos para Hacienda', ced ? 'cédula ' + ced : 'sin cédula', resto);
      } else if (/^Sistema/.test(t)) {
        var fila = $(':scope > .form-row', cuerpo), abrir = fila && fila.nextElementSibling;
        if (abrir && abrir.classList.contains('ca-po-pl')) abrir = abrir.nextElementSibling;
        pliegue(cuerpo, 'sis', 'Más opciones', 'impuesto y moneda', [fila, abrir], fila);
      } else if (/Respaldos/.test(t)) {
        var nube = G['Carpeta de respaldo en la nube (opcional)'];
        pliegue(cuerpo, 'nube', 'Carpeta en la nube', valor(nube) || 'sin escoger', [nube], nube);
      }
    });
    var av = $$('.alert-info, .alert-warning', p);
    var info = av.filter(function (a) { return /facturas electrónicas|integración completa/i.test(a.textContent); });
    if (info.length) pliegue(info[0].parentNode, 'hacienda' + (info[0].classList.contains('alert-info') ? 'a' : 'b'), 'Qué se necesita', 'para facturar', [info[0]], info[0]);
    if (info.length > 1) pliegue(info[1].parentNode, 'haciendab', 'Qué falta conectar', '', [info[1]], info[1]);
  }

  /* ---- Facturación ---- */
  function factura(p) {
    var a = $(':scope > .alert-info', p);
    if (a) pliegue(p, 'fnota', 'Qué se necesita para facturar', '', [a], a);
  }

  /* ---- Ventanas con formulario: primero lo de siempre, lo demás en «Más opciones» ---- */
  function formProducto(md, cuerpo) {
    var G = grupos(cuerpo);
    if (!G['Nombre del producto *'] || !G['Precio con impuesto (₡) *']) return;
    pon(cuerpo, 'data-ca-form', 'producto');
    var principal = { nombre: G['Nombre del producto *'], precio: G['Precio con impuesto (₡) *'], unidad: G['Unidad de medida'], stock: G['Stock actual'] };
    Object.keys(principal).forEach(function (k) { pon(principal[k], 'data-ca-g', k); });
    var extra = [];
    ['Ícono', 'Código de barras', 'Categoría', 'Precio de costo (₡)', 'Precio sin impuesto (₡)', 'Tasa de impuesto (IVA)', 'Stock mínimo', 'Código CABYS'].forEach(function (k) { if (G[k]) { pon(G[k], 'data-ca-g', 'extra'); extra.push(G[k]); } });
    $$(':scope > div:not(.form-group)', cuerpo).forEach(function (x) {
      if ($('.form-group', x)) { pon(x, 'data-ca-c', ''); $$('.form-row', x).forEach(function (r) { pon(r, 'data-ca-c', ''); }); $$(':scope > div:not(.form-group):not(.form-row)', x).forEach(function (t) { pon(t, 'data-ca-orig', ''); }); }
      else if (/Margen/.test(x.textContent)) { pon(x, 'data-ca-g', 'extra'); extra.push(x); }
    });
    /* existencias con basura de decimales (19.000000000000004): se ven limpias */
    var si = G['Stock actual'] && $('input', G['Stock actual']);
    if (si && /\.\d{7,}/.test(si.value) && d.activeElement !== si) si.value = String(Number(Number(si.value).toFixed(3)));
    var res = [], cat = G['Categoría'] && $('select', G['Categoría']), costo = valor(G['Precio de costo (₡)']), cod = valor(G['Código de barras']);
    if (cat && cat.value) res.push(valor(G['Categoría']));
    if (cifra(costo)) res.push('costo ₡' + cifra(costo));
    if (cod) res.push('código ' + cod);
    pliegue(cuerpo, 'prod', 'Más opciones', res.join(' · ') || 'categoría, costo, código', extra);
  }
  function fechaCorta(v) { var m = /^(\d{4})-(\d\d)-(\d\d)/.exec(v || ''); return m ? Number(m[3]) + ' ' + ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'set', 'oct', 'nov', 'dic'][m[2] - 1] : ''; }
  function formPromo(md, cuerpo) {
    var G = grupos(cuerpo), chk = $('input#activo', cuerpo);
    if (!G['Nombre de la promoción *'] || !chk) return;
    pon(cuerpo, 'data-ca-form', 'promo');
    var a = G['Válida desde'], b = G['Válida hasta'], fila = a && a.parentNode, desc = G['Descripción'];
    var va = fechaCorta(valor(a)), vb = fechaCorta(valor(b));
    var f = va && vb ? va + ' a ' + vb : va ? 'desde ' + va : vb ? 'hasta ' + vb : 'sin fechas';
    pliegue(cuerpo, 'promo', 'Más opciones', f + ' · ' + (chk.checked ? 'activa' : 'apagada'), [desc, fila, chk.parentNode]);
  }
  function formCajero(md, cuerpo) {
    var G = grupos(cuerpo);
    var nombre = G['Nombre completo *'];
    if (!nombre) return;
    pon(cuerpo, 'data-ca-form', 'cajero');
    var H = $$(':scope > div', cuerpo), editar = /Editar/.test(de($('.modal-title', md)));
    pon(H[0], 'data-ca-orig', '');
    var color = G['Color de avatar'], desc = G['Descuento máximo permitido (%)'], ced = G['Cédula (opcional)'];
    var pin = null, perm = null, nota = null;
    H.forEach(function (x) {
      var t = limpio(de(x.firstElementChild));
      if (/^(Cambiar PIN|PIN de acceso)/.test(t)) pin = x;
      else if (/^Permisos del Sistema/.test(t)) perm = x;
      if (x.classList.contains('form-hint')) nota = x;
    });
    var rol = G['Rol'] && G['Rol'].parentNode, est = G['Estado'];
    if (editar && pin) {
      var bp = pliegue(cuerpo, 'pin', 'Cambiar PIN', '', [pin]);
      /* si el aviso habla del PIN, se abre solo para que se vea qué falta */
      if (bp && bp.getAttribute('aria-expanded') !== 'true' && H.some(function (x) { return x !== pin && !x.classList.contains('form-hint') && /^\s*⚠️.*PIN/.test(x.textContent); })) { bp.setAttribute('aria-expanded', 'true'); pliegue(cuerpo, 'pin', 'Cambiar PIN', '', [pin]); }
    }
    if (perm) { var c = $$('input[type=checkbox]', perm); pliegue(cuerpo, 'perm', 'Permisos', c.filter(function (x) { return x.checked; }).length + ' de ' + c.length, [perm]); }
    var res = [];
    if (desc) res.push('descuento hasta ' + (valor(desc) || 0) + '%');
    res.push('cédula', 'color');
    pon(rol, 'data-ca-g', 'rol');
    pliegue(cuerpo, 'caj', 'Más opciones', res.join(' · '), [ced, desc || nota, color]);
    pon(est, 'data-ca-g', 'estado');
  }
  function formComun(md, cuerpo) {
    var G = grupos(cuerpo);
    var iva = G['Impuesto (IVA)'], uni = G['Unidad de venta'];
    if (!uni) return;
    pon(cuerpo, 'data-ca-form', 'comun');
    var H = $$(':scope > div', cuerpo);
    var info = H.filter(function (x) { return /no están en el inventario|No hay CABYS/.test(x.textContent); });
    var r = [];
    if (iva) r.push('IVA ' + valor(iva).split(' ')[0]);
    r.push(valor(uni).toLowerCase());
    pliegue(cuerpo, 'com', 'Más opciones', r.join(' · '), [iva, uni].concat(info));
  }
  function ventanas() {
    $$('.modal').forEach(function (md) {
      var t = limpio(de($(':scope > .modal-header .modal-title', md))), cuerpo = $(':scope > .modal-body', md);
      if (!cuerpo) return;
      if (/^(Nuevo|Editar) Producto/.test(t)) formProducto(md, cuerpo);
      else if (/Promoción$/.test(t)) formPromo(md, cuerpo);
      else if (/^(Nuevo|Editar) Cajero/.test(t)) formCajero(md, cuerpo);
      else if (/^Producto Común/.test(t)) formComun(md, cuerpo);
    });
  }

  /* ---- Historial de ventas del día: lo que está en cero no se anuncia ---- */
  function historial() {
    var t = $('table[data-ca-t="folio-4"]');
    if (!t) return;
    var md = t.closest('.modal');
    pon(md, 'data-ca-hist', '');
    $$('span', md).forEach(function (s) { if (!s.children.length && /^Descuentos dados:/.test(s.textContent)) pon(s, 'data-ca-orig', cifra(s.textContent) ? false : ''); });
  }

  /* ---- Abrir el turno: a nombre de quien ya entró a ARAMO, sin volver a pedirle la clave ----
     El programa solo abre el turno con un usuario marcado y 4 números: aquí se marca su tarjeta (sale de primera) y se llenan solos; pos-web.js
     sabe que es la persona de la sesión. Con «Es otra persona» se ve la lista de siempre, y los demás ponen su PIN. */
  var otra = false;
  function llenar(i, v) {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, v);
    i.dispatchEvent(new Event('input', { bubbles: true }));
  }
  function turno() {
    var c = $('.apertura-card');
    if (!c) { otra = false; pon(h, 'data-ca-turno', false); return; }
    var p = null; try { p = window.POSWEB.persona(); } catch (e) {}
    var mia = p && $$('.cajero-card', c)[0];
    if (!mia || de(mia.children[1]) !== p.nombre) { pon(h, 'data-ca-turno', false); return; }   // sin sesión de esta tienda, o la lista todavía no llega
    var sel = mia.classList.contains('sel'), bloque = mia.parentNode.parentNode, r = $('.ca-po-turno', bloque);
    if (!otra && !sel) { pon(h, 'data-ca-turno', 'sesion'); mia.click(); repasar(); return; }
    var pin = sel && $('input[type=password]', bloque);
    if (pin && pin.value.length < 4) llenar(pin, '0000');
    pon(h, 'data-ca-turno', otra ? (sel ? 'lista-mia' : false) : 'sesion');
    if (!r) {
      r = hacer('div', 'ca-po-turno');
      r.innerHTML = '<i>' + window.Calma.icono('persona', { t: 24 }) + '</i><span><small>Turno de</small><b></b></span><button type="button">Es otra persona</button>';
      r.lastChild.addEventListener('click', function () { otra = true; turno(); });
      bloque.appendChild(r);
      setTimeout(function () { var m = $('.apertura-card .monto-input'); if (m && !otra) m.focus(); }, 160);
    }
    escribe(r.querySelector('b'), p.nombre);
    r.lastChild.hidden = $$('.cajero-card', c).length < 2;
  }

  /* ---- Quién está a cargo (dueño, 25 dic 2026) ----
     · El letrero «A cargo de la caja y de las ventas» de Punto de Venta (#caQuien).
     · Al entrar con la caja ya abierta: si es de quien entró, sigue directo; si es de otra persona, se escoge una sola vez quién responde
       por la plata; las ventas siempre quedan a nombre de quien entró.
     · Una caja de otro día sin cerrar tapa la pantalla con el nombre de quien no la cerró (nunca se cierra sola). */
  function hora(f) { var m = /[ T](\d\d):(\d\d)/.exec(f || ''); if (!m) return ''; var x = Number(m[1]); return (x % 12 || 12) + ':' + m[2] + (x < 12 ? ' a. m.' : ' p. m.'); }
  function dicho(k) { var s = null; try { s = window.POSWEB.sesion(); } catch (e) {} return 'pos_relevo_' + k.id + '|' + k.caja + '|' + (s ? s.clave : ''); }
  function cerrarYa() {                                                  // va a la Caja y abre el conteo de la plata
    location.hash = '#/caja'; var n = 0, t = setInterval(function () {
      var b = $$('.app-main button').filter(function (x) { return /cerrar (turno|caja|la caja)/i.test(x.textContent) && !x.disabled && x.offsetParent; })[0];
      if (b) { clearInterval(t); if (!$('.modal')) b.click(); } else if (++n > 40) clearInterval(t);
    }, 150);
  }
  var entro = null;
  function cargo() {
    var R = window.PosRegistro, W = window.POSWEB; if (!R || !W || !W.aCargo) return;
    var k = null, v = null, p = null;
    try { k = W.aCargo(); v = W.cajaVieja(); p = W.persona(); } catch (e) { return; }
    var c = $('#caQuien');
    if (c) {
      if (!c.__oye) { c.__oye = 1; c.addEventListener('click', function (e) {
        var b = e.target.closest && e.target.closest('[data-pc]'); if (!b) return;
        if (b.getAttribute('data-pc') === 'registro') return R.abrir();
        b.disabled = true; W.invoke('caja:relevo', { a: W.aCargo().vende }).then(repasar, repasar);
      }); }
      pon(c, 'class', 'pc');
      pinta(c, !k ? '' : R.cargoHtml(k) + (k.misma || !k.caja ? '' : '<button type="button" class="pc-b" data-pc="tomar">Recibir la caja</button>') + '<button type="button" class="pc-b" data-pc="registro">Quién hizo qué</button>');
    }
    var md = $$('.modal .modal-title').filter(function (x) { return /Turno Activo Encontrado/.test(x.textContent); })[0]; md = md && md.closest('.modal');
    if (md && p && k) {
      var B = $$('.modal-body button', md), sigue = B[0], otro = B[1];
      var ya = function () { if (sigue && entro !== sigue) { entro = sigue; sigue.click(); } }, nueva = function () { if (otro) otro.click(); };
      if (v && !R.pospuesta(v)) { R.urgente(v, { yo: p.nombre, cerrar: nueva, luego: ya }); return; }
      var hecho = false; try { hecho = !!sessionStorage.getItem(dicho(k)); } catch (e) {}
      if (v || k.misma || !k.aqui || hecho) { ya(); return; }
      var anotar = function () { try { sessionStorage.setItem(dicho(k), '1'); } catch (e) {} ya(); };
      R.relevo({ de: k.caja, yo: k.vende, desde: 'a las ' + hora(k.desde), debe: W.debe(), seguir: anotar, cerrar: nueva,
        tomar: function () { return W.invoke('caja:relevo', { a: k.vende }).then(anotar); } });
      return;
    }
    if (!$('.app-main')) return;
    if (!v) R.urgente(null);
    else if (!R.pospuesta(v) && !$('.modal, .modal-overlay, .cart-item, .cb-hoja:not([hidden])') && !/^#\/caja/.test(location.hash)) R.urgente(v, { yo: p ? p.nombre : '', cerrar: cerrarYa, luego: vieja });
  }
  var AVISO = '<b>Urgente: falta cerrar la caja</b>';
  function vieja() {
    var c = null; try { c = window.POSWEB.cajaVieja(); } catch (e) {}
    var main = $('.app-main'), b = $('.ca-po-banda');
    pon(h, 'data-ca-vieja', c && main ? 'banda' : false);
    if (!main) return;
    if (!b) {
      if (!c) return;
      b = hacer('div', 'ca-po-urge ca-po-banda'); b.setAttribute('role', 'alert');
      b.innerHTML = '<i>' + window.Calma.icono('alerta', { t: 24 }) + '</i><span>' + AVISO + '<small></small></span><button type="button">Cerrarla ahora</button>';
      b.lastChild.addEventListener('click', cerrarYa);
      main.insertBefore(b, main.firstChild);
    }
    b.hidden = !c;                                                     // al cerrarla, el aviso se esconde solo
    if (c) escribe(b.querySelector('small'), (c.usuario ? c.usuario + ' no la cerró: se' : 'Se') + ' abrió ' + c.txt + '.');
    b.lastChild.hidden = /^#\/caja/.test(location.hash);
  }
  window.addEventListener('pos-dia-nuevo', function () { repasar(); });
  window.addEventListener('pos-base-nueva', function () { repasar(); });
  setInterval(function () { if (d.visibilityState === 'visible' && $('.app-main, .modal')) repasar(); }, 15000);

  var PAGINAS = [['Caja', 'caja', caja], ['Inventario', 'inventario', inventario], ['Reportes', 'reportes', reportes], ['Promociones', 'promos'],
    ['Configuración', 'config', config], ['Facturación', 'factura', factura]];
  function simplificar() {
    var p = $('.app-main .page');
    if (p) {
      var t = limpio(de($('.page-title', p))), que = null;
      for (var i = 0; i < PAGINAS.length; i++) if (t.indexOf(PAGINAS[i][0]) === 0) que = PAGINAS[i];
      pon(p, 'data-ca-po', que ? que[1] : false);
      if (que && que[2]) que[2](p);
    }
    var pc = $('.app-main .page-container');
    if (pc && /Cajeros/.test(de($('h1', pc)))) cajeros(pc);
    cierre(); ventanas(); historial(); turno(); vieja(); cargo();
    var rows = $$('table[data-ca-t] tbody tr');
    for (var j = 0; j < rows.length; j++) if (TEL.matches && rows[j].children.length > 2) { if (!rows[j].hasAttribute('tabindex')) rows[j].setAttribute('tabindex', '0'); }
  }
  var pronto = 0;
  function repasar() { if (pronto) return; pronto = setTimeout(function () { pronto = 0; simplificar(); }, 40); }
  /* qué se abre al tocar: renglones propios, filas de las tablas (celular) y las tarjetas de cajeros */
  function abrirFila(e) {
    if (!e.closest) return;
    var tr = e.closest('table[data-ca-t] tbody tr');
    if (tr && TEL.matches && tr.closest('table').getAttribute('data-ca-t') !== 'folio-4' && tr.children.length > 2) { pon(tr, 'data-ca-ab', tr.hasAttribute('data-ca-ab') ? false : ''); return true; }
    var c = e.closest('[data-ca-caj]');
    if (c) { pon(c, 'data-ca-ab', c.hasAttribute('data-ca-ab') ? false : ''); simplificar(); return true; }
    return false;
  }
  function escuchar() {
    d.addEventListener('click', function (e) {
      var t = e.target;
      if (!t.closest) return;
      var b = t.closest('.ca-po-pl, .ca-po-filtrar');
      if (b) { b.setAttribute('aria-expanded', b.getAttribute('aria-expanded') === 'true' ? 'false' : 'true'); simplificar(); return; }
      if (t.closest('button, a, input, select, textarea, label')) return;
      abrirFila(t);
    });
    d.addEventListener('keydown', function (e) {
      var t = e.target;
      if ((e.key === 'Enter' || e.key === ' ') && t.matches && (t.matches('table[data-ca-t] tbody tr') || t.matches('[data-ca-caj] > [role=button]')) && abrirFila(t)) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    d.addEventListener('input', repasar); d.addEventListener('change', repasar);
  }

  /* ---- WhatsApp: antes de abrirlo se ve el número del cliente; se puede cambiar o poner otro. El 506 se pone solo (dueño, 22 dic 2026) ---- */
  window.AramoWA = { mandar: function (o) {
    var N = window.AramoNube, esc = window.Calma.esc, nom = String(o.nombre || '').trim().split(/\s+/)[0] || 'el cliente';
    var h = window.Calma.hoja('Mandar por WhatsApp', '<p class="ca-po-wa-t">Este es el número que puso ' + esc(nom) + '. Podés cambiarlo o poner otro.</p>' +
      '<label class="ca-po-wa"><b aria-hidden="true">+506</b><input type="tel" inputmode="tel" maxlength="22" autocomplete="off" aria-label="Número de WhatsApp" value="' + esc(N.verNum(o.tel)) + '"></label>' +
      '<p class="ca-po-wa-m" role="alert"></p><button type="button" class="ca-po-wa-b">Abrir WhatsApp</button>', { clase: 'ca-po-hwa' });
    var i = h.querySelector('input'), m = h.querySelector('.ca-po-wa-m'), pre = h.querySelector('.ca-po-wa b');
    function mirar() { var s = i.value.trim(); pre.hidden = /^(\+|00)/.test(s) || s.replace(/\D/g, '').length > 8; m.textContent = ''; }
    function ir() {
      var n = N.numWA(i.value); if (!n) { m.textContent = 'Ese número no está completo: son 8 números. Si es de otro país, empezalo con +.'; i.focus(); return; }
      window.Calma.cerrar(); window.open('https://wa.me/' + n + '?text=' + encodeURIComponent(o.texto || ''), '_blank', 'noopener');
    }
    i.addEventListener('input', mirar); mirar();
    i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') ir(); });
    h.querySelector('.ca-po-wa-b').addEventListener('click', ir);
  } };

  window.Calma.listo(function () {
    ponerTienda();
    boton();
    cabecera(); mas();
    mirar(); simplificar(); escuchar();
    // la tienda se escoge un instante después de abrir: se vuelve a leer unos segundos
    var n = 0, t = setInterval(function () { ponerTienda(); if (++n > 40 || tienda()) clearInterval(t); }, 500);
  });
})();

/* =========================================================
   «No hay» en la pantalla de vender  (orden del dueño, 24 dic 2026: «que sean igual: si no hay no hay… súper simple y rápido»)
   · Cada producto lleva un botoncito «No hay»: en los cuadritos sale al pasar el mouse (en pantalla táctil, un circulito tachado) y en los
     dos buscadores, al final del renglón. Un toque lo bloquea en ESTA tienda, en los dos POS, en La Feria y en Pedidos.
   · El que no hay queda apagado y con «Sí hay» a la vista: otro toque y se vende. Tocarlo, o leerlo con el lector, ofrece «Sí hay» ahí mismo.
   La regla y la lista viven en pos-web.js (POSWEB.noHay) y aramo-nube.js: aquí solo se dibuja. Los nombres se leen del renglón al tocar.
   ========================================================= */
(function () {
  'use strict';
  var d = document, SEL = '.product-card,.sdrop-item,.bm-tr', TIENDA = { moravia: 'Moravia', angeles: 'Los Ángeles' };
  function api() { return window.POSWEB && window.POSWEB.noHay; }
  function nombre(el) {
    var n = el.querySelector('.prod-name') || el.querySelector('.bm-td-nombre') || el.querySelector(':scope > div > div > span');
    if (!n) return '';
    if (n.className === 'bm-td-nombre') return n.firstChild ? String(n.firstChild.nodeValue || '').trim() : '';
    return n.textContent.trim();
  }
  function bloqueado(el) { return el.classList.contains('sinstock') || el.classList.contains('nostock'); }
  function pon(el, a, si) { if (el && el.hasAttribute(a) !== !!si) { if (si) el.setAttribute(a, ''); else el.removeAttribute(a); } }
  // las existencias que nadie lleva no se enseñan («Stock:  kg» no dice nada); las que sí se llevan, igual que siempre
  function sinCuenta(t) { return /^\s*(Stock:\s*)?(kg|und|unidad|caja)?\s*$/i.test(t); }
  function vestir(el) {
    var no = bloqueado(el), t = no ? 'Sí hay' : 'No hay', b = el.querySelector('.ca-nh'), casa = el.classList.contains('bm-tr') ? el.lastElementChild : el;
    if (!casa) return;
    if (!b) { b = d.createElement('button'); b.type = 'button'; b.className = 'ca-nh'; b.setAttribute('data-nh', ''); b.innerHTML = '<span></span>'; casa.appendChild(b); }
    if (b.firstChild.textContent !== t) b.firstChild.textContent = t;
    if (b.classList.contains('si') !== no) b.classList.toggle('si', no);
    var al = nombre(el) + (no ? ': sí hay' : ': no hay'); if (b.getAttribute('aria-label') !== al) b.setAttribute('aria-label', al);
    if (el.classList.contains('product-card')) { pon(el.querySelector('.prod-stock'), 'data-ca-nada', no || sinCuenta(el.querySelector('.prod-stock').textContent)); if (el.title && no) el.title = 'No hay'; }
    else if (el.classList.contains('sdrop-item')) { var s = el.querySelector(':scope > div > div:nth-child(2) > span:first-child'); pon(s, 'data-ca-nada', no || (s && sinCuenta(s.textContent))); }
    else { var td = el.lastElementChild; pon(td, 'data-ca-nada', no || sinCuenta([].map.call(td.childNodes, function (n) { return n.nodeType === 3 ? n.nodeValue : ''; }).join(''))); }
  }
  function marcar(nom, no) { var A = api(), p = A && A.buscar(nom); if (p) A.marcar(p, no); }
  function ofrecer(nom) {
    var A = api(); if (!A || !nom) return;
    window.Calma.avisar(nom + ': no hay en ' + (TIENDA[A.tienda()] || 'esta tienda'), { txt: 'Sí hay', fn: function () { marcar(nom, false); } });
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('[data-nh]'), f = b ? b.closest(SEL) : e.target.closest && e.target.closest('.product-card.sinstock,.sdrop-item.sinstock,.bm-tr.nostock');
    if (!f || !api()) return;
    e.preventDefault(); e.stopPropagation();
    if (b) marcar(nombre(f), !bloqueado(f)); else ofrecer(nombre(f));
  }, true);
  function mirar(rs) {
    var vistos = [];
    function ver(el) { if (el && vistos.indexOf(el) < 0) { vistos.push(el); vestir(el); } }
    rs.forEach(function (r) {
      var t = r.target.nodeType === 1 ? r.target : r.target.parentNode;
      if (!t || !t.closest || t.closest('.ca-nh')) return;
      ver(t.closest(SEL));
      [].forEach.call(r.addedNodes, function (n) {
        if (n.nodeType !== 1 || n.classList.contains('ca-nh')) return;
        if (n.matches(SEL)) ver(n); else if (n.firstElementChild) [].forEach.call(n.querySelectorAll(SEL), ver);
      });
      // con Enter o el lector de códigos el programa solo dice «no tiene stock»: en su lugar sale el aviso con «Sí hay»
      var al = t.closest('.alert-error') || [].filter.call(r.addedNodes, function (n) { return n.nodeType === 1 && n.matches('.alert-error'); })[0], m = al && al.textContent.match(/^⚠️\s*(.+?) (no tiene stock disponible|sin stock)$/);
      if (al && !m && al.hasAttribute('data-ca-nada')) al.removeAttribute('data-ca-nada');
      if (m && !al.hasAttribute('data-ca-nada')) { al.setAttribute('data-ca-nada', ''); ofrecer(m[1]); }
    });
  }
  window.Calma.listo(function () {
    [].forEach.call(d.querySelectorAll(SEL), vestir);
    new MutationObserver(mirar).observe(d.getElementById('root') || d.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['class'] });
  });
})();
