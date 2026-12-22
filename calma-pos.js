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
    if (q) q.setAttribute('placeholder', 'Buscar o escanear');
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
    if (n !== v) t.nodeValue = n;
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
    cabecera(); mas();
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
    mirar();
    // la tienda se escoge un instante después de abrir: se vuelve a leer unos segundos
    var n = 0, t = setInterval(function () { ponerTienda(); if (++n > 40 || tienda()) clearInterval(t); }, 500);
  });
})();
