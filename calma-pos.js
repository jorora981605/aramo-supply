// calma-pos.js — «Calma» · ARAMO POS computadora (pos/index.html).
// Solo se carga con el interruptor prendido, en: pos/index.html. Lo común (Calma.icono, Calma.hoja, Calma.listo…) está en calma.js.
//
// Qué hace (solo pone cosas NUEVAS: no toca nada del programa ni de pos-web.js):
//   1) pone en <html> data-ca-suc="moravia|angeles" para que el CSS pinte con el color de la tienda
//   2) crea el botón «Pantalla» (data-calma="pantalla") que abre la hoja de letra grande y diseño
//   3) marca con data-ca-e los textos que empiezan con un emoji de interfaz (recibo, lápiz, tuerca…) para que el CSS
//      cambie ese emoji por un ícono de trazo. Solo agrega atributos: nunca cambia el texto ni mueve nada del programa.
//   4) el menú: «Fiados» (pos-fiados.js) y «Más» (guarda Inventario, Facturación, Promociones, Cajeros y «Pantalla»); en el celular además
//      carrito plegado/abierto (clase ca-po-carrito en <html>) y etiquetas data-ca-l en las celdas de las tablas para verlas como tarjetas.
//   5) textos: números con basura de decimales (19.000000000000004) a 3 decimales y días/meses en inglés → español (solo lo que se ve).
//   6) pantallas simples (punto 50 del dueño): primero lo que se vino a ver, lo demás en renglones que se abren. Nada se mueve ni se borra
//      del programa: se agregan cuadros y botones propios (.ca-po-…) y atributos data-ca-… que el CSS usa para ordenar o esconder.
//   7) quien ya entró a ARAMO en esta tienda no vuelve a poner su clave para abrir el turno (punto 55), y una caja que quedó abierta de
//      otro día sale como urgente (punto 57). La persona la dice pos-web.js (POSWEB.persona); sin sesión se pide el PIN como siempre.
//   8) Punto de Venta en la compu: sin productos al abrir, categorías grandes que abren la ventana de productos, tiquetes siempre a la vista
//      y carrito en renglones parejos (venta(), puntos 79 a 82 y 85).
//   9) versión 166 (dueño, 1 ene 2027): «Inicio» fijo en todas las pantallas; en el teléfono el POS se rehízo (encabezado, avisos en un
//      renglón, categorías, carrito de una línea y barra de 4); la caja se abre y se cierra contando monedas y billetes (PosConteo); el
//      fiado dice solo quién lo da; la venta a medias no se pierde al salir; lo del negocio pide permiso (AramoPerfil).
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
  h.classList.add('ca-po');                                            // este archivo solo lo carga el POS computadora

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
    if (cab) { cerrarV(true); h.classList.toggle('ca-po-carrito'); setTimeout(repasar, 0); cab.setAttribute('aria-expanded', h.classList.contains('ca-po-carrito') ? 'true' : 'false'); }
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

  /* ---- el menú (puntos 89 y 94 del dueño, 27 dic 2026) ----
     A la vista: Punto de Venta, Fiados (pos-fiados.js), Caja, Reportes, Configuración y «Más». Inventario, Facturación, Promociones y
     Cajeros van dentro de «Más». Los enlaces del programa siguen en la barra (el CSS los esconde): así los permisos los decide el
     programa, y lo que a un cajero no le sale en la barra tampoco le sale en «Más». En el celular, Configuración también va en «Más». */
  var EN_MAS = [['reportes', 'Lo vendido y las cuentas'], ['inventario', 'Productos, precios y existencias'], ['facturacion', 'Facturas electrónicas'], ['promociones', 'Ofertas y descuentos'],
    ['cajeros', 'Personas, PIN y permisos'], ['configuracion', 'Datos del negocio y del sistema']];
  function destino(a) { return (a.getAttribute('href') || '').replace(/^#\/?/, '').split(/[?\/]/)[0]; }
  function nombreNav(a) { return Array.prototype.filter.call(a.childNodes, function (x) { return x.nodeType === 3; }).map(function (x) { return x.nodeValue; }).join('').trim(); }
  function guardados() {
    var out = [];
    EN_MAS.forEach(function (x) {
      if ((x[0] === 'configuracion' || x[0] === 'reportes') && !TEL.matches) return;   // en la compu esos dos están a la vista
      if (PIDE[x[0]] && !puede(PIDE[x[0]])) return;
      var a = d.querySelector('.sidebar-nav > a.nav-link[href="#/' + x[0] + '"]');
      if (a) out.push({ a: a, d: x[0], n: nombreNav(a), s: x[1] });
    });
    return out;
  }
  function mas() {
    var nav = d.querySelector('.sidebar-nav');
    if (window.PosFiados) window.PosFiados.menu();
    if (!nav) return;
    var b = nav.querySelector('.ca-po-mas');
    if (!b) {
      b = d.createElement('button');
      b.type = 'button'; b.className = 'nav-link ca-po-mas';
      b.innerHTML = '<span class="nav-icon"></span><span class="ca-po-t">Más</span><small></small>';
      nav.appendChild(b);
    }
    // estando en una de las pantallas guardadas, «Más» se ve activo y dice cuál
    var r = location.hash.replace(/^#\/?/, '').split(/[?\/]/)[0];
    var en = h.hasAttribute('data-ca-fiados') ? null : guardados().filter(function (x) { return x.d === r; })[0];
    var chico = b.lastElementChild, txt = en ? en.n : '';
    if (chico.textContent !== txt) chico.textContent = txt;
    if (b.classList.contains('active') !== !!en) b.classList.toggle('active', !!en);
    var et = en ? 'Más: ' + en.n : 'Más';
    if (b.getAttribute('aria-label') !== et) b.setAttribute('aria-label', et);
  }
  d.addEventListener('click', function (e) {
    var b = e.target.closest && e.target.closest('.ca-po-mas');
    if (!b) return;
    var esc = window.Calma.esc, r = location.hash.replace(/^#\//, ''), html = guardados().map(function (x) {
      return '<a class="ca-po-fila" href="#/' + x.d + '" data-ca-d="' + x.d + '"' + (r === x.d && !h.hasAttribute('data-ca-fiados') ? ' aria-current="page"' : '') + '><i></i><span>' + esc(x.n) + '</span><small>' + esc(x.s) + '</small></a>';
    }).join('');
    if (TEL.matches && d.getElementById('pwPill')) html += '<button type="button" class="ca-po-fila" data-ca-d="equipo"><i></i><span>Este teléfono</span><small>Nube, copia y nombre</small></button>';
    html += '<button type="button" class="ca-po-fila" data-calma="pantalla" data-ca-d="pantalla"><i></i><span>Pantalla</span><small>Letra grande y diseño de la app</small></button>';
    var hoja = window.Calma.hoja('Más', '<div class="ca-po-filas">' + html + '</div>', { clase: 'ca-po-hmas' });
    if (hoja) hoja.addEventListener('click', function (ev) {
      if (!ev.target.closest) return;
      if (ev.target.closest('a.ca-po-fila')) window.Calma.cerrar();
      else if (ev.target.closest('[data-ca-d="equipo"]')) {
        ev.stopPropagation(); window.Calma.cerrar();
        setTimeout(function () { var p = d.getElementById('pwPill'); if (p) p.click(); }, 60);   // el menú de siempre de la nube
      }
    });
  });
  window.addEventListener('hashchange', function () { repasar(); });
  window.addEventListener('pos-fiados', function () { repasar(); });           // al cerrar Fiados, lo de atrás se vuelve a acomodar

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
    if (/Desc\. total aplicado|Ventas del Día/.test(n) && !TEL.matches) n = n.replace(/Desc\. total aplicado \(−(.*)\)$/, 'Descuento −\u2060$1').replace('Ventas del Día', 'Ventas del día');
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
    cabecera(); simplificar();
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

  /* Lo que la caja pagó de «Compras del local» (solo Los Ángeles) ya viene restado del efectivo: aquí se dice aparte */
  function sinCompras(efv) {
    var e = null; try { e = window.POSWEB && window.POSWEB.efectivoCaja ? window.POSWEB.efectivoCaja() : null; } catch (x) {}
    if (!e || !(e.compras > 0 || e.devoluciones > 0 || e.salidas > 0)) return efv;
    var f = function (v) { return '₡' + (Math.round(v * 100) / 100).toLocaleString('es-CR'); };
    var menos = function (t, v) { return v > 0 ? ' − ' + t + ' ' + f(v) : ''; };
    return f(e.ventas) + (e.fiados > 0 ? ' + fiados ' + f(e.fiados) : '') + menos('devoluciones', e.devoluciones) + menos('compras del local', e.compras) + menos('salidas', e.salidas);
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
    var h = '<div class="ca-po-heroe"><small>Debe haber en la caja</small><b>' + esc(ef.v) + '</b><span>Fondo ' + esc(fondo) + ' + efectivo ' + esc(sinCompras(efv)) + '</span></div>' +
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
    pinta(cab, '<small>Debe haber en la caja</small><b>' + esc(esperado) + '</b><span>Fondo ' + esc(fondo) + ' + ventas en efectivo ' + esc(sinCompras(efec)) + '</span>');
    pliegue(L, 'ventas', 'Ventas del turno', total, [ventas]);
    pliegue(L, 'turno', 'Datos del turno', quien, [info]);
    [K[0], K[2], K[4], K[5]].forEach(function (x) { pon(x, 'data-ca-orig', ''); });
    var R0 = $$(':scope > *:not(.ca-po-conteo)', R);
    if (R0.length > 2) {
      escribe(R0[0], 'Contá la plata');
      escribe(R0[1], 'Cuántos billetes y monedas hay');
      pon(R0[R0.length - 1], 'data-ca-orig', '');
      /* las mismas monedas y billetes que al abrir: lo contado pasa a las casillas del programa, que es quien cierra */
      if (window.PosConteo) {
        var caj = $(':scope > .ca-po-conteo', R);
        if (!caj) { caj = hacer('div', 'ca-po-conteo'); R.insertBefore(caj, R0[2]); contar(caj, R, { rotulo: 'Contaste' }); }
        for (var j = 2; j < R0.length; j++) pon(R0[j], 'data-ca-orig', '');
        pon(md, 'data-ca-conteo', '');
      }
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

  /* ---- Reportes: vista propia y ordenada (pos-reportes.js, punto 91) ---- */
  function reportes(p) { if (window.PosReportes) window.PosReportes.pintar(p); }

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
    if (window.PosElectronica) { window.PosElectronica.pagina(p); var tt = $('.page-title', p), st = $('.page-subtitle', p); if (tt && tt.lastChild.nodeType === 3 && /Facturación Electrónica/.test(tt.lastChild.nodeValue)) tt.lastChild.nodeValue = tt.lastChild.nodeValue.replace('Facturación Electrónica', 'Facturas electrónicas'); if (st && !/^Las que/.test(st.textContent)) st.textContent = 'Las que pidieron los clientes'; }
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
      else if (/^Tiquete/.test(t)) facturaWA(md);
    });
  }
  /* La ventana del tiquete (al cobrar y en «Ventas del día»): la factura en PDF para el WhatsApp del cliente, la misma del POS celular */
  function propDe(el, k) {
    var c = el && Object.keys(el).filter(function (x) { return x.indexOf('__reactFiber$') === 0; })[0], f = c && el[c], n = 0;
    while (f && n++ < 12) { if (f.memoizedProps && f.memoizedProps[k]) return f.memoizedProps[k]; f = f.return; }
    return null;
  }
  function facturaWA(md) {
    var pie = $(':scope > .modal-footer', md); if (!pie || !window.PosFactura) return;
    $$('button', pie).forEach(function (b) { var t = b.lastChild; if (t && t.nodeType === 3 && /Guardar \.txt/.test(t.nodeValue)) t.nodeValue = t.nodeValue.replace('Guardar .txt', 'Guardar PDF'); });
    if ($('.ca-fac-wa', pie)) return;
    var b = hacer('button', 'btn btn-lg ca-fac-wa'); b.innerHTML = window.Calma.icono('enviar', { t: 20 }) + '<span>Enviar factura por WhatsApp</span>';
    b.addEventListener('click', function () {
      var v = propDe(md, 'venta'), s = tienda(); if (!v) return;
      window.PosFactura.abrir({ v: v, cfg: propDe(md, 'config') || {}, suc: s, tel: v.cliente_tel || (String(v.notas || '').match(/Tel (\d{4}-\d{4})/) || [])[1] || '' });
    });
    pie.insertBefore(b, pie.firstChild);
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
      setTimeout(function () { var m = $('.apertura-card .monto-input') || (!TEL.matches && $('.apertura-card .pco-n')); if (m && !otra) m.focus(); }, 220);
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

  /* ---- Punto de Venta en la compu (puntos 79 a 82 y 85 del dueño, 25 dic 2026) ----
     Al abrir no salen productos: quién está a cargo (#caQuien), los tiquetes, el buscador y las categorías. Al tocar una categoría se abre
     la ventana de los productos encima; el carrito queda siempre a la vista. Los productos, las categorías, los tiquetes y el carrito son los
     mismos del programa: aquí solo se agregan piezas propias (.ca-…) y atributos que el CSS usa para acomodarlos. En el celular no aplica. */
  var DIB = { todos: '\u{1F6D2}', frutas: '\u{1F34E}', verduras: '\u{1F96C}', hierbas: '\u{1F33F}', raices: '\u{1F955}', citricos: '\u{1F34A}', despensa: '\u{1F9FA}',
    lacteos: '\u{1F95B}', carnes: '\u{1F969}', bebidas: '\u{1F964}', granos: '\u{1F33E}', tuberculos: '\u{1F360}', especias: '\u{1F336}️' };
  var vAb = false, vF = '', vLin = {}, mide = null;
  var CAPAS = '.pm-overlay,.bm-overlay,.modal-overlay,.adj-overlay,.ent-overlay,.ca-hoja,.pw-pin,.pw-nh,.pp-capa,.pw-capa,.pos-layout > div[style*="position: fixed"]';
  function llana(s) { return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function colones(n) { return n == null || isNaN(n) ? '₡0' : '₡' + Number(n).toLocaleString('es-CR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }); }
  /* los tiquetes abiertos, como los tiene el programa en este momento: {tickets,setTickets,activeId,setActiveId,ticketIdRef} */
  function programa() {
    var r = d.getElementById('root'), k = r && Object.keys(r).filter(function (x) { return x.indexOf('__reactContainer$') === 0; })[0];
    var f = k && r[k].stateNode && r[k].stateNode.current, n = 0;
    while (f && n++ < 200) {
      var v = f.memoizedProps && f.memoizedProps.value;
      if (v && v.setTickets && v.ticketIdRef) return v;
      if (f.child) f = f.child; else { while (f && !f.sibling) f = f.return; f = f && f.sibling; }
    }
    return null;
  }
  function tiqNuevo() {
    var T = programa(); if (!T || T.tickets.length >= 5) return;
    var id = ++T.ticketIdRef.current;
    T.setTickets(function (L) { return L.concat({ id: id, cart: [], descGlobal: { tipo: 'pct', valor: '', aplicado: false }, kgEdits: {}, kgWarnings: {} }); });
    T.setActiveId(id);
  }
  function tiqNombre(id, v) {
    var T = programa(), n = String(v || '').replace(/\s+/g, ' ').trim().slice(0, 24);
    if (T) T.setTickets(function (L) { return L.map(function (t) { return t.id === id ? Object.assign({}, t, { nombre: n }) : t; }); });
  }
  /* con un solo tiquete vacío el programa no dibuja la barra: se dibuja aquí igual, con su nombre, el lápiz y «Nuevo tiquete» */
  function tiqSolo(c, t) {
    if ($('input', c)) return;
    var nom = t.nombre || 'Tiquete 1';
    pinta(c, '<div class="ca-tq-t"><span>' + esc(nom) + '</span><button type="button" data-tq="nombre" title="Cambiar el nombre del tiquete" aria-label="Cambiar el nombre de ' + esc(nom) + '">' + window.Calma.icono('editar', { t: 18 }) + '</button></div>' +
      '<button type="button" class="ca-tq-mas" data-tq="nuevo">' + window.Calma.icono('mas', { t: 18 }) + 'Nuevo tiquete</button>');
    c.__id = t.id;
  }
  function tiqEditar(c) {
    var T = programa(), t = T && T.tickets[0], s = $('.ca-tq-t > span', c), listo = false;
    if (!t || !s) return;
    var i = hacer('input', 'ca-tq-i'); i.maxLength = 24; i.value = t.nombre || ''; i.placeholder = 'Tiquete 1'; i.setAttribute('aria-label', 'Nombre del tiquete');
    s.replaceWith(i); i.focus(); i.select();
    function fin(si) { if (listo) return; listo = true; if (si) tiqNombre(c.__id, i.value); i.remove(); c.__ca = null; venta(); }
    i.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Enter') { e.preventDefault(); fin(true); } else if (e.key === 'Escape') { e.preventDefault(); fin(false); } });
    i.addEventListener('blur', function () { fin(true); });
  }
  function buscadorV() { return $('.pos-layout .pos-search-bar .search-bar input'); }
  /* ¿hay otra ventana encima? (las conocidas, o cualquiera que tape la X de los productos o el buscador) */
  function hayCapa() {
    if ($$(CAPAS).some(function (x) { return x.getClientRects().length > 0; })) return true;
    var m = vAb ? $('.ca-vt-x') : buscadorV(), r = m && m.getBoundingClientRect(), e = r && r.width && d.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!e && !m.contains(e);
  }
  function abrirV() {
    var p = $('.pos-products');
    if (!p) return;
    vAb = true; vF = ''; pon(h, 'data-ca-ventana', '');
    var i = $('.ca-vt input'); if (i) i.value = '';
    p.scrollTop = 0; venta(); if (i && !TEL.matches) i.focus();   // en el teléfono el teclado no sale solo
  }
  function cerrarV(callado) {
    if (!vAb) return;
    vAb = false; vF = ''; pon(h, 'data-ca-ventana', false);
    $$('.product-card').forEach(function (c) { pon(c, 'data-ca-fuera', false); pon(c, 'data-ca-1', false); });
    if (callado) return;
    venta(); var q = buscadorV(); if (q && !TEL.matches && !hayCapa()) q.focus();
  }
  /* Enter en la caja de la ventana (o el lector de códigos): un código va al buscador del programa; unas letras venden el primero que sale */
  function enterV(i) {
    var v = i.value.trim(), q = buscadorV(), c = $$('.product-card').filter(function (x) { return !x.hasAttribute('data-ca-fuera'); });
    if (!v) return;
    if (c.length && !/^\d{4,}$/.test(v)) { c[0].click(); i.select(); return; }
    if (!q) return;
    llenar(q, v);
    setTimeout(function () {
      q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      setTimeout(function () {
        if (q.value) { q.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })); window.Calma.avisar('No hay ningún producto con «' + v + '»'); }
        i.value = ''; vF = ''; venta(); if (vAb && !hayCapa()) i.focus();
      }, 60);
    }, 40);
  }
  function filtrarV(izq) {
    var n = 0, primero = null, F = llana(vF).split(/\s+/).filter(Boolean);
    $$('.product-card', izq).forEach(function (c) {
      var t = F.length ? llana(de($('.prod-name', c))) : '', si = F.every(function (x) { return t.indexOf(x) >= 0; });
      pon(c, 'data-ca-fuera', si ? false : '');
      if (si) { n++; if (!primero && !c.classList.contains('sinstock')) primero = c; }
      pon(c, 'data-ca-1', false);
      /* las existencias no se enseñan, salvo que ya casi no quede */
      var s = $('.prod-stock', c), q = s && !s.hasAttribute('data-ca-nada') && /Stock:\s*(\d+(?:\.\d+)?)\s*(kg|und)/.exec(s.textContent), v = q ? Number(q[1]) : 0;
      pon(s, 'data-ca-q', v > 0 && v <= 3 ? (v === 1 && q[2] === 'und' ? 'Queda 1' : 'Quedan ' + String(v).replace('.', ',') + (q[2] === 'kg' ? ' kg' : '')) : false);
    });
    if (F.length && primero) pon(primero, 'data-ca-1', '');
    return n;
  }
  /* la barra de tiquetes del programa vive en el carrito: el CSS la sube al hueco del centro, y aquí se le dice dónde queda */
  function ubicar() {
    var L = $('.pos-layout'), c = L && $('.ca-tq', L), izq = c && c.parentNode;
    if (!c || vAb || !c.offsetWidth) return;
    var b = $(':scope > .pos-right > .tiq-bar', L), alto = b ? b.offsetHeight + 'px' : '', z = izq.getBoundingClientRect(), pie = 14;
    /* «Pedidos de La Feria» y «precios que cambiaron» flotan abajo: las categorías les dejan su lugar */
    $$('.pw-feria,.pw-notas').forEach(function (e) {
      var r = e.getBoundingClientRect(); vigilar(e);
      if (r.width && r.left < z.right - 20 && r.right > z.left + 20) pie = Math.max(pie, Math.round(window.innerHeight - r.top) + 10);
    });
    pon(L, 'data-ca-justo', pie > 14 ? '' : false);
    if (c.style.height !== alto) c.style.height = alto;
    [['--ca-tq-y', c.offsetTop], ['--ca-tq-w', izq.clientWidth], ['--ca-pie', pie]].forEach(function (x) { if (L.style.getPropertyValue(x[0]) !== x[1] + 'px') L.style.setProperty(x[0], x[1] + 'px'); });
  }
  function vigilar(el) { if (!el || el.__caM || !window.ResizeObserver) return; el.__caM = 1; if (!mide) mide = new ResizeObserver(ubicar); mide.observe(el); }
  function carrito(der, T, act) {
    var cab = $(':scope > .pos-cart-header', der), cu = $(':scope > .pos-cart-body', der), n = act ? act.cart.length : $$('.cart-item', der).length;
    var t = cab && $(':scope > .ca-ct', cab);
    if (cab && !t) { t = hacer('div', 'ca-ct'); t.innerHTML = '<b></b><small></small>'; cab.appendChild(t); }
    if (t) { escribe(t.firstChild, act ? act.nombre || 'Tiquete ' + (T.tickets.indexOf(act) + 1) : 'Carrito'); escribe(t.lastChild, n ? n + (n === 1 ? ' producto' : ' productos') : 'Vacío'); }
    pon(der, 'data-ca-vacio', n ? false : '');
    if (TEL.matches) barraCarrito(der, T, act, t, n);
    var dt = $(':scope > .pos-totales > div:not(.total-row) > button', der); if (dt) pon(dt, 'data-ca-dt', /sobre total/.test(dt.textContent) ? '' : false);
    $$('.cart-item', der).forEach(function (f, i) {
      var x = act && act.cart[i], nm = $('.cart-item-name', f);
      if (!x || !nm || de(nm) !== x.nombre.trim()) return;
      pon(nm, 'data-ca-pu', colones(x.precio_cobrado) + (x.unidad === 'kg' ? ' el kilo' : ' c/u'));
      pon(nm, 'role', 'button'); pon(nm, 'tabindex', '0'); pon(nm, 'title', 'Tocá para ponerle descuento'); pon(nm, 'aria-expanded', f.hasAttribute('data-ca-ab') ? 'true' : 'false');
      pon(f, 'data-ca-kg', x.unidad === 'kg' ? '' : false);
      pon(f, 'data-ca-dc', x.desc_manual_pct > 0 ? '' : false);
    });
    /* lo último que se agregó (o creció) queda a la vista y se pinta un momento */
    if (!act || !cu) return;
    var antes = vLin[act.id], ahora = {}, F = $$('.cart-item', der);
    act.cart.forEach(function (x, i) {
      ahora[x.cartId] = x.cantidad;
      if (!antes || !F[i] || !(x.cantidad > (antes[x.cartId] || 0)) || F[i].contains(d.activeElement)) return;
      var f = F[i], a = f.offsetTop - cu.offsetTop, b = a + f.offsetHeight;
      if (a < cu.scrollTop) cu.scrollTop = a; else if (b > cu.scrollTop + cu.clientHeight) cu.scrollTop = b - cu.clientHeight;
      if (f.animate) f.animate([{ backgroundColor: 'rgba(46,160,90,.22)' }, { backgroundColor: 'rgba(46,160,90,0)' }], { duration: 900 });
    });
    vLin[act.id] = ahora;
  }
  /* ---- Pedidos, arriba a la derecha de quién está a cargo (punto 93 del dueño, 27 dic 2026) ----
     Lo mismo que la pastilla «Pedidos» de abajo (pos-pedidos.js), que en Punto de Venta ya no sale: los números y lo que abre son los suyos. */
  var oyePed = false;
  function abrirPedidos() { if (window.PosPedidos) window.PosPedidos.abrir(); }
  function pedidos() {
    var b = $('.ca-po-arriba > .ca-ped'), P = window.PosPedidos, chico = $('.ca-vt-ped');
    if (!b) return;
    if (!P) { b.hidden = true; return; }
    if (!oyePed) { oyePed = true; P.on(function () { repasar(); }); }
    var k = P.cuenta, n = k.nuevos, van = k.alistando + k.listos;
    var camino = van ? [k.alistando ? k.alistando + ' alistando' : '', k.listos ? k.listos + (k.listos === 1 ? ' listo' : ' listos') : ''].filter(Boolean).join(' · ') : 'Nada en camino';
    var nuevos = n ? (n === 1 ? '1 pedido nuevo' : n + ' pedidos nuevos') : 'Sin pedidos nuevos';
    b.hidden = false;
    pinta(b, '<i class="ca-ped-i">' + window.Calma.icono(n ? 'aviso' : 'canasta', { t: 30 }) + (n ? '<u>' + n + '</u>' : '') + '</i><span class="ca-ped-t"><small>Pedidos</small><b>' + nuevos + '</b><em>' + camino + '</em></span><i class="ca-ped-f">' + window.Calma.icono('siguiente', { t: 22 }) + '</i>');
    pon(b, 'data-hay', n ? '' : false);
    pon(b, 'aria-label', 'Abrir Pedidos. ' + nuevos + '. ' + camino);
    if (chico) { chico.hidden = !n; escribe(chico, n ? nuevos : ''); }           // con los productos abiertos, la tarjeta queda tapada
  }

  function venta() {
    var L = $('.app-main .pos-layout'), izq = L && $(':scope > .pos-left', L), der = L && $(':scope > .pos-right', L);
    if (!izq || !der) { cerrarV(true); pon(h, 'data-ca-venta', false); return; }
    pon(h, 'data-ca-venta', '');
    var c = $(':scope > .ca-tq', izq), v = $(':scope > .ca-vt', izq);
    if (!c) {
      var q = hacer('div', ''); q.removeAttribute('class'); q.id = 'caQuien';
      // arriba, a la par y del mismo tamaño: quién está a cargo y los pedidos (punto 93)
      var ar = hacer('div', 'ca-po-arriba'), pe = hacer('button', 'ca-ped'); pe.hidden = true;
      pe.addEventListener('click', abrirPedidos);
      ar.appendChild(q); ar.appendChild(pe);
      c = hacer('div', 'ca-tq'); v = hacer('div', 'ca-vt');
      v.innerHTML = '<h2><span></span><small></small></h2><label>' + window.Calma.icono('buscar', { t: 20 }) + '<input type="text" placeholder="Buscar aquí" autocomplete="off" spellcheck="false" aria-label="Buscar en esta ventana"></label>' +
        '<span class="ca-vt-pc"><button type="button" class="ca-vt-ped" hidden></button></span>' +
        '<button type="button" class="ca-vt-x" aria-label="Cerrar los productos" title="Cerrar (Escape)">' + window.Calma.icono('cerrar', { t: 22 }) + '</button>';
      izq.insertBefore(v, izq.firstChild); izq.insertBefore(c, v); izq.insertBefore(ar, c);
      $('.ca-vt-ped', v).addEventListener('click', abrirPedidos);
      v.lastChild.addEventListener('click', function () { cerrarV(); });
      var i = $('input', v);
      i.addEventListener('input', function () { vF = i.value; $('.pos-products').scrollTop = 0; venta(); });
      i.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); enterV(i); } });
      var fo = hacer('div', 'ca-vt-fondo'); fo.addEventListener('click', function () { cerrarV(); }); L.appendChild(fo);
      vigilar(q); vigilar(izq); vigilar(ar);
    }
    pedidos();
    var bus = buscadorV(); if (bus && !TEL.matches) pon(bus, 'placeholder', 'Buscar o escanear');   // en el teléfono lo acorta cabecera()
    /* categorías: «Todos» de primero y las demás en orden alfabético, cada una con su dibujo */
    var cats = null, K = izq.children, titulo = '';
    for (var j = 0; j < K.length; j++) if (!/(^| )(ca-|pos-|alert)/.test(K[j].className) && K[j].id !== 'caQuien' && $(':scope > button', K[j])) cats = K[j];
    if (cats) {
      pon(cats, 'data-ca-cats', '');
      var B = $$(':scope > button', cats), orden = B.map(de).filter(function (x) { return x !== 'Todos'; }).sort(function (a, b) { return a.localeCompare(b, 'es'); });
      B.forEach(function (b) {
        var t = de(b), o = t === 'Todos' ? '0' : String(orden.indexOf(t) + 1);
        pon(b, 'data-ca-dib', DIB[llana(t)] || '\u{1F4E6}'); pon(b, 'data-ca-todos', t === 'Todos' ? '' : false);
        if (b.style.order !== o) b.style.order = o;
        if (/255, 255, 255/.test(b.style.color)) titulo = t;
        pon(b, 'aria-pressed', vAb ? (/255, 255, 255/.test(b.style.color) ? 'true' : 'false') : false);
      });
      /* en el teléfono las categorías van en una tira: la que está abierta queda a la vista */
      var sel = vAb && TEL.matches && $(':scope > button[aria-pressed="true"]', cats);
      if (sel && cats.__sel !== titulo) {
        cats.__sel = titulo;
        var r = sel.getBoundingClientRect(), R = cats.getBoundingClientRect();
        if (r.left < R.left + 12 || r.right > R.right - 12) cats.scrollLeft += r.left - R.left - (R.width - r.width) / 2;
      }
      if (!vAb) cats.__sel = '';
    }
    /* precio por kilo escrito como por kilo */
    var T = programa(), act = T && (T.tickets.filter(function (t) { return t.id === T.activeId; })[0] || T.tickets[0]);
    var barra = $(':scope > .tiq-bar', der);
    pon(c, 'data-ca-prog', barra ? '' : false);
    if (!barra && T) tiqSolo(c, T.tickets[0]); else if (barra) pinta(c, '');
    vigilar(barra);
    carrito(der, T, act);
    fotos();
    if (vAb && $('.pm-overlay')) { cerrarV(true); }                    // al cobrar, los productos se quitan de en medio
    if (vAb) {
      var n = filtrarV(izq);
      escribe($('h2 > span', v), titulo); escribe($('h2 > small', v), n === 1 ? '1 producto' : n + ' productos');
      pon(v, 'data-ca-nada', n ? false : '');
    }
    if (!TEL.matches) ubicar();
  }
  function escucharVenta() {
    d.addEventListener('click', function (e) {
      var t = e.target; if (!t.closest || !h.hasAttribute('data-ca-venta')) return;
      if (t.closest('[data-ca-cats] > button')) { abrirV(); return; }
      if (TEL.matches) {
        if (t.closest('.sidebar')) { cerrarV(true); h.classList.remove('ca-po-carrito'); }
        var pc = t.closest('.product-card:not(.sinstock)');
        if (pc) dijo(pc);
      }
      var tq = t.closest('.ca-tq [data-tq]');
      if (tq) { if (tq.getAttribute('data-tq') === 'nuevo') tiqNuevo(); else tiqEditar(tq.closest('.ca-tq')); return; }
      if (t.closest('.ca-tq-t') && !t.closest('input') && e.detail === 2) { tiqEditar(t.closest('.ca-tq')); return; }
      var nm = t.closest('.cart-item-name');
      if (nm) { var f = nm.closest('.cart-item'), ab = f.hasAttribute('data-ca-ab'); $$('.cart-item[data-ca-ab]').forEach(function (x) { pon(x, 'data-ca-ab', false); }); pon(f, 'data-ca-ab', ab ? false : ''); venta(); }
    });
    d.addEventListener('focusin', function (e) {
      if (!h.hasAttribute('data-ca-venta')) return;
      if (vAb && e.target === buscadorV()) { var i = $('.ca-vt input'); if (i) { i.focus(); i.select(); } }          // el lector siempre escribe en lo que se ve
      else if (e.target.classList && e.target.classList.contains('qty-input')) e.target.select();
    });
    window.addEventListener('keydown', function (e) {
      if (!e.isTrusted || !h.hasAttribute('data-ca-venta') || hayCapa()) return;      // las teclas que manda enterV() no cuentan
      var a = d.activeElement;
      if (e.key === 'Escape' && vAb) { e.preventDefault(); e.stopPropagation(); cerrarV(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && a && a.classList.contains('cart-item-name')) { e.preventDefault(); a.click(); return; }
      if (a === d.body && e.key.length === 1 && e.key !== ' ' && !e.ctrlKey && !e.altKey && !e.metaKey) { var i = vAb ? $('.ca-vt input') : buscadorV(); if (i) i.focus(); }   // sin nada marcado, lo que se escribe o se escanea cae en el buscador
    }, true);
    if (TEL.addEventListener) TEL.addEventListener('change', simplificar);
  }

  /* =========================================================
     9 · VERSIÓN 166. «Inicio» fijo, el encabezado y los avisos del teléfono, la venta que no se pierde, las fotos, el conteo de la plata,
     quién da el fiado y los permisos. Todo son piezas propias; del programa solo se leen cosas y se tocan sus mismos botones.
     ========================================================= */
  var TIENDAS = { moravia: 'Moravia', angeles: 'Los Ángeles' };
  function ico(n, t) { return window.Calma.icono(n, { t: t || 20 }); }
  /* un empleado vende, fía, abre y cierra la caja y atiende pedidos: lo del negocio pide permiso */
  var PIDE = { inventario: 'precios', promociones: 'precios', reportes: 'ajustes', cajeros: 'ajustes', configuracion: 'ajustes' };
  function puede(q) { var P = window.AramoPerfil; return !P || P.puede(q); }
  function permisos() {
    $$('.sidebar-nav > a.nav-link').forEach(function (a) { var q = PIDE[destino(a)]; pon(a, 'data-ca-no', q && !puede(q) ? '' : false); });
    var r = location.hash.replace(/^#\/?/, '').split(/[?\/]/)[0];
    if (PIDE[r] && !puede(PIDE[r])) location.replace(location.pathname + location.search + '#/');
  }
  /* quién vende (quien entró a ARAMO) y quién tiene la plata de la caja */
  function quien() {
    var p = null, k = null;
    try { p = window.POSWEB.persona(); } catch (e) {}
    try { k = window.POSWEB.aCargo(); } catch (e) {}
    return { yo: (p && p.nombre) || (k && k.vende) || '', caja: (k && k.caja) || '' };
  }

  /* ---- «Inicio»: vuelve a ARAMO sin cerrar la caja y sin pedir la contraseña otra vez ---- */
  var saliendo = false;
  function irInicio() {
    if (saliendo) return; saliendo = true; setTimeout(function () { saliendo = false; }, 4000);
    guardarCarrito();
    var W = window.POSWEB;
    if (W && W.salir) W.salir(); else location.href = '../APP.html';
  }
  var tope = null, oyeAvisos = [];
  function marco() {
    if (!tope) {
      tope = hacer('header', 'ca-po-top');
      tope.innerHTML = '<div class="ca-po-tr"><button type="button" class="ca-po-inicio" aria-label="Volver al Inicio de ARAMO">' + ico('inicio', 22) + '<span>Inicio</span></button>' +
        '<button type="button" class="ca-po-tit"><b></b><small></small></button></div><div class="ca-po-avisos" aria-live="polite"></div>';
      $('.ca-po-inicio', tope).addEventListener('click', irInicio);
      $('.ca-po-tit', tope).addEventListener('click', hojaCargo);
      $('.ca-po-avisos', tope).addEventListener('click', tocarAviso);
      d.body.appendChild(tope);
      if (window.ResizeObserver) new ResizeObserver(altoTope).observe(tope);
      if (window.PosPedidos) window.PosPedidos.on(function () { repasar(); });
    }
    var s = tienda(), q = quien(), b = $('.ca-po-tit', tope);
    var nom = 'POS computadora' + (s ? ' · ' + TIENDAS[s] : '');
    var sub = q.caja && q.yo && q.caja !== q.yo ? 'Caja: ' + q.caja + ' · vende ' + q.yo : q.caja || q.yo ? 'A cargo: ' + (q.caja || q.yo) : 'Sin caja abierta';
    escribe(b.firstChild, nom); escribe(b.lastChild, sub);
    pon(b, 'aria-label', nom + '. ' + sub + '. Ver quién hizo qué');
    avisos();
    altoTope();
  }
  function altoTope() {
    if (!tope) return;
    var v = tope.offsetHeight + 'px';
    if (v !== '0px' && h.style.getPropertyValue('--ca-po-top') !== v) h.style.setProperty('--ca-po-top', v);
  }
  /* todo lo que antes flotaba en el teléfono (pedidos, precio que cambió, La Feria, la nube) en un solo renglón */
  function avisos() {
    var cont = $('.ca-po-avisos', tope), L = [];
    if (TEL.matches) {
      var pl = d.getElementById('pwPill'), nt = d.getElementById('pwNotas'), fe = $('.pw-feria.chico .pw-feria-pill'), P = window.PosPedidos;
      [pl, nt].forEach(function (x) {                                       // cambian con atributos, que el vigilante de siempre no ve
        if (x && oyeAvisos.indexOf(x) < 0) { oyeAvisos.push(x); new MutationObserver(function () { repasar(); }).observe(x, { attributes: true, childList: true, subtree: true }); }
      });
      if (pl && !pl.hidden) {
        var c = pl.classList, t = de($('span', pl));
        if (c.contains('off')) L.push(['nube', 'Sin internet', 'off', 'nube']);
        else if (c.contains('lee')) L.push(['nube', 'Solo lectura', 'lee', 'ojo']);
        else if (c.contains('mal')) L.push(['nube', 'Caja cerrada aquí', 'mal', 'alerta']);
        else if (c.contains('ok') && t && t !== 'Guardado') L.push(['nube', t, 'junto', 'nube']);
        if ($('em', pl)) L.push(['nube', 'Datos nuevos', 'lee', 'actualizar']);
      }
      if (P) {
        var k = P.cuenta, n = k.nuevos, van = k.alistando + k.listos;
        L.push(['ped', n ? (n === 1 ? '1 pedido nuevo' : n + ' pedidos nuevos') : van ? van + (van === 1 ? ' pedido en camino' : ' pedidos en camino') : 'Pedidos', n ? 'hay' : '', n ? 'aviso' : 'canasta']);
      }
      if (fe) L.push(['feria', limpio(fe.textContent).replace(/ de La Feria/, ' Feria'), 'feria', 'canasta']);
      if (nt && !nt.hidden && puede('precios')) { var bb = $('.pw-n-t b', nt); if (bb) L.push(['precio', limpio(de(bb)), 'nota', 'precio']); }
    }
    pinta(cont, L.map(function (x) { return '<button type="button" data-av="' + x[0] + '" data-t="' + x[2] + '">' + ico(x[3], 18) + '<span>' + esc(x[1]) + '</span></button>'; }).join(''));
    pon(cont, 'data-n', L.length);
  }
  function tocarAviso(e) {
    var b = e.target.closest && e.target.closest('[data-av]'); if (!b) return;
    var k = b.getAttribute('data-av');
    if (k === 'ped') { if (window.PosPedidos) window.PosPedidos.abrir(); }
    else if (k === 'precio') { var v = $('#pwNotas [data-pn=ver]'); if (v) v.click(); }
    else if (k === 'feria') { var f = $('.pw-feria [data-fr=abrir]'); if (f) f.click(); }
    else { e.stopPropagation(); var p = d.getElementById('pwPill'); if (p) p.click(); }   // sin parar aquí, el mismo toque cerraría el menú
  }
  /* tocar el nombre de arriba (teléfono): quién está a cargo y quién hizo qué */
  function hojaCargo() {
    var R = window.PosRegistro, W = window.POSWEB; if (!R || !W || !TEL.matches) return;
    var k = null; try { k = W.aCargo(); } catch (e) {}
    if (!k) { R.abrir(); return; }
    var hj = window.Calma.hoja('A cargo', '<div class="pc">' + R.cargoHtml(k) + (k.misma || !k.caja ? '' : '<button type="button" class="pc-b" data-pc="tomar">Recibir la caja</button>') +
      '<button type="button" class="pc-b" data-pc="registro">Quién hizo qué</button></div>', { clase: 'ca-po-hcargo' });
    if (hj) hj.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-pc]'); if (!b) return;
      window.Calma.cerrar();
      if (b.getAttribute('data-pc') === 'registro') setTimeout(function () { R.abrir(); }, 60);
      else W.invoke('caja:relevo', { a: W.aCargo().vende }).then(repasar, repasar);
    });
  }

  /* ---- la venta a medias no se pierde: se guarda en el aparato y vuelve al entrar (por tienda, 12 horas) ---- */
  var recuperado = false, guardadoTq = '';
  function guardarCarrito() {
    var T = programa(), s = tienda(); if (!T || !s) return;
    var k = 'aramo_pos_tiquetes_' + s;
    if (!recuperado) return recuperar(T, k);
    var vale = T.tickets.some(function (t) { return t.cart.length || t.nombre; });
    var v = vale ? JSON.stringify({ tickets: T.tickets, activeId: T.activeId }) : '';
    if (v === guardadoTq) return;
    guardadoTq = v;
    try { if (v) localStorage.setItem(k, '{"at":' + Date.now() + ',' + v.slice(1)); else localStorage.removeItem(k); } catch (e) {}
  }
  function recuperar(T, k) {
    recuperado = true;
    var g = null; try { g = JSON.parse(localStorage.getItem(k)); } catch (e) {}
    if (!g || !g.tickets || !g.tickets.length || !(Date.now() - g.at < 12 * 36e5)) { try { localStorage.removeItem(k); } catch (e) {} return; }
    var solo = T.tickets.length === 1 && !T.tickets[0].cart.length && !T.tickets[0].nombre && !T.tickets[0].encargo;
    var mayor = g.tickets.concat(T.tickets).reduce(function (m, t) { return Math.max(m, t.id || 0); }, T.ticketIdRef.current || 0);
    T.ticketIdRef.current = mayor;
    T.setTickets(function (L) {
      var ya = solo ? [] : L.slice(), nuevo = mayor;
      g.tickets.forEach(function (t) {
        if (ya.length >= 5 || (t.encargo && ya.some(function (x) { return x.encargo === t.encargo; }))) return;
        if (!solo) { if (!t.cart.length) return; t = Object.assign({}, t, { id: ++nuevo }); }
        ya.push(t);
      });
      T.ticketIdRef.current = Math.max(T.ticketIdRef.current, nuevo);
      return ya.length ? ya : L;
    });
    if (solo && g.tickets.some(function (t) { return t.id === g.activeId; })) T.setActiveId(g.activeId);
  }
  window.addEventListener('pagehide', function () { if (recuperado) guardarCarrito(); });

  /* ---- el carrito del teléfono: una línea con lo que lleva y cuánto va ---- */
  var ultimo = { t: 0, txt: '' };
  function dijo(card) {                                                   // lo que hay en existencia se dice al tocar, no en el cuadrito
    var n = de($('.prod-name', card)), m = /Stock:\s*(-?\d+(?:\.\d+)?)\s*(kg|und)/.exec(de($('.prod-stock', card)));
    ultimo = { t: Date.now(), txt: n + (m ? ' · hay ' + String(Number(Number(m[1]).toFixed(3))).replace('.', ',') + ' ' + m[2] : '') };
    repasar(); setTimeout(repasar, 4100);
  }
  function barraCarrito(der, T, act, ct, n) {
    if (!ct) return;
    var tot = de($(':scope > .pos-totales .total-final > span:last-child', der));
    var varios = T && T.tickets.length > 1 ? 'Tiquete ' + (T.tickets.indexOf(act) + 1) + ' de ' + T.tickets.length : '';
    escribe(ct.firstChild, n ? n + (n === 1 ? ' producto' : ' productos') + (tot ? ' · ' + tot : '') : 'Carrito vacío');
    var abierto = h.classList.contains('ca-po-carrito');
    escribe(ct.lastChild, Date.now() - ultimo.t < 4000 ? ultimo.txt : (act && act.nombre) || varios || (abierto ? 'Tocá aquí para cerrarlo' : n ? 'Tocá para verlo' : 'Tocá un producto'));
    /* «Otro tiquete» (dueño: siempre a la mano): cuando el programa todavía no dibuja su barra de tiquetes */
    var pie = $(':scope > .pos-cobrar', der), o = pie && $(':scope > .ca-po-otro', pie);
    if (pie && !o) { o = hacer('button', 'ca-po-otro'); o.innerHTML = ico('mas', 18) + '<span>Otro tiquete</span>'; o.addEventListener('click', function () { tiqNuevo(); }); pie.appendChild(o); }
    if (o) o.hidden = !n || !!$(':scope > .tiq-bar', der);
  }

  /* ---- la foto de verdad en el cuadrito, si el producto la tiene (calma-fotos.js) ---- */
  var FOTOS = {};
  function fotos() {
    var F = window.CalmaFotos; if (!F) return;
    $$('.product-card').forEach(function (c) {
      var n = de($('.prod-name', c)); if (c.__f === n) return; c.__f = n;
      var f = FOTOS[n]; if (f === undefined) f = FOTOS[n] = F.src(n) || '';
      if (f) { c.style.setProperty('--ca-foto', 'url("' + new URL('../' + f, location.href).href + '")'); c.setAttribute('data-ca-foto', ''); }
      else { c.style.removeProperty('--ca-foto'); c.removeAttribute('data-ca-foto'); }
    });
  }

  /* ---- contar la plata (PosConteo) sobre las casillas del programa ---- */
  function contar(donde, casillas, o) {
    return window.PosConteo.montar(donde, { rotulo: o.rotulo, alTerminar: o.alTerminar, alCambiar: function (total, det) {
      var C = {}; det.forEach(function (x) { C[x.denominacion] = x.cantidad; });
      $$('.den-row', casillas).forEach(function (r) {
        var l = $('.den-label', r), i = $('.den-input', r); if (!l || !i) return;
        var v = C[cifra(l.textContent)] ? String(C[cifra(l.textContent)]) : '';
        if (i.value !== v) llenar(i, v);
      });
      repasar();
    } });
  }
  /* abrir la caja: de una vez por monedas y billetes; el monto lo suma el programa de sus mismas casillas */
  function conteoApertura() {
    var c = $('.apertura-card'); if (!c || !window.PosConteo) return;
    var den = $('.denominaciones-grid', c);
    if (!den) {
      var b = $$('.btn-modo-apertura', c).filter(function (x) { return /denomin/i.test(x.textContent); })[0];
      if (b && !b.classList.contains('sel')) b.click();
      return;
    }
    var caja = den.parentNode, host = $(':scope > .ca-po-conteo', caja);
    pon(c, 'data-ca-conteo', '');
    pon(den, 'data-ca-orig', ''); pon($('.btn-modo-apertura', caja).parentNode, 'data-ca-orig', '');
    if (caja.nextElementSibling) pon(caja.nextElementSibling, 'data-ca-orig', '');          // los dos cuadritos que repetían cajero y fondo
    if (!host) {
      host = hacer('div', 'ca-po-conteo'); caja.appendChild(host);
      contar(host, den, { rotulo: 'Empieza con', alTerminar: function () { var ab = $('.btn-abrir', c); if (ab) ab.focus(); } });
    }
  }

  /* ---- el fiado queda a nombre de quien entró e hizo la factura: no se escoge ---- */
  function loFia() {
    var md = $('.pm-overlay .pm-modal'); if (!md) return;
    var sel = $('.pm-modo-btn.sel', md), x = $(':scope > .ca-po-lofia', md), n = sel && /Fiado/.test(sel.textContent) ? quien().yo : '';
    if (!n) { if (x) x.remove(); return; }
    if (!x) { var pan = $(':scope > .pm-panel', md); if (!pan) return; x = hacer('div', 'ca-po-lofia'); md.insertBefore(x, pan); }
    pinta(x, ico('persona', 20) + '<span>Lo fía <b>' + esc(n) + '</b></span>');
  }

  var PAGINAS = [['Caja', 'caja', caja], ['Inventario', 'inventario', inventario], ['Reportes', 'reportes', reportes], ['Promociones', 'promos'],
    ['Configuración', 'config', config], ['Facturación', 'factura', factura]];
  function simplificar() {
    permisos(); mas(); marco();
    var p = $('.app-main .page');
    if (p) {
      var t = limpio(de($('.page-title', p))), que = null;
      for (var i = 0; i < PAGINAS.length; i++) if (t.indexOf(PAGINAS[i][0]) === 0) que = PAGINAS[i];
      pon(p, 'data-ca-po', que ? que[1] : false);
      if (que && que[2]) que[2](p);
    }
    var pc = $('.app-main .page-container');
    if (pc && /Cajeros/.test(de($('h1', pc)))) cajeros(pc);
    cierre(); ventanas(); historial(); turno(); conteoApertura(); vieja(); venta(); cargo(); loFia(); guardarCarrito();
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
    mirar(); simplificar(); escuchar(); escucharVenta();
    if (window.AramoPerfil) window.AramoPerfil.alCambiar(function () { repasar(); });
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
